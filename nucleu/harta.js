'use strict';
// Harta locului, la zi (§7): lista rolurilor, făcută din fișe (`roluri/harta.md`), și regulile de lucru
// ale programului din `AGENTS.md`. Sunt fișiere neutre, fără căi de calculator, pentru orice model;
// adaptorul doar le cere la pornirea sesiunii.

const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./yaml');

const SABLON = path.join(__dirname, '..', 'sabloane', 'loc', 'AGENTS.md');
const SECTIUNE = '## Cum se lucrează aici';

function citesteRoluri(loc) {
  const dir = path.join(loc, 'roluri');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'fisa.md')))
    .map((d) => d.name).sort()
    .map((nume) => {
      const { date } = frontmatter(fs.readFileSync(path.join(dir, nume, 'fisa.md'), 'utf8'));
      return { id: date.id || nume, dir: nume, nume: date.personaj || date.nume || nume, voce: date.voce || '', functie: date.functie || '', semneaza: date.semneaza || '', seOcupaDe: String(date.se_ocupa_de || '').trim(), pregatit: date.stare === 'pregatit', onboarding: date.onboarding === 'de-facut', schimbari: date.schimbari === 'de-citit' };
    });
}

const peUnRand = (s) => String(s).replace(/\s+/g, ' ').trim();

function textHarta(roluri, { nume, fel }) {
  const titlu = fel === 'personal' ? `Rolurile lui ${nume}` : `Rolurile locului „${nume}”`;
  const rand = (r) => {
    const functie = r.functie ? `, ${r.functie}` : '';
    const treburi = r.seOcupaDe ? `: ${peUnRand(r.seOcupaDe)}` : '';
    // un rol venit din pachet nu știe încă locul: prima lui treabă e onboardingul (§7)
    const inceput = r.onboarding ? ` Onboardingul nu e făcut: la prima treabă începe cu \`roluri/${r.dir}/proceduri/onboarding.md\`.` : '';
    // cărțile rolului au venit schimbate de la sursa pachetului: întâi citește ce e nou și vede ce înseamnă aici (§7)
    const nou = r.schimbari && !r.onboarding ? ` Cărțile lui s-au schimbat: la prima treabă începe cu \`roluri/${r.dir}/biblioteca/schimbari.md\`, după \`roluri/${r.dir}/proceduri/biblioteca.md\`.` : '';
    return `- **${r.nume}**${functie} (\`roluri/${r.dir}/\`)${treburi}${inceput}${nou}`;
  };
  // În locul personal, rolurile personale merg cu omul în orice loc; celelalte lucrează doar aici și se spun separat,
  // ca o sesiune dintr-o firmă, care citește și harta aceasta, să nu le ia drept ale ei.
  const eAlLocului = (r) => fel === 'personal' && !r.id.startsWith('personal-');
  const pornite = roluri.filter((r) => !r.pregatit);
  const randuri = pornite.filter((r) => !eAlLocului(r)).map(rand);
  const aleLocului = pornite.filter(eAlLocului).map(rand);
  if (aleLocului.length) randuri.push('', 'Rolurile de mai jos lucrează doar în locul personal, nu și în firme:', '', ...aleLocului);
  // Rolurile pregătite au fișa făcută, dar nu lucrează: un singur rând, ca sesiunea să nu le aleagă și omul să știe că le are.
  const pregatite = roluri.filter((r) => r.pregatit).map((r) => `**${r.nume}**${r.functie ? ` (${r.functie})` : ''}`);
  if (pregatite.length) {
    if (randuri.length) randuri.push('');
    randuri.push(`Pregătite, nepornite (nu primesc treburi și nu se cheamă; când omul cere pornirea unuia, se scoate \`stare: pregatit\` din fișa lui): ${pregatite.join(', ')}.`);
  }
  return `# ${titlu}

Lista e făcută din fișe la pornirea fiecărei sesiuni; nu se editează aici. De ce se ocupă un rol se schimbă în fișa lui, la \`se_ocupa_de\`.

${randuri.length ? randuri.join('\n') : 'Locul nu are încă roluri.'}
`;
}

function scrieDacaDifera(p, text) {
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === text) return;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}

function scrieHarta(loc, roluri, date) {
  scrieDacaDifera(path.join(loc, 'roluri', 'harta.md'), textHarta(roluri, date));
}

// Unde începe și unde se termină secțiunea regulilor de lucru într-un `AGENTS.md`.
function sectiune(text) {
  const inceput = text.indexOf(SECTIUNE);
  if (inceput < 0) return null;
  const urmatoarea = text.slice(inceput + SECTIUNE.length).search(/^## /m);
  return { inceput, sfarsit: urmatoarea < 0 ? text.length : inceput + SECTIUNE.length + urmatoarea };
}

// Regulile de lucru sunt ale programului: secțiunea „Cum se lucrează aici” din `AGENTS.md` al locului
// se aduce la zi din șablon. Restul fișierului e al locului și nu se atinge.
function aduceReguli(loc) {
  const p = path.join(loc, 'AGENTS.md');
  if (!fs.existsSync(p)) return;
  const sablon = fs.readFileSync(SABLON, 'utf8');
  const s = sectiune(sablon);
  const reguli = sablon.slice(s.inceput, s.sfarsit).trimEnd();
  const text = fs.readFileSync(p, 'utf8');
  const l = sectiune(text);
  const nou = l
    ? `${text.slice(0, l.inceput)}${reguli}\n${l.sfarsit < text.length ? `\n${text.slice(l.sfarsit)}` : ''}`
    : `${text.trimEnd()}\n\n${reguli}\n`;
  scrieDacaDifera(p, nou);
}

module.exports = { citesteRoluri, textHarta, scrieHarta, aduceReguli, peUnRand };
