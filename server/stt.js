// Step 1: speech to text. Uses the first provider that has a key.
// With no key, the browser's own speech recognition does this step (see public/voice.js).
import './env.js';

const PROVIDERS = [
  {
    // Built for Nigerian languages, so it is first choice for Yoruba.
    id: 'spitch',
    key: 'SPITCH_API_KEY',
    url: 'https://api.spitch.app/v1/transcriptions',
    form: (file, lang) => ({ content: file, language: lang }),
  },
  {
    // whisper-1 is deprecated (shutdown Feb 2027), so this uses its replacement.
    // OpenAI's docs do not confirm Yoruba support: test before relying on it.
    id: 'gpt-transcribe',
    key: 'OPENAI_API_KEY',
    url: 'https://api.openai.com/v1/audio/transcriptions',
    form: (file, lang) => ({ file, model: 'gpt-transcribe', ...(lang === 'en' && { 'languages[]': 'en' }) }),
  },
];

const active = () => PROVIDERS.find((p) => process.env[p.key]);

export const sttEngine = () => active()?.id ?? 'browser';

export async function transcribe(bytes, mime, lang) {
  const p = active();
  if (!p) throw new Error('No speech-to-text key is set on the server.');
  const ext = /mp4|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : 'webm';
  const body = new FormData();
  for (const [k, v] of Object.entries(p.form(new File([bytes], `note.${ext}`, { type: mime }), lang))) body.append(k, v);
  const res = await fetch(p.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env[p.key]}` },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`${p.id} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { text: ((await res.json()).text ?? '').trim(), engine: p.id };
}
