'use strict';
// Biblioteca unui rol (§7): cărțile de specialitate, `roluri/<id>/biblioteca/*.md`. Rolul nu le ține minte:
// le deschide rar, când cunoașterea lui nu ajunge. O carte e un fișier cu antet (titlu, la ce folosește, sursa,
// din ce dată e forma, când a fost verificată, cât de des se verifică) și textul întreg.
//  - cărțile care se schimbă (legi) se copiază întocmai din forma la zi publicată de stat, fără model;
//  - cărțile stabile (o metodă, un manual) au `se_verifica: niciodata`;
//  - cuprinsul (`cuprins.md`) îl face programul din antete; semnele locului (`semne.md`) și jurnalul
//    schimbărilor (`schimbari.md`) nu sunt cărți.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { frontmatter } = require('./yaml');

const NU_SUNT_CARTI = ['cuprins.md', 'semne.md', 'schimbari.md'];
// După câte zile fără verificare o carte e socotită veche: termenul ei, cu o jumătate de termen îngăduință.
const ZILE = { lunar: 45, trimestrial: 135, anual: 550 };
const ZI = 24 * 3600 * 1000;
const azi = () => new Date().toISOString().slice(0, 10);
const amprenta = (text) => crypto.createHash('sha256').update(String(text).replace(/\r\n/g, '\n').trim()).digest('hex').slice(0, 16);
const data = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));

// ---------- Cărțile unei biblioteci ----------

function citesteCarti(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !NU_SUNT_CARTI.includes(f)).sort().map((f) => {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const { date, corp } = frontmatter(text);
    return { fisier: f, titlu: date.titlu || f.replace(/\.md$/, ''), fel: date.fel || 'carte', pentru: date.pentru || '', sursa: date.sursa || '',
      formaDin: data(date.forma_din), verificatLa: data(date.verificat_la), seVerifica: date.se_verifica || 'niciodata', amprenta: date.amprenta || '',
      marime: (corp || '').length };
  });
}

// O carte care se schimbă e veche când verificarea ei a trecut de termen. Una stabilă nu se învechește.
function eVeche(carte, zi = azi()) {
  const zile = ZILE[carte.seVerifica];
  if (!zile) return false;
  if (!carte.verificatLa) return true;
  return (Date.parse(zi) - Date.parse(carte.verificatLa)) / ZI > zile;
}

// ---------- Cuprinsul: o pagină, făcută din antete ----------

function textCuprins(carti, { alePachetului = null, zi = azi() } = {}) {
  const rand = (c) => {
    const forma = c.formaDin ? `forma din ${c.formaDin}` : '';
    const verificata = c.seVerifica === 'niciodata' ? 'carte stabilă' : (c.verificatLa ? `verificată la ${c.verificatLa}` : 'neverificată');
    const veche = eVeche(c, zi) ? ' **Veche: verificarea a trecut de termen.**' : '';
    const amanunte = [forma, verificata, `${Math.round(c.marime / 1000)} mii de caractere`].filter(Boolean).join('; ');
    return `- [${c.titlu}](${c.fisier})${c.pentru ? `: ${c.pentru}` : ''} (${amanunte}).${veche}`;
  };
  const alePach = alePachetului ? carti.filter((c) => alePachetului.has(c.fisier)) : carti;
  const aleLoc = alePachetului ? carti.filter((c) => !alePachetului.has(c.fisier)) : [];
  const vechi = carti.filter((c) => eVeche(c, zi));
  const bucati = ['# Biblioteca: cuprinsul', '',
    'Făcut de program din antetele cărților; nu se editează aici. Cărțile nu se citesc întregi: cauți în ele articolul sau capitolul de care ai nevoie, începând de la [semnele locului](semne.md). Când și cum se deschide o carte e în `proceduri/biblioteca.md`.', ''];
  if (vechi.length) bucati.push(`**${vechi.length === 1 ? 'O carte e veche' : `${vechi.length} cărți sunt vechi`}: verificarea a trecut de termen.** La un răspuns cu urmări (amendă, termen, document semnat) spui omului din ce dată e cartea și că nu a mai fost verificată.`, '');
  if (alePach.length) bucati.push(alePachetului ? '## Cărțile cu care a venit rolul' : '## Cărțile', '', ...alePach.map(rand), '');
  if (aleLoc.length) bucati.push('## Cărțile adăugate aici', '', 'Sunt ale locului: pachetul nu le atinge și nu le aduce la zi.', '', ...aleLoc.map(rand), '');
  if (!carti.length) bucati.push('Biblioteca nu are încă nicio carte.', '');
  return bucati.join('\n');
}

