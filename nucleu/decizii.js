'use strict';
// Hotărârile (docs/memoria-organizatiei.md §8): un fișier pe hotărâre, în `memorie/decizii/<AAAA-LL-ZZ>-<subiect>.md`, cu
// data, cine a hotărât, vorbele lui și ce a schimbat. Sunt istorie, nu lege: regula curentă stă în regulament, în
// standarde și în fișe, iar nimic de aici nu le atinge. O hotărâre nu se rescrie: una înlocuită primește în antet
// `inlocuita_de: <fișierul celei noi>` (specificația §7), pe care căutarea îl citește deja (`memorie.stareaNotei`).
// Urma unei sesiuni de Jurnal stă tot aici (`sesiune-jurnal.js`), cu `tip: sesiune-jurnal` (înainte de 1 dec., `tip: sedinta`).
//
// Forma unei hotărâri scrise de somn:
//   ---
//   tip: hotarare
//   titlu: "Ofertele merg doar în PDF"
//   data: 2026-11-23
//   hotarat_de: om:luciana
//   conversatia: memorie/conversatii/2026/11/2026-11-23-oferta-lumina.md
//   scrisa_de: somn
//   inlocuieste: 2026-11-10-ofertele-in-word.md          (când e cazul)
//   ---
//
//   # Ofertele merg doar în PDF
//
//   Hotărât de Luciana Pop, pe 2026-11-23, în discuția „Oferta Lumina”. Scrisă de somn, din vorbele omului.
//
//   ## Vorbele
//
//   > de acum ofertele merg doar în PDF
//
//   ## Ce a schimbat
//
//   Ofertele se trimit doar în PDF, nu și în Word.
//
//   lista(loc)                    hotărârile (fără sesiunile de Jurnal), de la cea mai veche: { id, fisier, titlu, data, hotaratDe, conversatia, inlocuitaDe, retrasa, text }
//   scrie(loc, h)                 { id, fisier, nou }; aceeași hotărâre din aceeași discuție nu se scrie a doua oară
//   inlocuieste(loc, id, deFisier)   pune `inlocuita_de` pe cea veche; true dacă s-a schimbat

const fs = require('fs');
const path = require('path');
const antet = require('./antet');
const { cale } = require('./structura');
const { slug } = require('./om');
const note = require('./note');

const ORDINE = ['tip', 'titlu', 'data', 'hotarat_de', 'conversatia', 'scrisa_de', 'inlocuieste', 'inlocuita_de', 'retrasa'];
const ID_HOTARARE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]{0,80}$/;
const text = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());

function lista(loc) {
  const dir = path.join(loc, cale.decizii());
  let fis = [];
  try { fis = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.includes('.varianta-')).sort(); } catch { return []; }
  const out = [];
  for (const f of fis) {
    let d;
    let corp;
    try { ({ date: d, corp } = antet.citeste(loc, `${cale.decizii()}/${f}`)); } catch { continue; }
    if (d.tip === 'sesiune-jurnal' || d.tip === 'sedinta') continue;
    out.push({
      id: f.slice(0, -3), fisier: f, titlu: text(d.titlu) || (/^# (.+)$/m.exec(corp) || [])[1] || f.slice(0, -3), data: text(d.data) || (/^(\d{4}-\d{2}-\d{2})/.exec(f) || [])[1] || null,
      hotaratDe: text(d.hotarat_de), conversatia: text(d.conversatia), inlocuitaDe: text(d.inlocuita_de) || text(d.superseded_by), retrasa: text(d.retrasa),
      text: corp,
    });
  }
  return out;
}

const valabile = (loc) => lista(loc).filter((h) => !h.inlocuitaDe && !h.retrasa);

const acelasi = (a, b) => note.fara(note.textFinal(a)) === note.fara(note.textFinal(b));

// h: { data, titlu, om (id), numeOm, vorbe, ceASchimbat, conversatia, discutia (titlul ei), inlocuieste (fișierul sau id-ul celei vechi) }
function scrie(loc, h) {
  const titlu = note.textScris(h.titlu || h.ceASchimbat).slice(0, 150);
  const existenta = lista(loc).find((x) => x.conversatia && x.conversatia === (h.conversatia || null) && (acelasi(x.titlu, titlu) || x.text.includes(note.textScris(h.ceASchimbat))));
  if (existenta) return { id: existenta.id, fisier: existenta.fisier, nou: false };
  let baza = slug(titlu).slice(0, 60).replace(/-+$/, '') || 'hotarare';
  // numele unei urme de sesiune de Jurnal (și cel vechi) nu e al unei hotărâri obișnuite
  if (/^(sesiune-jurnal|sedinta)(-|$)/.test(baza)) baza = `hotarare-${baza}`;
  let id = `${h.data}-${baza}`;
  for (let n = 2; fs.existsSync(path.join(loc, cale.decizii(), `${id}.md`)); n++) id = `${h.data}-${baza}-${n}`;
  const veche = h.inlocuieste ? String(h.inlocuieste).replace(/\.md$/, '') : null;
  const date = { tip: 'hotarare', titlu, data: h.data, hotarat_de: h.om ? `om:${h.om}` : undefined, conversatia: h.conversatia || undefined, scrisa_de: 'somn', inlocuieste: veche ? `${veche}.md` : undefined };
  const corp = [
    `# ${titlu}`, '',
    `Hotărât de ${h.numeOm || h.om || 'un om'}, pe ${h.data}${h.discutia ? `, în discuția „${h.discutia}”` : ''}. Scrisă de somn, din vorbele omului.`, '',
    '## Vorbele', '', ...String(h.vorbe || '').split(/\r?\n/).map((r) => `> ${r}`), '',
    '## Ce a schimbat', '', note.textScris(h.ceASchimbat), ...(veche ? ['', `Înlocuiește hotărârea [${veche}](${veche}.md).`] : []),
  ].join('\n');
  antet.scrie(loc, `${cale.decizii()}/${id}.md`, date, corp, { ordine: ORDINE });
  return { id, fisier: `${id}.md`, nou: true };
}

// Hotărârea veche primește `inlocuita_de`; restul ei rămâne întocmai.
function inlocuieste(loc, id, deFisier) {
  const rel = `${cale.decizii()}/${String(id).replace(/\.md$/, '')}.md`;
  const abs = path.join(loc, rel);
  let t;
  try { t = fs.readFileSync(abs, 'utf8'); } catch { return false; }
  const cap = /^---(\r?\n)([\s\S]*?)\r?\n---/.exec(t);
  if (cap && /^inlocuita_de:/m.test(cap[2])) return false;
  const nou = cap ? `---${cap[1]}${cap[2]}${cap[1]}inlocuita_de: ${deFisier}${cap[1]}---${t.slice(cap[0].length)}` : `---\ninlocuita_de: ${deFisier}\n---\n\n${t}`;
  const tmp = `${abs}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, nou);
  fs.renameSync(tmp, abs);
  return true;
}

module.exports = { lista, valabile, scrie, inlocuieste, ID_HOTARARE };
