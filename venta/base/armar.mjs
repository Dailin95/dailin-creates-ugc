// Arma `esquema.sql`: la base del Centro que se vende (proyecto aparte), a partir de las mismas migraciones más `propio.sql`.
// Uso: node venta/base/armar.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const dir = new URL('../../supabase/migrations/', import.meta.url);
// Solo de Dailin: el resumen diario , Card Studio, el planner gratis y la venta de esta edición. Lo demás sirve igual para cada compradora.
const OUT = /^(0015|0038|0045|0046)_/;
const parts = readdirSync(dir).filter((f) => f.endsWith('.sql') && !OUT.test(f)).sort().map((f) => {
  const sql = readFileSync(new URL(f, dir), 'utf8')
    .replace(/do \$do\$ begin[\s\S]*?end \$do\$;/g, (b) => (/supabase\.co/.test(b) ? '' : b)) // tareas programadas que llaman al Centro de Dailin
    .replace(/(^|\s)--\s.*$/gm, '$1').replace(/\/\*[\s\S]*?\*\//g, '')
    .replaceAll("default 'Dailin Creates UGC'", "default ''");
  return `-- ${f}\n${sql}`;
});
const all = `${parts.join('\n')}\n${readFileSync(new URL('propio.sql', import.meta.url), 'utf8')}`.replace(/\n{3,}/g, '\n\n');
const bad = all.match(/dailin|bapjf|launchera/gi);
if (bad) throw new Error(`Quedó algo de Dailin en el esquema: ${[...new Set(bad)].join(', ')}`);
writeFileSync(new URL('esquema.sql', import.meta.url), all);
console.log(all.length, createHash('sha256').update(all).digest('hex'));
