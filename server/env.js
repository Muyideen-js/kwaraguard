// Loads .env. Values in the file win over ones already set on the machine, unlike node --env-file,
// so a stale key in the system environment cannot silently override the project's own.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

try {
  const values = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'));
  for (const [k, v] of Object.entries(values)) if (v) process.env[k] = v;
} catch (e) {
  if (e.code !== 'ENOENT') console.error('Could not read .env:', e.message);
}
