#!/usr/bin/env node
'use strict';
// Pachetele, la sursa lor: în locul pachetelor (`…\organizatii\pachete`), unde un pachet de rol stă în `pachete/<id>/`,
// iar unul de conector în `conectori/<id>/` (§7, §10). Aceleași comenzi pentru amândouă.
//
//   nou <id> [--piese texte-oficiale,carti-de-referinta,calendar,evidente,verificari] [--nume "…"]
//                    pachetul de rol nou, din scheletul locului (`reteta/schelet/`): ce e comun vine scris, ce e specific
//                    vine ca loc gol cu întrebarea lui; fiecare piesă spusă „da” la delimitare își aduce părțile
//   nou <id> --fel conector --forma cont|propriu [--nume "…"]
//                    conectorul nou, din `reteta/schelet/conector/` (și `conector-propriu/`, la cel cu server făcut de noi)
//   nou <id> --fel interfata [--de-la baza|<id>] [--nume "…"]
//                    interfața nouă (§13), din `reteta/schelet/interfata/` și pagina cu testele interfeței de la care
//                    pornește: implicit cea de bază, a programului
//   verifica [<id>…] [--json]
//                    ce lipsește sau iese din structură; fără id, toate pachetele locului (după o schimbare a rețetei);
//                    apoi avertismentele și golurile spuse cinstit („[de aflat: …]”), care nu opresc publicarea
//   publica <id>     verificarea trece, folderul pachetului se comite și versiunea primește tagul `<id>-<versiune>`;
//                    organizațiile iau pachetul doar dintr-o versiune publicată
//   livreaza <id> --organizatie <loc> [--scoate]
//                    un conector, către o singură organizație (13 dec.; §10): ultima versiune publicată, întreagă, în
//                    `<loc>/conectori/<id>/`, cu `livrare.json` (versiunea, ziua, cine, amprenta); commitul ia doar acel
//                    folder, iar sincronizarea locului îl duce la membri, care îl instalează cu `conector.js instaleaza
//                    <id>`; cu --scoate, livrarea pleacă (ce e instalat la oameni rămâne până la `conector.js scoate`)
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
    if (['--piese', '--nume', '--loc', '--fel', '--forma', '--de-la', '--organizatie'].includes(argv[i])) a[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = true;
    else a._.push(argv[i]);
  }
  return a;
}

// Un pachet după id, în oricare din folderele locului (`pachete/`, `conectori/`), sau după cale.
const dirPachet = (loc, x) => (fs.existsSync(path.join(x, 'pachet.yaml')) ? path.resolve(x)
  : Object.values(P.FELURI).map((f) => path.join(loc, f, x)).find((d) => fs.existsSync(path.join(d, 'pachet.yaml'))) || path.join(loc, 'pachete', x));
const pachetele = (loc) => Object.values(P.FELURI).flatMap((f) => {
  const d = path.join(loc, f);
  return fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(d, e.name, 'pachet.yaml'))).map((e) => e.name) : [];
}).sort();

