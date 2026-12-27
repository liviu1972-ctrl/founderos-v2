'use strict';
// Memoria unei organizații inventate (Tipografia Delta, ca în macheta `lucru/machete/m-memoria-organizatiei.html`),
// făcută prin program: conversații în forma conversiei, nopți de somn ale organizației cu un model fals, verificarea
// săptămânală și „Țin de” în locul personal al Andreei. Folosită de testele paginilor (contractul 1.13), de exemplele
// contractului și de proba pe viu. Nimic real: oamenii, discuțiile și cifrele sunt inventate.
//
//   radacina(dir, { personal })   locul personal al Andreei (dacă nu există deja) și organizația `organizatii/delta`
//   memoria(r, { zile })           nopțile somnului organizației și verificarea; la sfârșit, două vorbe diferite la Sergiu
//   tinDe(r, { zile })            somnul Andreei: trei lucruri noi și patru din zilele trecute care țin de Delta
//
// Oamenii: Luciana Pop (responsabila organizației), Andreea Stan (Vânzări, cu agentul Max), Sergiu Ene (Producție, cu
// agentul Vlad; răspunde de procesul „Producția”).

const fs = require('fs');
const path = require('path');
const somn = require('../nucleu/somn');
const C = require('../nucleu/caiet');
const K = require('../nucleu/cunoastere');
const { conversatia } = require('./memoria-exemplu');

const OAMENI = [['luciana', 'Luciana Pop', 'admin'], ['andreea', 'Andreea Stan', 'standard'], ['sergiu', 'Sergiu Ene', 'standard']];
const NUME = Object.fromEntries(OAMENI.map(([id, n]) => [id, n]));
const MAX = { id: 'vanzari', semnatura: 'Max' };
const VLAD = { id: 'productie', semnatura: 'Vlad' };

const REGULI = [
  '# Regulamentul Tipografiei Delta', '',
  'Obligă pe toți, oameni și asistenți. Îl schimbă doar Luciana, responsabila organizației.', '',
  '## Comenzile', '',
  '- Nicio comandă nu intră în producție fără „bun de tipar” semnat de client.',
  '- Ce promite cineva unui client se scrie în comandă, nu doar în email.', '',
  '## Prețurile și plățile', '',
  '- Reducerile până la 10% le aprobă Andreea; peste 10%, Luciana.',
  '- Furnizorii se plătesc la 15 zile.', '',
  '## Programul', '',
  '- Tura de noapte nu lucrează sâmbăta, din decembrie.', '',
  '## Oamenii și datele', '',
  '- Datele clienților nu pleacă în afara firmei, nici către furnizori.',
  '- Asistenții nu trimit nimic unui client fără ochii unui om.',
  '- La un accident, întâi o suni pe Luciana, apoi scrii.', '',
].join('\n');

const scrie = (dir, rel, t) => { if (fs.existsSync(path.join(dir, rel))) return; fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), t); };

function procesul(org, id, titlu, responsabil, activitati, standard) {
  scrie(org, `operational/procese/${id}/proces.md`, `---\nid: ${id}\ntitlu: "${titlu}"\nstare: activ\nresponsabil: om:${responsabil}\nactivitati: [${activitati.map((a) => a[0]).join(', ')}]\n---\n\n${titlu}.\n`);
  for (const [a, t, rol] of activitati) scrie(org, `operational/procese/${id}/activitati/${a}.md`, `---\nid: ${a}\ntitlu: "${t}"\nrol: ${rol}\nfel_de_lucru: asistat\n---\n`);
  if (standard) scrie(org, `operational/procese/${id}/standard.md`, `# Standardul procesului „${titlu}”\n\n${standard.map((s) => `- ${s}`).join('\n')}\n`);
}