// Cuprinsul fiecărui rol cu bibliotecă, la zi; cărțile pachetului se deosebesc de ale locului după `pachet.json`.
function scrieCuprinsuri(loc, zi = azi()) {
  const dirRoluri = path.join(loc, 'roluri');
  if (!fs.existsSync(dirRoluri)) return [];
  const scrise = [];
  for (const d of fs.readdirSync(dirRoluri, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(dirRoluri, d.name, 'biblioteca');
    const carti = citesteCarti(dir);
    if (!carti.length) continue;
    const manifest = path.join(dirRoluri, d.name, 'pachet.json');
    const alePachetului = fs.existsSync(manifest)
      ? new Set(Object.keys(JSON.parse(fs.readFileSync(manifest, 'utf8')).fisiere || {}).filter((r) => r.startsWith(`roluri/${d.name}/biblioteca/`)).map((r) => path.basename(r)))
      : null;
    const text = textCuprins(carti, { alePachetului, zi });
    const p = path.join(dir, 'cuprins.md');
    if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) fs.writeFileSync(p, text);
    scrise.push(d.name);
  }
  return scrise;
}

// ---------- Din pagina oficială în text ----------

const ENTITATI = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", laquo: '«', raquo: '»', bdquo: '„', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', sect: '§', deg: '°' };
const faraEntitati = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in ENTITATI ? ENTITATI[n.toLowerCase()] : m));

// Titlurile de structură ale unui act, din clasele portalului legislativ (legislatie.just.ro), ca titluri Markdown.
const TITLURI = [[/^S_(TTL|PRT|CRT|ANX|CAP)_TTL$/, '## '], [/^S_(SEC|SSC|SBS)_TTL$/, '### '], [/^S_ART_TTL$/, '#### ']];
// Bucățile care încep pe rând nou.
const RAND_NOU = /^S_(ALN|LIT|PCT|LIN|PAR|NTA|NTA_PAR|SMN|SMN_PAR|CIT|ALN_TTL|LIT_TTL|PCT_TTL)$/;

const DEN = '\u0001';

