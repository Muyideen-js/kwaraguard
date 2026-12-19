// The shell: sidebar, page routing, and the live connection that keeps every page fresh.
import { $, toast, calm, ui, post } from './shared.js';
import * as data from './data.js';
import { initCase, close as closeCase } from './case.js';
import { initReport } from './report.js';
import { initTrack, showTrack, progress, refresh } from './track.js';
import { initOverview, showOverview } from './overview.js';
import { initBoard, showBoard } from './board.js';
import { initMapView, showMap, focusOn } from './mapview.js';

const PAGES = { report: null, track: showTrack, overview: showOverview, board: showBoard, map: showMap };
const POLICE = new Set(['overview', 'board', 'map']);
let current = null, newSinceBoard = 0;

for (const el of document.querySelectorAll('[data-ic]')) el.replaceWith(ui(el.dataset.ic, 'nav-ic'));

function switchTo(name) {
  if (current && current !== name) PAGES[current]?.(false);
  current = name;
  for (const p of document.querySelectorAll('[data-page]')) p.hidden = p.dataset.page !== name;
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  $('reset').hidden = !POLICE.has(name);
  if (name === 'board') newSinceBoard = 0;
  badges();
  PAGES[name]?.(true);
}

// Pages cross-fade and the nav highlight slides, where the browser can animate it.
let routed = false;
function route() {
  const name = location.hash.slice(1) in PAGES ? location.hash.slice(1) : 'report';
  if (name === current) return;
  closeCase();
  if (routed && document.startViewTransition && !calm()) document.startViewTransition(() => switchTo(name));
  else switchTo(name);
  routed = true;
}

function badges() {
  $('nav-board-badge').hidden = !newSinceBoard;
  $('nav-board-badge').textContent = newSinceBoard;
}

const config = await (await fetch('/api/config')).json();
$('engine').replaceChildren(ui('spark'), config.llm ? 'AI model connected' : 'Offline rules');
$('engine').title = config.llm ? `Running on ${config.llm}` : `Claude is not in use because ${config.llmProblem}.`;
$('engine').classList.toggle('off', !config.llm);
$('pipe-engine').textContent = config.llm ? config.llm : 'offline rules';
$('pipe-engine').title = $('engine').title;

await data.load();
initCase((id) => { focusOn(id); location.hash = 'map'; });
initReport(config);
initTrack();
initOverview();
initBoard();
await initMapView();

data.on((kind, r) => {
  if (kind !== 'add') return;
  if (current !== 'board') newSinceBoard++;
  badges();
  if (POLICE.has(current)) toast(`New report ${r.id}: ${r.headline}`);
});
data.listen({ progress, reset: () => { refresh(); toast('Back to the sample data'); } });

$('reset').onclick = async () => {
  if (!window.confirm('Remove every live report and officer action, and go back to the sample data?')) return;
  try { await post('/api/reset'); } catch (e) { toast(e.message); }
};

addEventListener('hashchange', route);
route();
