#!/usr/bin/env node
'use strict';
// Cărțile din biblioteca unui rol (§7). Biblioteca e un folder: `<pachet>/rol/biblioteca` la sursa unui pachet,
// `roluri/<id>/biblioteca` într-un loc. Textul unei cărți se copiază întocmai de la sursă, fără model.
//
//   adauga <biblioteca> <adresa> --id <nume-scurt> [--pentru "la ce folosește"] [--fel lege] [--putere obliga|sfatuieste|descrie] [--se-verifica lunar|trimestrial|anual|niciodata] [--titlu "…"]
//          fără --putere, legea obligă, restul sfătuiește (docs/memoria-agentilor.md §7)
//          adresa: un act de pe legislatie.just.ro (forma consolidată), un act UE (CELEX, ELI sau o adresă EUR-Lex: consolidarea
//          cea mai nouă în română, din Cellar, fiindcă EUR-Lex nu dă paginile programelor) sau orice pagină (textul ei)
//   verifica <biblioteca> [--toate] [--json]   cărțile ajunse la termen se compară cu sursa; cea schimbată se înlocuiește și se spune ce s-a schimbat;
//          într-un loc, semnele și notele caietului de pe părțile schimbate primesc „de reverificat”
//   cuprins <biblioteca>                       cuprinsul, făcut din antetele cărților
//
// Într-un loc, `verifica` sare cărțile venite cu pachetul: acelea se aduc la zi la sursa pachetului, unde se scrie
// și lista schimbărilor (`schimbari.md`). Când și cum deschide rolul o carte e în `indrumari/biblioteca.md`.

const fs = require('fs');
const path = require('path');
const B = require('./nucleu/biblioteca');

const VALORI = ['--id', '--pentru', '--fel', '--putere', '--se-verifica', '--titlu'];

async function main() {
  const o = { _: [] };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (VALORI.includes(argv[i])) o[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith('--')) o[argv[i].slice(2)] = true;
    else o._.push(argv[i]);
  }
  const [comanda, dirDat, adresa] = o._;
  if (!comanda || !dirDat) throw new Error('Folosire: node carti.js adauga|verifica|cuprins <biblioteca> …');
  const dir = path.resolve(dirDat);

  if (comanda === 'adauga') {
    if (!adresa) throw new Error('Lipsește adresa cărții.');
    const r = await B.adaugaCarte(dir, adresa, { id: o.id, pentru: o.pentru || '', fel: o.fel || 'lege', putere: o.putere || null, seVerifica: o['se-verifica'] || 'lunar', titlu: o.titlu || null });
    console.log(`Carte adăugată: ${r.fisier} · ${r.titlu} · putere: ${r.putere}${r.formaDin ? ` · forma din ${r.formaDin}` : ''} · ${r.marime} de caractere`);
    return;
  }
  if (comanda === 'verifica') {
    // cărțile pachetului, într-un loc, nu sunt ale locului
    const manifest = path.join(dir, '..', 'pachet.json');
    const sari = fs.existsSync(manifest)
      ? new Set(Object.keys(JSON.parse(fs.readFileSync(manifest, 'utf8')).fisiere || {}).filter((r) => r.includes('/biblioteca/')).map((r) => path.basename(r)))
      : new Set();
    const raport = await B.verificaCarti(dir, { toate: !!o.toate, sari });
    if (o.json) { console.log(JSON.stringify(raport, null, 1)); return; }
    if (!raport.length) { console.log('Nicio carte nu e la termenul de verificare.'); return; }
    for (const r of raport) {
      if (r.rezultat === 'neschimbata') console.log(`neschimbată  ${r.titlu}`);
      else if (r.rezultat === 'neajunsa') console.log(`NEAJUNSĂ     ${r.titlu}: ${r.motiv}`);
      else {
        console.log(`SCHIMBATĂ    ${r.titlu}: forma din ${r.formaVeche || '?'} → ${r.formaNoua || '?'}`);
        for (const [ce, lista] of [['schimbate', r.schimbate], ['noi', r.noi], ['scoase', r.scoase]]) if (lista.length) console.log(`  ${ce}: ${lista.join('; ')}`);
        const dr = r.deReverificat;
        if (dr && (dr.semne.length || dr.note.length)) console.log(`  de reverificat: ${dr.semne.length} ${dr.semne.length === 1 ? 'semn' : 'semne'}, ${dr.note.length} ${dr.note.length === 1 ? 'notă' : 'note'} din caiet`);
      }
    }
    return;
  }
  if (comanda === 'cuprins') { console.log(B.textCuprins(B.citesteCarti(dir))); return; }
  throw new Error(`Comandă necunoscută: ${comanda}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
