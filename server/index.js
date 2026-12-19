import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkClaude, claudeProblem, engineLabel } from './claude.js';
import { run, takeDraft } from './pipeline.js';
import { LGAS, lgaShapes } from './places.js';
import { sttEngine, transcribe } from './stt.js';
import * as store from './store.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1'; // local only: there is no login on the dashboard

// Folders the browser may read. Nothing else on disk is served.
const MOUNTS = {
  '/vendor/leaflet/': 'node_modules/leaflet/dist/',
  '/vendor/cluster/': 'node_modules/leaflet.markercluster/dist/',
  '/vendor/archivo/': 'node_modules/@fontsource-variable/archivo/',
  '/': 'public/',
};
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.map': 'application/json',
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

const json = (res, data, status = 200) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
};

const readBody = async (req, limit) => {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > limit) throw httpError(413, 'That is too large.');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
};

const readJson = async (req) => {
  try {
    return JSON.parse((await readBody(req, 64e3)).toString('utf8'));
  } catch (e) {
    throw e.status ? e : httpError(400, 'Expected JSON.');
  }
};

const listeners = new Set();
const broadcast = (event, data) => listeners.forEach((res) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
setInterval(() => listeners.forEach((res) => res.write(': ping\n\n')), 25_000).unref();

const routes = {
  'GET /api/config': (_q, res) =>
    json(res, { llm: engineLabel(), llmProblem: claudeProblem(), stt: sttEngine(), lgas: LGAS }),

  'GET /api/lgas.geojson': (_q, res) => json(res, lgaShapes),

  'GET /api/reports': (_q, res) => json(res, store.list()),

  'GET /api/events': (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': open\n\n');
    listeners.add(res);
    req.on('close', () => listeners.delete(res));
  },

  'POST /api/transcribe': async (req, res, url) => {
    const audio = await readBody(req, 10e6);
    if (!audio.length) throw httpError(400, 'The recording is empty.');
    const t0 = performance.now();
    const lang = url.searchParams.get('lang') === 'yo' ? 'yo' : 'en';
    try {
      const out = await transcribe(audio, (req.headers['content-type'] ?? 'audio/webm').split(';')[0], lang);
      json(res, { ...out, ms: Math.round(performance.now() - t0) });
    } catch (err) {
      console.error('[agent] step 1 transcribe failed:', err.message);
      throw httpError(502, 'Speech-to-text did not answer.');
    }
  },

  // Streams one JSON object per line, so the interface can show each step as it happens.
  'POST /api/agent': async (req, res) => {
    const b = await readJson(req);
    const text = typeof b.text === 'string' ? b.text.trim().slice(0, 4000) : '';
    if (!text) throw httpError(400, 'There is no report text.');
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
    const input = {
      sessionId: b.sessionId, text, lang: b.lang === 'yo' ? 'yo' : 'en',
      source: b.source === 'voice' ? 'voice' : 'text', sttEngine: String(b.sttEngine ?? 'browser').slice(0, 40), sttMs: Number(b.sttMs) || null,
    };
    try {
      for await (const event of run(input)) res.write(JSON.stringify(event) + '\n');
    } catch (err) {
      console.error('[agent] run failed:', err);
      res.write(JSON.stringify({ type: 'error', message: 'The report could not be processed. Please try again.' }) + '\n');
    }
    res.end();
  },

  'POST /api/reports': async (req, res) => {
    const draft = takeDraft((await readJson(req)).sessionId);
    if (!draft) throw httpError(409, 'This report was already sent, or it has expired.');
    const report = await store.add(draft);
    broadcast('report', report);
    json(res, report, 201);
  },

  // The resident's tracking view of the reports they sent. Officers' notes are left out.
  'GET /api/track': (_q, res, url) => {
    const ids = (url.searchParams.get('ids') ?? '').split(',').filter((x) => /^KG-\d{4}$/.test(x)).slice(0, 20);
    json(res, ids.map(store.get).filter(Boolean).map(store.publicView));
  },

  'POST /api/act': async (req, res) => {
    const { id, review, response, note } = await readJson(req);
    const report = await store.act(String(id), { review, response, note });
    if (!report) throw httpError(404, 'No such report.');
    broadcast('update', report);
    broadcast('progress', store.publicView(report));
    json(res, report);
  },

  'POST /api/reset': async (_q, res) => {
    await store.reset();
    broadcast('reset', {});
    json(res, { ok: true });
  },
};

async function serveStatic(path, res) {
  const mount = Object.keys(MOUNTS).find((m) => path.startsWith(m));
  const base = join(root, MOUNTS[mount]);
  const file = normalize(join(base, path === '/' ? 'index.html' : path.slice(mount.length)));
  if (!file.startsWith(base.endsWith(sep) ? base : base + sep)) throw httpError(404, 'Not found.');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    throw httpError(404, 'Not found.');
  }
}

// Other websites open in the same browser must not be able to post here.
const crossSite = (req) => req.method === 'POST' && req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin';

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (crossSite(req)) throw httpError(403, 'Not allowed.');
    const route = routes[`${req.method} ${url.pathname}`];
    if (route) await route(req, res, url);
    else if (req.method === 'GET') await serveStatic(decodeURIComponent(url.pathname), res);
    else throw httpError(404, 'Not found.');
  } catch (err) {
    if (!err.status) console.error(err);
    if (res.headersSent) res.end();
    else json(res, { error: err.status ? err.message : 'Something went wrong.' }, err.status ?? 500);
  }
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Set PORT to another number.` : e);
  process.exit(1);
});

await Promise.all([store.load(), checkClaude()]);
server.listen(PORT, HOST, () => {
  console.log(`KwaraGuard  http://localhost:${PORT}`);
  console.log(`  steps 2-5: ${engineLabel() ?? `offline rules, because ${claudeProblem()}`}`);
  console.log(`  step 1:    ${sttEngine() === 'browser' ? "browser speech recognition (set SPITCH_API_KEY for reliable Yoruba)" : sttEngine()}`);
});
