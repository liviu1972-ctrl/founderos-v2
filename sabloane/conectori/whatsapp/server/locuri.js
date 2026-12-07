// WhatsApp personal: unde stau datele omului pe calculatorul lui. Totul e în profilul lui, în afara programului, a
// locurilor și a Git (hotărârea lui Liviu, pachetul 18): `%USERPROFILE%\.founderos\v2\whatsapp\`.
//  - `_lib/`: biblioteca, instalată de `conector.js instaleaza whatsapp` (`npm ci --ignore-scripts`); folderul îl dă
//    lansatorul programului în `FOUNDEROS_DEPENDENTE`;
//  - `<cont>/`: sesiunea autentificată (profilul browserului), legătura cu componenta (`conexiune.json`: numele canalului
//    și cheia), operațiile pregătite, descărcările temporare, jurnalul fără texte de mesaje și arhiva (`arhiva/`, SQLite).
// Din v1 (`tools/lib/whatsapp-locuri.js`): căile, scrierea atomică, canalul și paza căilor pentru atașamente. Nu se
// preiau: „cine sunt”, arhiva din folderul comun și mutarea din AppData. `FOUNDEROS_WHATSAPP_DIR` mută totul (probele).
// Fără dependențe npm.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ID_OM = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const ID_PREGATITA = /^wa-[a-z0-9]{6,12}$/;
// Contul de pe acest calculator: un profil Windows, un om, un WhatsApp asociat.
const CONT = 'cont';
// Modul „la cerere” (pachetul 18): serverul pornește componenta, care se oprește singură după atâtea minute fără cereri.
const IMPLICIT = { mod: 'la-cerere', inactivitate_minute: 15, limita_sincronizare: 200 };

const radacinaImplicita = (env = process.env, home = os.homedir()) => path.join(home, '.founderos', 'v2', 'whatsapp');
const radacina = (env = process.env) => (env.FOUNDEROS_WHATSAPP_DIR ? path.resolve(env.FOUNDEROS_WHATSAPP_DIR) : radacinaImplicita(env));

function verificaOm(om) {
  if (!ID_OM.test(String(om || ''))) throw new Error(`id de cont nevalid: „${om}”`);
  return String(om);
}

function aleOmului(om = CONT, env = process.env) {
  const dir = path.join(radacina(env), verificaOm(om));
  return {
    dir,
    config: path.join(dir, 'config.json'),
    conexiune: path.join(dir, 'conexiune.json'),
    sesiune: path.join(dir, 'sesiune'),
    pregatite: path.join(dir, 'pregatite'),
    descarcari: path.join(dir, 'descarcari'),
    arhiva: path.join(dir, 'arhiva'),
    jurnal: path.join(dir, 'componenta.log'),
    asociere: path.join(dir, 'asociere.json'),
  };
}

// ---------- Asocierea în curs (1.2.7) ----------
// `whatsapp.js asociaza` (din terminal sau din butonul „Asociază” al Legăturilor) ține în `asociere.json` procesul,
// începutul și rezultatul: „in_curs” cât fereastra cu codul e deschisă și se verifică sesiunea, apoi „asociat”,
// „neprinsa” (fereastra închisă înainte de scanare) sau „eroare”. Legăturile îl citesc; o a doua asociere nu pornește
// cât merge prima, iar serverul MCP nu pornește componenta pe același profil Chrome. Fereastra stă cel mult 10 minute
// și verificarea sesiunii cel mult 5: un „in_curs” mai vechi de 20 de minute e al unui proces căzut (sau un pid refolosit).
const ASOCIERE_MAX_MS = 20 * 60 * 1000;
function pidViu(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}
// → { pid, inceput } cât merge o asociere, altfel null
function asociereInCurs(om = CONT, env = process.env, acum = Date.now()) {
  const a = citesteJson(aleOmului(om, env).asociere, null);
  if (!a || a.stare !== 'in_curs' || !(acum - Date.parse(a.inceput) < ASOCIERE_MAX_MS) || !pidViu(a.pid)) return null;
  return a;
}
// Ora locală, „19:20”, pentru mesajele către om.
const ora = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

const dirLib = (env = process.env) => (env.FOUNDEROS_DEPENDENTE ? path.resolve(env.FOUNDEROS_DEPENDENTE) : path.join(radacina(env), '_lib'));

function citesteJson(cale, implicit = null) {
  try { return JSON.parse(fs.readFileSync(cale, 'utf8')); } catch { return implicit; }
}

