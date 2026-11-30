#!/usr/bin/env node
'use strict';
// Genera ai/REPORT.md a partir de report_data.json y train_log.json (números reales; no inventa nada).
const fs = require('fs'); const path = require('path'); const DIR = __dirname;
const D = JSON.parse(fs.readFileSync(path.join(DIR, 'report_data.json'), 'utf8')); let tl = {}; try { tl = JSON.parse(fs.readFileSync(path.join(DIR, 'train_log.json'), 'utf8')); } catch (e) { /* sin log */ }
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]; const pct = (x) => (x * 100).toFixed(1) + '%';
const goals = { 'easy vs random': '55-60%', 'medium vs random': '>= 75%', 'hard vs random': '>= 85%', 'hard vs medium': '>= 65%' };
const md = ['# Informe de la IA (ai/REPORT.md)', '', `Generado: ${D.generated} · pesos v${D.version} · semillas de validación ${D.seedBase}+ (distintas de las de entrenamiento)`, ''];
md.push('## Tasa de victoria por nivel', '', '| Enfrentamiento | Partidas | Victorias | IC 95% (Wilson) | Objetivo | Sin terminar | ms/partida |', '|---|---|---|---|---|---|---|');
for (const h of D.results) { const g = Object.keys(goals).find((k) => h.name.replace(/ \(\d+ ms\/decisión\)/, '').startsWith(k)) ; md.push(`| ${h.name} | ${h.n} | ${pct(h.p)} (${h.wins}/${h.n}) | ${(h.ci[0] * 100).toFixed(0)}-${(h.ci[1] * 100).toFixed(0)}% | ${g ? goals[g] : '-'} | ${h.unfinished} | ${h.msPerGame.toFixed(0)} |`); }
md.push('', 'Cada enfrentamiento se juega en los 14 escenarios con los bandos intercambiados; ganador = `S.result.winner` del motor. 50% = igual de fuerte que el rival. Los escenarios son muy asimétricos: con dos jugadores aleatorios el bando gana según el escenario.', '');
md.push('## Detalle por escenario (victorias de la IA nombrada primero, como US / como GE, sobre el nº de semillas)', '', '| Enfrentamiento | ' + ALL.map((s) => 's' + s).join(' | ') + ' |', '|---|' + ALL.map(() => '---').join('|') + '|');
for (const h of D.results) md.push(`| ${h.name} | ` + ALL.map((s) => `${h.per[s].US}/${h.per[s].GE}`).join(' | ') + ` |  (de ${h.seeds} c/u)`);
if (tl.promotions) {
  md.push('', '## Entrenamiento (ai/train.js, ES antitética con auto-juego contra random en 2 procesos)', '', `Generaciones registradas: ${tl.generations.length} · ejecuciones: ${tl.runs.length}`, '', '| Validación (conjunto fijo) | vs versión | Resultado θ | Campeón | z pareado | Guardada |', '|---|---|---|---|---|---|');
  tl.promotions.forEach((p, i) => md.push(`| ${i + 1} (gen ${p.gen}) | v${p.vs} | ${pct(p.winRate)} | ${p.champRate != null ? pct(p.champRate) : '-'} | ${p.z != null ? p.z.toFixed(2) : '-'} | ${p.promoted ? 'sí' : 'no'} |`));
}
if (fs.existsSync(path.join(DIR, 'REPORT_NOTES.md'))) md.push('', fs.readFileSync(path.join(DIR, 'REPORT_NOTES.md'), 'utf8'));
fs.writeFileSync(path.join(DIR, 'REPORT.md'), md.join('\n') + '\n'); console.log('REPORT.md escrito');