// Rădăcina: `<dir>/personal` (al Andreei, cu Iris) și `<dir>/organizatii/delta`. Un loc personal făcut deja (de
// `instaleaza.js --radacina`) rămâne cum e.
function radacina(dir) {
  const personal = path.join(dir, 'personal');
  const org = path.join(dir, 'organizatii', 'delta');
  scrie(personal, 'loc.yaml', 'id: personal\nnume: Andreea Stan\nfel: personal\nadmin_agenti: andreea\n');
  scrie(personal, 'membri.yaml', 'membri:\n  - id: andreea\n    nume: Andreea Stan\n');
  scrie(personal, 'roluri/personal-asistent/fisa.md', '---\nid: personal-asistent\npersonaj: "Iris"\ngen: feminin\nfunctie: "Asistent personal"\n---\n\n# Iris\n');
  scrie(org, 'loc.yaml', 'id: delta\nnume: Tipografia Delta\nfel: organizatie\nlimba: ro\nadmin_agenti: luciana\nresponsabil: om:luciana\n');
  scrie(org, 'membri.yaml', `membri:\n${OAMENI.map(([id, n, nivel]) => `  - id: ${id}\n    nume: ${n}\n    nivel: ${nivel}\n`).join('')}`);
  scrie(org, 'reguli.md', REGULI);
  scrie(org, 'memorie/stare.md', '# Starea locului\n');
  scrie(org, 'roluri/vanzari/fisa.md', '---\nid: vanzari\npersonaj: "Max"\ngen: masculin\nfunctie: "Vânzări"\ntitular: andreea\n---\n\n# Max\n');
  scrie(org, 'roluri/productie/fisa.md', '---\nid: productie\npersonaj: "Vlad"\ngen: masculin\nfunctie: "Producție"\ntitular: sergiu\n---\n\n# Vlad\n');
  scrie(org, 'roluri/conducere/fisa.md', '---\nid: conducere\nagent: false\nfunctie: "Conducere"\ntitular: luciana\n---\n');
  procesul(org, 'oferta-si-comanda', 'Oferta și comanda', 'andreea', [['oferta', 'Oferta', 'vanzari'], ['confirmarea-comenzii', 'Confirmarea comenzii', 'vanzari']],
    ['Oferta pleacă în aceeași zi în care vine cererea.', 'Mostrele de hârtie se trimit gratuit, cel mult trei pe client.', 'Comanda se confirmă în scris, cu termenul de livrare.']);
  procesul(org, 'productie', 'Producția', 'sergiu', [['pregatirea', 'Pregătirea tiparului', 'productie'], ['tiparul', 'Tiparul', 'productie'], ['legatoria', 'Legătoria', 'productie']],
    ['Nimic nu intră la tipar fără „bun de tipar”.', 'Comenzile urgente, sub 3 zile, se primesc doar cu acordul lui Sergiu.', 'Fișa de lucru a turei o scrie Vlad.', 'Hârtia se verifică la recepție.']);
  procesul(org, 'livrarea', 'Livrarea', 'sergiu', [['ambalarea', 'Ambalarea', 'productie']], null);
  procesul(org, 'facturarea', 'Facturarea și încasarea', 'luciana', [['factura', 'Factura', 'conducere']], ['Facturile le face Luciana, joia.']);
  fs.mkdirSync(path.join(org, 'jurnal-operational'), { recursive: true });
  return { dir, personal, org };
}

