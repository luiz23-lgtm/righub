/**
 * Grava o `server.url` do capacitor.config.json com a URL de produção
 * informada no GitHub Actions (env RIGHUB_APP_URL). Se a env não vier,
 * mantém o valor já existente.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const cfgPath = join(here, '..', 'capacitor.config.json');

const url = (process.env.RIGHUB_APP_URL || '').trim();
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));

if (url) {
  cfg.server = { ...(cfg.server || {}), url, cleartext: false };
  writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`);
  console.log(`[righub-android] server.url = ${url}`);
} else {
  console.log(`[righub-android] RIGHUB_APP_URL vazia — mantendo server.url = ${cfg.server?.url}`);
}