function htmlInText(html) {
  let t = String(html);
  t = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  // formele scurte ascunse ale notelor („...”) nu fac parte din text
  t = t.replace(/<span[^>]*class="S_[A-Z]+_SHORT"[^>]*>[\s\S]*?<\/span>/gi, '');
  t = t.replace(/<span[^>]*class="S_[A-Z]+_DEN"[^>]*>\s*<\/span>/gi, '');
  t = t.replace(/<span[^>]*class="(S_[A-Z_]+)"[^>]*>/gi, (m, clasa) => {
    for (const [tipar, semn] of TITLURI) if (tipar.test(clasa)) return `\n\n${semn}`;
    if (/_DEN$/.test(clasa)) return DEN;
    if (/_BDY$/.test(clasa) && !/^S_(ALN|LIT|PCT|LIN|EMT|PUB)_BDY$/.test(clasa)) return '\n';
    if (/^S_(ALN|LIT|PCT)_TTL$/.test(clasa)) return '\n';
    if (RAND_NOU.test(clasa)) return '\n';
    return '';
  });
  t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|table|h\d|li)>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]+>/g, '');
  t = faraEntitati(t).replace(/\r/g, '').replace(/[ \t ]+/g, ' ');
  // denumirea unui titlu stă pe rândul lui („Capitolul I: Dispoziții generale”); semnele de desfăcut ale paginii („+”) nu sunt text
  t = t.replace(new RegExp(`\\s*${DEN}\\s*`, 'g'), ': ').replace(/^(#{2,4} [^\n]*?): *$/gm, '$1').replace(/^ *\+ *$/gm, '').replace(/^: /gm, '');
  // un titlu și denumirea lui stau pe același rând
  t = t.split('\n').map((r) => r.trim()).join('\n').replace(/^(#{2,4}) ?\n+(?!#)/gm, '$1 ').replace(/^(#{2,4} [^\n]*)\n(?!\n)/gm, '$1\n\n');
  t = t.replace(/\n{3,}/g, '\n\n');
  // pe portal, denumirea unui capitol sau a unei secțiuni e primul rând de sub titlu: o urcăm lângă el
  t = t.replace(/^(#{2,3} [^\n:]+)\n\n(?![#(])([^\n]{1,140}[^\n.;:,])\n/gm, '$1: $2\n');
  return t.trim();
}

// Ce se poate afla dintr-o pagină a portalului legislativ: textul formei la zi, titlul și data consolidării.
function dinPortal(html) {
  const inceput = html.indexOf('id="div_Formaconsolidata"');
  if (inceput < 0) return null;
  const sfarsit = html.indexOf('id="div_Formerepublicate"', inceput);
  const bucata = html.slice(html.indexOf('>', inceput) + 1, sfarsit < 0 ? html.length : html.lastIndexOf('<div', sfarsit));
  const den = /<span class="S_DEN">([\s\S]*?)<\/span>/.exec(bucata);
  const hdr = /<span class="S_HDR">([\s\S]*?)<\/span>/.exec(bucata);
  const titlu = faraEntitati([den, hdr].filter(Boolean).map((m) => m[1].replace(/<[^>]+>/g, ' ')).join(' ')).replace(/\s+/g, ' ').trim();
  // în istoricul consolidărilor, forma afișată e cea fără legătură (cu roșu)
  const cons = /title='Consolidarea din (\d\d)\.(\d\d)\.(\d{4})' style='color:red/.exec(html);
  const pub = /MONITORUL OFICIAL nr\. [^<]*? din (\d{1,2}) (\w+) (\d{4})/.exec(bucata);
  return { titlu, formaDin: cons ? `${cons[3]}-${cons[2]}-${cons[1]}` : '', publicat: pub ? pub[0] : '', text: htmlInText(bucata) };
}

async function descarca(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (founderOS; biblioteca rolurilor)' }, redirect: 'follow' });
  if (!r.ok) throw new Error(`${url}: răspuns ${r.status}`);
  return r.text();
}

// Textul la zi al unei surse: de pe portalul legislativ, forma consolidată; de oriunde altundeva, textul paginii.
async function aduceText(url, { ia = descarca } = {}) {
  // Pe portalul legislativ, pagina actului de bază (`DetaliiDocument/<id>`) arată mereu forma la zi, cu data ei.
  // O adresă a unei forme anume (o consolidare, pagina de afișare) se duce la actul de bază, numit în pagina ei.
  const portal = /^(https?:\/\/legislatie\.just\.ro)\/public\/DetaliiDocument(?:Afis)?\/(\d+)/i.exec(url);
  let sursa = portal ? `${portal[1]}/Public/DetaliiDocument/${portal[2]}` : url;
  let html = await ia(sursa);
  const baza = portal && /incarcaFormaDeBaza\((\d+)\)/.exec(html);
  if (baza && baza[1] !== portal[2]) { sursa = `${portal[1]}/Public/DetaliiDocument/${baza[1]}`; html = await ia(sursa); }
  const p = dinPortal(html);
  if (p && p.text.length > 200) return { ...p, sursa };
  const titlu = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const corp = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html);
  return { titlu: titlu ? faraEntitati(titlu[1]).replace(/\s+/g, ' ').trim() : '', formaDin: '', publicat: '', text: htmlInText(corp ? corp[1] : html), sursa };
}

// ---------- Scrierea și verificarea unei cărți ----------

const q = (s) => JSON.stringify(String(s));
function textCarte({ titlu, fel = 'lege', pentru = '', sursa = '', formaDin = '', verificatLa = azi(), seVerifica = 'lunar', text }) {
  const antet = [`titlu: ${q(titlu)}`, `fel: ${fel}`, pentru && `pentru: ${q(pentru)}`, sursa && `sursa: ${sursa}`, formaDin && `forma_din: ${formaDin}`,
    seVerifica !== 'niciodata' && `verificat_la: ${verificatLa}`, `se_verifica: ${seVerifica}`, `amprenta: ${amprenta(text)}`].filter(Boolean);
  return `---\n${antet.join('\n')}\n---\n\n# ${titlu}\n\n${text.trim()}\n`;
}

const corpCarte = (continut) => String(frontmatter(continut).corp || '').replace(/^\s*# [^\n]*\n/, '').trim();

// Bucățile unei cărți, pe titluri (articole, capitole, anexe), ca să se poată spune ce s-a schimbat.
function bucati(text) {
  const m = new Map();
  let titlu = 'Început';
  for (const rand of String(text).split('\n')) {
    if (/^#{2,4} /.test(rand)) { titlu = rand.replace(/^#+ /, '').trim(); let n = 2; const baza = titlu; while (m.has(titlu)) titlu = `${baza} (${n++})`; m.set(titlu, ''); continue; }
    m.set(titlu, `${m.get(titlu) || ''}${rand}\n`);
  }
  return m;
}

function diferente(vechi, nou) {
  const a = bucati(vechi);
  const b = bucati(nou);
  return {
    schimbate: [...b.keys()].filter((k) => a.has(k) && a.get(k).trim() !== b.get(k).trim()),
    noi: [...b.keys()].filter((k) => !a.has(k)),
    scoase: [...a.keys()].filter((k) => !b.has(k)),
  };
}

// Adaugă o carte dintr-o sursă de pe internet. Textul se copiază întocmai, fără model.
async function adaugaCarte(dir, url, { id, pentru = '', fel = 'lege', seVerifica = 'lunar', titlu = null, ia, zi = azi() } = {}) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(id || ''))) throw new Error('Cartea are nevoie de un nume scurt (--id): litere mici, cifre, liniuțe.');
  const p = await aduceText(url, { ia });
  if (p.text.length < 200) throw new Error(`De la ${url} nu a venit un text de carte.`);
  fs.mkdirSync(dir, { recursive: true });
  const fisier = path.join(dir, `${id}.md`);
  fs.writeFileSync(fisier, textCarte({ titlu: titlu || p.titlu || id, fel, pentru, sursa: p.sursa || url, formaDin: p.formaDin, verificatLa: zi, seVerifica, text: p.text }));
  return { fisier: `${id}.md`, titlu: titlu || p.titlu || id, formaDin: p.formaDin, marime: p.text.length };
}

// Verifică la sursă cărțile care se schimbă. Una neschimbată primește doar data verificării; una schimbată
// se înlocuiește cu textul nou și se spune ce bucăți s-au schimbat. `sari` numește cărțile care nu sunt ale celui
// care verifică (cărțile pachetului, într-un loc). Fără `toate`, se verifică doar cele ajunse la termen.
async function verificaCarti(dir, { toate = false, sari = new Set(), ia, zi = azi() } = {}) {
  const raport = [];
  for (const c of citesteCarti(dir)) {
    if (c.seVerifica === 'niciodata' || !c.sursa || sari.has(c.fisier)) continue;
    const zile = { lunar: 28, trimestrial: 85, anual: 350 }[c.seVerifica] || 28;
    if (!toate && c.verificatLa && (Date.parse(zi) - Date.parse(c.verificatLa)) / ZI < zile) continue;
    const cale = path.join(dir, c.fisier);
    const continut = fs.readFileSync(cale, 'utf8');
    const { date } = frontmatter(continut);
    let p;
    try { p = await aduceText(c.sursa, { ia }); } catch (e) { raport.push({ fisier: c.fisier, titlu: c.titlu, rezultat: 'neajunsa', motiv: e.message }); continue; }
    if (p.text.length < 200) { raport.push({ fisier: c.fisier, titlu: c.titlu, rezultat: 'neajunsa', motiv: 'sursa nu a dat un text de carte' }); continue; }
    const vechi = corpCarte(continut);
    const comune = { titlu: c.titlu, fel: c.fel, pentru: date.pentru || '', sursa: c.sursa, verificatLa: zi, seVerifica: c.seVerifica };
    if (amprenta(p.text) === amprenta(vechi)) {
      fs.writeFileSync(cale, textCarte({ ...comune, formaDin: c.formaDin, text: vechi }));
      raport.push({ fisier: c.fisier, titlu: c.titlu, rezultat: 'neschimbata' });
      continue;
    }
    fs.writeFileSync(cale, textCarte({ ...comune, formaDin: p.formaDin || c.formaDin, text: p.text }));
    raport.push({ fisier: c.fisier, titlu: c.titlu, rezultat: 'schimbata', formaVeche: c.formaDin, formaNoua: p.formaDin || c.formaDin, ...diferente(vechi, p.text) });
  }
  return raport;
}

module.exports = { citesteCarti, eVeche, textCuprins, scrieCuprinsuri, htmlInText, dinPortal, aduceText, textCarte, corpCarte, diferente, adaugaCarte, verificaCarti, amprenta, NU_SUNT_CARTI };