// Scriere atomică (fișier temporar, apoi redenumire), ca o citire simultană să nu vadă jumătăți.
function scrieJson(cale, obiect) {
  fs.mkdirSync(path.dirname(cale), { recursive: true });
  const tmp = `${cale}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obiect, null, 2));
  fs.renameSync(tmp, cale);
}

// Configurația: valorile implicite, peste care un `config.json` scris de om (rar: altă limită de inactivitate).
// Arhiva stă mereu în folderul contului.
const config = (om = CONT, env = process.env) => ({ ...IMPLICIT, ...(citesteJson(aleOmului(om, env).config, {}) || {}), arhiva: aleOmului(om, env).arhiva });

// Numele canalului local al componentei: o țeavă Windows cu nume aleator, altfel un socket în folderul contului.
function numeCanal(om, aleator, env = process.env) {
  if (process.platform === 'win32') return `\\\\.\\pipe\\founderos-v2-whatsapp-${verificaOm(om)}-${aleator}`;
  return path.join(aleOmului(om, env).dir, `canal-${aleator}.sock`);
}

// ---------- Paza căilor (atașamentele trimise) ----------

// O cale comparabilă: pe Windows, fără prefixele care duc tot la discul local (`\\?\C:\`, `\\localhost\C$\`), cu litere mici.
const norm = (p) => {
  let t = String(p);
  if (process.platform === 'win32') {
    t = t.replace(/^[\\/]{2}[?.][\\/](unc[\\/])?/i, (m, unc) => (unc ? '\\\\' : ''))
      .replace(/^[\\/]{2}(localhost|127\.0\.0\.1|\[?::1\]?|\.)[\\/]([a-z])\$(?=[\\/]|$)/i, '$2:');
  }
  const r = path.resolve(t).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? r.toLowerCase() : r;
};
const sub = (copil, parinte) => copil === parinte || copil.startsWith(parinte + path.sep);

// O cale e în spațiul privat WhatsApp (al v2 sau al v1, oriunde ar fi) sau e o arhivă WhatsApp? Așa ceva nu se atașează.
function inZonaPrivata(abs, env = process.env) {
  const p = norm(abs);
  if (/(^|[\\/])\.?founderos([\\/]v2)?[\\/]whatsapp([\\/]|$)/i.test(p)) return true;
  if ([...new Set([radacinaImplicita(env), radacina(env)].map(norm))].some((r) => sub(p, r))) return true;
  return /(^|[-_.])whatsapp\.db(-wal|-shm)?$/i.test(path.basename(p));
}

// O cale locală, pe un disc: `C:\…` pe Windows (nu `\\gazda\…`, `\\?\…`), `/…` în rest.
function caleLocala(p) {
  const s = String(p || '');
  if (process.platform === 'win32') return /^[A-Za-z]:[\\/]/.test(s) && !s.includes('\0');
  return s.startsWith('/') && !s.startsWith('//') && !s.includes('\0');
}

// Starea pe înțeles (pachetul 21), din `stare.json` al contului și, dacă e pornită, din starea clientului: o etichetă și
// o frază pe care rolul i-o poate spune omului, cu ce are de făcut. Doar numere.
// Etichetele: neasociat, se_conecteaza, sincronizare_esuata, asociat, in_sincronizare, intrerupta, cu_erori, la_zi.
// Cu componenta pornită (`pornita`: { sincronizat, eroare, panaLa }), „la zi” vine doar după ce clientul e „conectat” și
// s-a încheiat prima sincronizare de după pornire; până atunci, „se_conecteaza” (seara din 23 nov.: „la zi” cu starea
// „porneste” și arhiva veche de o zi), iar citirile o așteaptă. O sincronizare de mai târziu nu le ține: ele merg pe ce
// e deja în arhivă. Fără `pornita` (componenta oprită), starea se citește doar de pe disc.
function situatie(disc = {}, stareClient = null, pornita = null) {
  const s = disc.sincronizare || null;
  if (stareClient === 'neasociat' || stareClient === 'asteapta_qr' || !disc.asociat) {
    return { eticheta: 'neasociat', text: 'WhatsApp nu e asociat pe acest calculator: omul apasă „Asociază” în Legăturile aplicației founderOS (sau rulează `whatsapp.js asociaza`) și scanează cu telefonul codul din fereastra deschisă pe calculator (Dispozitive asociate).' };
  }
  const panaLa = pornita && pornita.panaLa ? `; arhiva e la zi doar până la ${pornita.panaLa}` : '';
  if (pornita && stareClient !== 'conectat') return { eticheta: 'se_conecteaza', text: `Se conectează (starea: ${stareClient})${panaLa}. Citirile așteaptă conexiunea și sincronizarea.` };
  const prima = pornita && !pornita.sincronizat;
  if (prima && pornita.eroare && !(s && s.stare === 'in_curs')) return { eticheta: 'sincronizare_esuata', text: `Prima sincronizare de după pornire a eșuat (${pornita.eroare})${panaLa}. Se reia la reconectare sau cu \`whatsapp.js sincronizeaza\`; până atunci citirile spun eroarea.` };
  if (!s) return { eticheta: 'asociat', text: 'Asociat; prima sincronizare pornește la prima cerere.' };
  const cate = `${s.la_zi} din ${s.total} conversații`;
  if (s.stare === 'in_curs') {
    const citirile = prima ? 'E prima de după pornire: citirile o așteaptă' : 'Citirile merg pe ce e deja în arhivă';
    return { eticheta: 'in_sincronizare', text: `Sincronizare în curs: ${cate}${s.erori ? `, ${s.erori} cu eroare` : ''}. ${citirile}; telefonul să rămână pornit și conectat.` };
  }
  if (prima) return { eticheta: 'se_conecteaza', text: `Conectat; sincronizarea de după pornire n-a început încă${panaLa}. Citirile o așteaptă.` };
  if (s.stare === 'intrerupta') return { eticheta: 'intrerupta', text: `Sincronizarea s-a oprit la ${cate}; se reia singură, de unde a rămas, la pornirea următoare.` };
  if (s.stare === 'cu_erori') return { eticheta: 'cu_erori', text: `Sincronizat ${cate}; ${s.erori} conversații cu eroare, reîncercate la sincronizarea următoare.` };
  return { eticheta: 'la_zi', text: `La zi: toate cele ${s.total} conversații.` };
}

module.exports = { situatie, asociereInCurs, pidViu, ora, ASOCIERE_MAX_MS, ID_OM, ID_PREGATITA, CONT, IMPLICIT, radacina, radacinaImplicita, aleOmului, dirLib, citesteJson, scrieJson, config, numeCanal, verificaOm, inZonaPrivata, caleLocala };
