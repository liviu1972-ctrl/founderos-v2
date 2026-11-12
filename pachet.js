#!/usr/bin/env node
'use strict';
// Pachetele de rol, la sursa lor: în locul pachetelor (`…\organizatii\pachete`), unde fiecare pachet stă în `pachete/<id>/` (§7).
//
//   nou <id> [--piese texte-oficiale,carti-de-referinta,calendar,evidente] [--nume "…"]
//                    pachetul nou, din scheletul locului (`reteta/schelet/`): ce e comun vine scris, ce e specific vine
//                    ca loc gol cu întrebarea lui; fiecare piesă spusă „da” la delimitare își aduce părțile
//   verifica [<id>…] [--json]
//                    ce lipsește sau iese din structură; fără id, toate pachetele locului (după o schimbare a rețetei)
//   publica <id>     verificarea trece, folderul pachetului se comite și versiunea primește tagul `<id>-<versiune>`;
//                    organizațiile iau pachetul doar dintr-o versiune publicată
//   lista [--json]   pachetele locului: versiunea din lucru, ultima publicată, rețeta după care sunt făcute
//
// Locul pachetelor e folderul curent sau `--loc <cale>`. În loc de <id> se poate da calea unui pachet.

const fs = require('fs');
const path = require('path');
const P = require('./nucleu/pachete');
const { parseaza } = require('./nucleu/yaml');

function argumente(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (['--piese', '--nume', '--loc'].includes(argv[i])) a[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = true;
    else a._.push(argv[i]);
  }
  return a;
}

const dirPachet = (loc, x) => (fs.existsSync(path.join(x, 'pachet.yaml')) ? path.resolve(x) : path.join(loc, 'pachete', x));
const pachetele = (loc) => {
  const d = path.join(loc, 'pachete');
  return fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(d, e.name, 'pachet.yaml'))).map((e) => e.name).sort() : [];
};

function main() {
  const a = argumente(process.argv.slice(2));
  const [comanda, ...rest] = a._;
  const loc = path.resolve(a.loc || process.cwd());
  if (comanda === 'nou') {
    const [id] = rest;
    const piese = String(a.piese || '').split(',').map((x) => x.trim()).filter(Boolean);
    const r = P.nou(loc, id, { piese, nume: a.nume || '' });
    console.log(`Pachetul „${id}” e făcut din schelet: ${path.relative(loc, r.dir)} (${r.fisiere.length} fișiere; formulare: ${r.formulare.join(', ')}).`);
    console.log('Locurile goale („[de completat: …]”) sunt întrebările rețetei; `node pachet.js verifica` le arată pe toate.');
    return 0;
  }
  if (comanda === 'verifica') {
    const ids = rest.length ? rest : pachetele(loc);
    if (!ids.length) throw new Error(`În ${loc} nu e niciun pachet (pachete/<id>/pachet.yaml).`);
    const rezultate = ids.map((x) => ({ pachet: x, probleme: P.verifica(dirPachet(loc, x)) }));
    if (a.json) console.log(JSON.stringify(rezultate, null, 1));
    else for (const r of rezultate) console.log(r.probleme.length ? `${r.pachet}: ${r.probleme.length} de adus la zi\n${r.probleme.map((x) => `  ${x}`).join('\n')}` : `${r.pachet}: trece`);
    return rezultate.some((r) => r.probleme.length) ? 1 : 0;
  }
  if (comanda === 'publica') {
    const [x] = rest;
    if (!x) throw new Error('Folosire: node pachet.js publica <id>');
    const r = P.publica(dirPachet(loc, x));
    console.log(`Publicat: ${r.tag}${r.dinVersiunea ? ` (înainte: ${r.dinVersiunea})` : ''}${r.comis ? '; folderul pachetului comis' : ''}${r.trimis ? '; tagul trimis la depozitul de la distanță' : ''}.`);
    return 0;
  }
  if (comanda === 'lista') {
    const c = P.conventii(fs.existsSync(path.join(loc, 'loc.yaml')) ? loc : null);
    const rand = pachetele(loc).map((id) => {
      const d = parseaza(fs.readFileSync(path.join(loc, 'pachete', id, 'pachet.yaml'), 'utf8')) || {};
      const v = P.versiuni(path.join(loc, 'pachete', id), id);
      return { id, versiune: String(d.versiune || ''), publicata: v[v.length - 1] || null, reteta: Number(d.reteta || 0), reteta_locului: c.reteta, piese: d.piese || [] };
    });
    if (a.json) console.log(JSON.stringify(rand, null, 1));
    else for (const r of rand) console.log(`${r.id}: în lucru ${r.versiune}, publicată ${r.publicata || 'niciuna'}; rețeta ${r.reteta}${r.reteta < r.reteta_locului ? ` (rețeta e la ${r.reteta_locului})` : ''}; piese: ${[].concat(r.piese).join(', ') || 'niciuna'}`);
    return 0;
  }
  throw new Error('Folosire: node pachet.js nou|verifica|publica|lista … (vezi capul fișierului)');
}

try { process.exit(main()); } catch (e) { console.error(e.message); process.exit(1); }
