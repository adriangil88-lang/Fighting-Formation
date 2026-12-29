# Cobertura global por cláusula (bloque M)

Campañas leídas de `/tmp/m_cov`: 22 ficheros (5 de arnés, 17 de dirigidos).

| Bloque | evaluables | con ok | sin ok | referencia (otro bloque) sin ok propio | LIMITE | LIMITE sin ok del -WEAK/alterno |
|---|---|---|---|---|---|---|
| D | 73 | 73 | 0 | 0 | 9 | 0 |
| P1 | 70 | 70 | 0 | 0 | 5 | 0 |
| P2 | 79 | 79 | 0 | 0 | 2 | 0 |
| P3 | 100 | 100 | 0 | 0 | 7 | 0 |
| P4 | 53 | 53 | 0 | 20 | 8 | 0 |
| R1 | 136 | 136 | 0 | 0 | 8 | 0 |
| R1b | 18 | 18 | 0 | 4 | 5 | 0 |
| R2 | 65 | 65 | 0 | 0 | 3 | 0 |
| R3 | 76 | 76 | 0 | 0 | 11 | 0 |
| R4 | 100 | 100 | 0 | 0 | 3 | 0 |
| R5 | 93 | 93 | 0 | 0 | 10 | 0 |
| R6 | 91 | 91 | 0 | 0 | 4 | 0 |
| S1 | 205 | 205 | 0 | 6 | 7 | 1 |
| S2 | 169 | 169 | 0 | 9 | 11 | 1 |
| S3 | 187 | 187 | 0 | 5 | 9 | 0 |
| S4 | 165 | 165 | 0 | 9 | 14 | 0 |
| **TOTAL** | 1680 | 1680 | 0 | 53 | 116 | 2 |

(FLAVOR descartadas: 252; cláusulas de referencia con ok propio: 2.)

## Cláusulas que NUNCA se evaluaron


## LIMITE sin ok del -WEAK ni de su check alterno

- **S1**: sc1-B-a2
- **S2**: sc5-B-g

## Referencias sin ok propio (cubiertas por el check del bloque referido)

- **P4** (20): SM-all-a SM-all-b SM-all-c SM-adv-a SM-adv-b SM-ass-a SM-ass-b SM-ast-a SM-fir-a SM-fir-b SM-rtf-a SM-rtf-b SM-mov-a SM-mov-b SM-rly-a SM-rly-b SM-snp-a SM-sup-a SM-opf-a SM-opf-b
- **R1b** (4): b.21.3-j b.5.A b.R3-hard b.OF-a
- **S1** (6): sc0-sr-l sc0-vc sc1-vc sc2-vc sc3-vc-a sc3-vc-b
- **S2** (9): sc3-forces-tail sc4-vc-a sc4-vc-b sc5-vc-a sc5-vc-b sc6-vc-a sc6-vc-b sc7-vc-a sc7-vc-b
- **S3** (5): sc8-reminder sc9-vc-a sc10-vc-b sc11-vc-a sc11-vc-b
- **S4** (9): so-all so-advance so-assault so-asset so-fire so-move so-rally so-sniper so-support