function main() {
  const a = argumente(process.argv.slice(2));
  const [comanda, ...rest] = a._;
  const loc = path.resolve(a.loc || process.cwd());
  if (comanda === 'nou') {
    const [id] = rest;
    const piese = String(a.piese || '').split(',').map((x) => x.trim()).filter(Boolean);
    const r = P.nou(loc, id, { piese, nume: a.nume || '', fel: a.fel || 'rol', forma: a.forma || 'cont', deLa: a['de-la'] || null });
    console.log(`Pachetul „${id}” e făcut din schelet: ${path.relative(loc, r.dir)} (${r.fisiere.length} fișiere${r.formulare.length ? `; formulare: ${r.formulare.join(', ')}` : ''}).`);
    console.log('Locurile goale („[de completat: …]”) sunt întrebările rețetei; `node pachet.js verifica` le arată pe toate.');
    return 0;
  }
  if (comanda === 'verifica') {
    const ids = rest.length ? rest : pachetele(loc);
    if (!ids.length) throw new Error(`În ${loc} nu e niciun pachet (pachete/<id>/pachet.yaml).`);
    // pe lângă probleme, avertismentele și golurile spuse cinstit („[de aflat: …]”), care nu opresc publicarea
    const rezultate = ids.map((x) => ({ pachet: x, probleme: P.verifica(dirPachet(loc, x)), ...P.semnale(dirPachet(loc, x)) }));
    if (a.json) console.log(JSON.stringify(rezultate, null, 1));
    else {
      for (const r of rezultate) {
        console.log(r.probleme.length ? `${r.pachet}: ${r.probleme.length} de adus la zi\n${r.probleme.map((x) => `  ${x}`).join('\n')}` : `${r.pachet}: trece`);
        if (r.avertismente.length) console.log(`  ${r.avertismente.length === 1 ? 'un avertisment' : `${r.avertismente.length} avertismente`} (nu opresc publicarea):\n${r.avertismente.map((x) => `    ${x}`).join('\n')}`);
        if (r.deAflat.length) console.log(`  ${r.deAflat.length === 1 ? 'un gol spus' : `${r.deAflat.length} goluri spuse`} („[de aflat: …]”, se publică așa):\n${r.deAflat.map((x) => `    ${x}`).join('\n')}`);
      }
    }
    return rezultate.some((r) => r.probleme.length) ? 1 : 0;
  }
  if (comanda === 'publica') {
    const [x] = rest;
    if (!x) throw new Error('Folosire: node pachet.js publica <id>');
    const r = P.publica(dirPachet(loc, x));
    console.log(`Publicat: ${r.tag}${r.dinVersiunea ? ` (înainte: ${r.dinVersiunea})` : ''}${r.comis ? '; folderul pachetului comis' : ''}; tagul pleacă la depozitul de la distanță la sincronizarea locului.`);
    return 0;
  }
  if (comanda === 'livreaza') {
    const [x] = rest;
    if (!x || !a.organizatie || a.organizatie === true) throw new Error('Folosire: node pachet.js livreaza <id> --organizatie <loc> [--scoate]');
    const C = require('./nucleu/conectori');
    if (a.scoate) {
      const r = C.retrageLivrarea({ organizatie: a.organizatie, id: path.basename(x) });
      console.log(`Livrarea conectorului „${r.id}”${r.versiune ? ` ${r.versiune}` : ''} e retrasă din organizația „${r.nume}”${r.comis ? '; commitul pleacă la sincronizarea locului' : ''}. Ce e instalat la oameni rămâne până la \`conector.js scoate ${r.id}\`.`);
      return 0;
    }
    const dir = dirPachet(loc, x);
    const org = path.resolve(a.organizatie);
    const r = C.livreaza({ pachet: dir, organizatie: org, de: require('./nucleu/om').omulDeAici(org).om });
    if (r.neschimbat) { console.log(`Conectorul „${r.id}” ${r.versiune} e deja livrat în organizația „${r.nume}”, neschimbat.`); return 0; }
    console.log(`Livrat: conectorul „${r.id}” ${r.versiune}${r.dinVersiunea ? ` (înainte: ${r.dinVersiunea})` : ''} în organizația „${r.nume}” (conectori/${r.id}/)${r.comis ? '; commitul pleacă la sincronizarea locului' : ''}.`);
    console.log(r.al === 'organizatie'
      ? `E al organizației: îl instalează doar omul la care stă cheia, cu \`node conector.js instaleaza ${r.id} --organizatie <loc>\`.`
      : `Membrii îl instalează, fiecare la el, cu \`node conector.js instaleaza ${r.id}\`; cine îl are deja află de versiunea nouă din \`conector.js stare\` și la pornirea sesiunii.`);
    return 0;
  }
  if (comanda === 'lista') {
    const c = P.conventii(fs.existsSync(path.join(loc, 'loc.yaml')) ? loc : null);
    const rand = pachetele(loc).map((id) => {
      const dir = dirPachet(loc, id);
      const d = parseaza(fs.readFileSync(path.join(dir, 'pachet.yaml'), 'utf8')) || {};
      const v = P.versiuni(dir, id);
      return { id, fel: P.felul(dir), versiune: String(d.versiune || ''), publicata: v[v.length - 1] || null, reteta: Number(d.reteta || 0), reteta_locului: c.reteta, piese: d.piese || [], capacitati: d.capacitati || [] };
    });
    if (a.json) console.log(JSON.stringify(rand, null, 1));
    else for (const r of rand) console.log(`${r.fel === 'conector' ? `conector ${r.id} (${[].concat(r.capacitati).join(', ')})` : r.fel === 'interfata' ? `interfața ${r.id}` : r.id}: în lucru ${r.versiune}, publicată ${r.publicata || 'niciuna'}; rețeta ${r.reteta}${r.reteta < r.reteta_locului ? ` (rețeta e la ${r.reteta_locului})` : ''}${r.fel === 'rol' ? `; piese: ${[].concat(r.piese).join(', ') || 'niciuna'}` : ''}`);
    return 0;
  }
  throw new Error('Folosire: node pachet.js nou|verifica|publica|livreaza|lista … (vezi capul fișierului)');
}

try { process.exit(main()); } catch (e) { console.error(e.message); process.exit(1); }
