#!/usr/bin/env node
'use strict';
// Adaptorul Claude (§12): din nucleul neutru al unui loc scrie `.claude/` al lui.
// Rolurile din `roluri/<id>/fisa.md` devin agenți; agentul doar trimite la fișă și la caiet,
// așa că o fișă schimbată se vede la sesiunea următoare fără să regenerăm nimic (S2).
// Folosire: node genereaza.js [<loc>]   (implicit: CLAUDE_PROJECT_DIR sau folderul curent)

const fs = require('fs');
const path = require('path');
const { parseaza, frontmatter } = require('../../nucleu/yaml');

const HOOK = path.join(__dirname, 'hook.js').replace(/\\/g, '/');
const comanda = (fel) => ({ hooks: [{ type: 'command', command: `node "${HOOK}" ${fel}` }] });

const SETARI = {
  permissions: {
    deny: [
      'Read(**/.env)',
      'Read(**/.env.*)',
      'Bash(git reset --hard:*)',
      'Bash(git push --force:*)',
      'Bash(git push -f:*)',
      'Bash(git clean:*)',
    ],
  },
  hooks: {
    SessionStart: [comanda('start')],
    SessionEnd: [comanda('end')],
  },
};

function citesteRoluri(loc) {
  const dir = path.join(loc, 'roluri');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'fisa.md')))
    .map((d) => {
      const { date } = frontmatter(fs.readFileSync(path.join(dir, d.name, 'fisa.md'), 'utf8'));
      return { id: date.id || d.name, dir: d.name, nume: date.personaj || date.nume || d.name, voce: date.voce || '', functie: date.functie || '' };
    });
}

function textAgent(rol, numeLoc) {
  const functie = rol.functie ? ` (${rol.functie})` : '';
  return `---
name: ${rol.id}
description: Rolul „${rol.nume}”${functie} al locului ${numeLoc}. Folosește-l când omul îl cheamă pe nume („${rol.nume}”) sau cere ceva din mandatul lui.
---

Ești „${rol.nume}”${functie}, rolul locului ${numeLoc}. Fișierul acesta e generat; adevărul despre tine e în fișă și în caiet.${rol.voce ? `\n\nVocea ta: ${rol.voce}.` : ''}

La începutul fiecărei cereri citește, din rădăcina locului:

1. \`roluri/${rol.dir}/fisa.md\`: mandatul tău, ce faci singur, ce întrebi omul, ce nu faci.
2. \`roluri/${rol.dir}/caiet.md\` și notele din \`roluri/${rol.dir}/caiet/\`, dacă există: ce ai învățat.
3. \`proiecte/<proiect>/standard.md\`, dacă cererea ține de un proiect.
4. Preferințele omului de față, din locul lui personal, dacă le ai la îndemână.

Urmează \`AGENTS.md\` și \`reguli.md\` ale locului. Ce înveți despre meserie scrii în caietul tău, cu data, sursa și proveniența.
`;
}

function genereaza(loc) {
  const date = fs.existsSync(path.join(loc, 'loc.yaml'))
    ? parseaza(fs.readFileSync(path.join(loc, 'loc.yaml'), 'utf8'))
    : {};
  const numeLoc = date.nume || path.basename(loc);
  const dirAgenti = path.join(loc, '.claude', 'agents');
  fs.mkdirSync(dirAgenti, { recursive: true });

  const roluri = citesteRoluri(loc);
  const dorite = new Set(roluri.map((r) => `${r.id}.md`));
  for (const f of fs.readdirSync(dirAgenti)) {
    // agenții generați de noi au antetul nostru; restul nu se ating
    const p = path.join(dirAgenti, f);
    if (!dorite.has(f) && fs.readFileSync(p, 'utf8').includes('Fișierul acesta e generat')) fs.unlinkSync(p);
  }
  for (const r of roluri) scrieDacaDifera(path.join(dirAgenti, `${r.id}.md`), textAgent(r, numeLoc));
  scrieDacaDifera(path.join(loc, '.claude', 'settings.json'), JSON.stringify(SETARI, null, 2) + '\n');
  return roluri;
}

function scrieDacaDifera(p, text) {
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === text) return;
  fs.writeFileSync(p, text);
}

if (require.main === module) {
  const loc = path.resolve(process.argv[2] || process.env.CLAUDE_PROJECT_DIR || process.cwd());
  if (!fs.existsSync(path.join(loc, 'loc.yaml'))) process.exit(0); // nu e un loc founderOS
  genereaza(loc);
}

module.exports = { genereaza, textAgent };