// Modelul fals: la extragere, doar candidații din conversațiile lotului (ca un model care citește lotul); la verificare,
// ce i se dă; altfel nimic.
function model(candidati, verificare = { contraziceri: [], formulari: [] }) {
  return async (a) => (a.fel === 'extragere' ? { candidati: candidati(a).filter((c) => !c.conversatia || String(a.text).includes(c.conversatia)) } : a.fel === 'verificare' ? verificare : { generale: [] });
}
// Titlurile discuțiilor, cum le-ar da conversia.
const TITLURI = {
  'planul-reviziilor': 'Planul reviziilor', 'oferta-pentru-brutaria-sud': 'Oferta pentru Brutăria Sud', 'platile-din-noiembrie': 'Plățile din noiembrie',
  'comanda-de-carton': 'Comanda de carton pentru calendare', 'comanda-antalis': 'Comanda Antalis', 'comanda-de-la-editura-nord': 'Comanda de la Editura Nord',
  'planul-turelor-pe-decembrie': 'Planul turelor pe decembrie', 'coletul-pentru-cluj': 'Coletul pentru Cluj', 'planul-saptamanii': 'Planul săptămânii',
};
const titlul = (nume) => TITLURI[nume] || nume.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const cand = (o) => ({ fel: 'fapt', provenienta: 'spus de om', temei: 'omul', ...o });
const numele = (a, inceput) => (new RegExp(`^- (n-[a-z0-9]+)(?: \\([^)]*\\))?: ${inceput}`, 'm').exec(a.text) || [])[1];
const ieri = (z) => new Date(Date.parse(`${z}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);

// Nopțile organizației. `zile`: ziua veche (pagina „masini”, verificată atunci, cu termenul de 135 de zile trecut) și
// cele trei nopți, ultima fiind azi.
async function memoria(r, { zile = ['2026-07-01', '2026-11-22', '2026-11-23', '2026-11-24'], verificare = true } = {}) {
  const { org } = r;
  const [z0, z1, z2, z3] = zile;
  const disc = (nume, om, mesaje, zi, agent = null) => conversatia(org, nume, { zi, om, numeOm: NUME[om], titlu: titlul(nume), mesaje, agent });

  // demult: Sergiu și Vlad, mașinile
  const c0 = disc('planul-reviziilor', 'sergiu', [['om', 'Vlad, notează: Heidelbergul mare scoate cel mult 8.000 de coli pe oră.'], ['om', 'revizia la ghilotină e din șase în șase luni, următoarea în decembrie'], ['model', 'Notat.']], ieri(z0), VLAD);
  await somn.ruleaza(org, { cheama: model(() => [
    cand({ text: 'Heidelbergul mare tipărește cel mult 8.000 de coli pe oră.', provenienta: 'verificat în sursă', temei: 'lucru', sursa: 'fișa tehnică a mașinii', tema: 'masini', conversatia: c0 }),
    cand({ text: 'Ghilotina intră în revizie la fiecare 6 luni; următoarea e în decembrie.', vorbe: '„revizia la ghilotină e din șase în șase luni, următoarea în decembrie”', tema: 'masini', conversatia: c0 }),
    cand({ text: 'Legătoria scoate cel mult 1.200 de broșuri pe zi, într-o tură.', provenienta: 'dedus de model', temei: 'lucru', tema: 'masini', conversatia: c0 }),
  ]), azi: z0 });

  // noaptea 1: Luciana, termenul la broșuri și o hotărâre; Sergiu, hârtia
  const c1 = disc('oferta-pentru-brutaria-sud', 'luciana', [['om', 'Max, la broșuri le spunem 5 zile lucrătoare, nu mai mult.'], ['model', 'Bine, așa le spun.']], ieri(z1), MAX);
  const c1b = disc('platile-din-noiembrie', 'luciana', [['om', 'De acum furnizorii îi plătim la 15 zile, ca să prindem reducerea.'], ['model', 'Notat.']], ieri(z1));
  const c1c = disc('comanda-de-carton', 'sergiu', [['om', 'Vlad, Antalis livrează hârtia în 2 zile lucrătoare.'], ['om', 'cartonul gros îl comanzi cu o săptămână înainte, ei nu-l au pe stoc'], ['model', 'Notat.']], ieri(z1), VLAD);
  await somn.ruleaza(org, { cheama: model(() => [
    cand({ text: 'La broșuri, clienților li se spune 5 zile lucrătoare.', vorbe: '„la broșuri le spunem 5 zile lucrătoare, nu mai mult”', tema: 'termene', despre: 'proces:productie', conversatia: c1 }),
    cand({ fel: 'hotarare', text: 'Furnizorii se plătesc la 15 zile, nu la 30.', titlu: 'Furnizorii se plătesc la 15 zile', vorbe: '„De acum furnizorii îi plătim la 15 zile, ca să prindem reducerea”', conversatia: c1b }),
    cand({ text: 'Antalis livrează hârtia în 2 zile lucrătoare.', vorbe: '„Antalis livrează hârtia în 2 zile lucrătoare”', tema: 'hartia', conversatia: c1c }),
    cand({ text: 'Cartonul de 350 g se comandă cu o săptămână înainte: furnizorul nu-l ține pe stoc.', vorbe: '„cartonul gros îl comanzi cu o săptămână înainte, ei nu-l au pe stoc”', tema: 'hartia', conversatia: c1c }),
  ]), azi: z1 });

  // noaptea 2: ultima comandă Antalis a venit în 4 zile (verificat în sursă: nota lui Sergiu devine de reverificat)
  const c2 = disc('comanda-antalis', 'sergiu', [['om', 'Vlad, vezi confirmarea Antalis de azi.'], ['model', 'Comanda a venit în 4 zile lucrătoare.']], ieri(z2), VLAD);
  await somn.ruleaza(org, { cheama: model((a) => [
    cand({ text: 'Ultima comandă Antalis a venit în 4 zile lucrătoare.', provenienta: 'verificat în sursă', temei: 'lucru', sursa: 'confirmarea comenzii Antalis', inlocuieste: [numele(a, 'Antalis livrează')].filter(Boolean), conversatia: c2 }),
    cand({ text: 'Hârtia reciclată o cer mai ales cafenelele și restaurantele.', provenienta: 'dedus de model', temei: 'lucru', tema: 'hartia', conversatia: c2 }),
  ]), azi: z2 });

  // noaptea 3: Andreea spune altceva decât Luciana despre broșuri (două vorbe; Sergiu răspunde de „Producția”);
  // Luciana hotărăște ceva nou
  const c3 = disc('comanda-de-la-editura-nord', 'andreea', [['om', 'Max, la broșuri promitem 7 zile, ca să avem rezervă la legătorie.'], ['model', 'Bine.']], ieri(z3), MAX);
  const c3b = disc('planul-turelor-pe-decembrie', 'luciana', [['om', 'Din decembrie sâmbăta noaptea nu mai lucrăm, nu se justifică.'], ['model', 'Notat.']], ieri(z3));
  await somn.ruleaza(org, { cheama: model((a) => [
    cand({ text: 'La broșuri, clienților li se spune 7 zile lucrătoare.', vorbe: '„la broșuri promitem 7 zile, ca să avem rezervă la legătorie”', despre: 'proces:productie', inlocuieste: [numele(a, 'La broșuri')].filter(Boolean),
      conversatia: c3, recomandare: 'noua', motiv: 'legătoria scoate cel mult 1.200 de broșuri pe zi', sprijin: numele(a, 'Legătoria scoate') }),
    cand({ fel: 'hotarare', text: 'Tura de noapte nu mai lucrează sâmbăta, din decembrie.', titlu: 'Tura de noapte nu lucrează sâmbăta', vorbe: '„Din decembrie sâmbăta noaptea nu mai lucrăm, nu se justifică”', conversatia: c3b }),
  ]), azi: z3 });

  // verificarea săptămânii: pagina „masini” e veche; nota lui Sergiu despre Antalis e de reverificat
  if (verificare) await require('../nucleu/verificare-memorie').ruleaza(org, { cheama: model(() => []), azi: z3 });
  return r;
}

// Somnul Andreei, în locul ei personal: ce a aflat despre Delta în discuțiile ei cu Iris. `zile`: [zilele trecute, azi].
async function tinDe(r, { zile = ['2026-11-17', '2026-11-24'] } = {}) {
  const { personal } = r;
  const [vechi, azi] = zile;
  const disc = (nume, mesaje, zi) => conversatia(personal, nume, { zi, om: 'andreea', numeOm: NUME.andreea, titlu: titlul(nume), mesaje });
  const p0 = disc('coletul-pentru-cluj', [['om', 'Iris, curierul trece la patru și jumătate.'], ['om', 'lor le trimiți oferta ca PDF, altfel n-o găsesc'], ['om', 'mostrele sunt în dulapul din biroul mic, raftul de sus'], ['model', 'Notat.']], ieri(vechi));
  await somn.ruleaza(personal, { cheama: model(() => [
    cand({ organizatie: 'delta', text: 'Curierul de după-amiază trece la 16:30.', vorbe: '„curierul trece la patru și jumătate”', conversatia: p0 }),
    cand({ organizatie: 'delta', text: 'Editura Nord vrea ofertele în PDF, nu în corpul emailului.', vorbe: '„lor le trimiți oferta ca PDF, altfel n-o găsesc”', conversatia: p0 }),
    cand({ organizatie: 'delta', text: 'Clienții din HoReCa comandă mai ales în martie și în septembrie.', provenienta: 'dedus de model', temei: 'lucru', conversatia: p0 }),
    cand({ organizatie: 'delta', text: 'Mostrele de carton se țin în dulapul din biroul mic.', vorbe: '„mostrele sunt în dulapul din biroul mic, raftul de sus”', conversatia: p0 }),
  ]), azi: vechi });
  const p1 = disc('planul-saptamanii', [['om', 'Iris, Editura Nord plătește mereu la 45 de zile, să nu mă mai mir.'], ['om', 'la Brutăria Sud facturile pe Pipera, nu în centru'], ['model', 'Am reținut.']], ieri(azi));
  await somn.ruleaza(personal, { cheama: model(() => [
    cand({ organizatie: 'delta', text: 'Editura Nord plătește la 45 de zile, nu la 30.', vorbe: '„Editura Nord plătește mereu la 45 de zile, să nu mă mai mir”', conversatia: p1 }),
    cand({ organizatie: 'delta', text: 'Brutăria Sud vrea facturile pe adresa din Pipera, nu pe cea din centru.', vorbe: '„la Brutăria Sud facturile pe Pipera, nu în centru”', conversatia: p1 }),
    cand({ organizatie: 'delta', text: 'Comenzile de calendare încep în a doua săptămână din octombrie.', provenienta: 'dedus de model', temei: 'lucru', conversatia: p1 }),
  ]), azi });
  return r;
}

const pagina = (org, p) => C.citesteParte(org, K.RADACINA, p).note;

module.exports = { OAMENI, NUME, REGULI, radacina, memoria, tinDe, pagina };
