'use strict';
// Restul nivelului 2 (aplicația 2.23.0, raportul 120), în logica aplicației, pe un instantaneu mic, inventat: numele
// asistentului de sistem, grupele Sistemului de Creștere (S55, S64), Rolurile pe oameni și omul în organizație (S68).
const test = require('node:test');
const assert = require('node:assert');
const L = require('../pagina/logica.js');

const el = (tip, id, titlu, parinte, rest = {}) => ({ tip, cheie: `${tip}:${id}`, id, titlu, parinte, stare: null, responsabil: null, divizie: null, versiune: 1, cale: null, campuri: {}, ...rest });
function instantaneu() {
  const org = el('organizatie', 'delta', 'Tipografia Delta', null, { responsabil: 'om:luciana', campuri: { fel: 'organizatie' } });
  return {
    contract: '1.21', la: '2026-12-01T10:00:00Z',
    loc: { id: 'delta', nume: 'Tipografia Delta', fel: 'organizatie', nivel: { numar: 2, nume: 'Organizația' } },
    om: { id: 'luciana', nume: 'Luciana Pop', agentPersonal: null },
    elemente: [
      org,
      el('macroproces', 'flux-de-valoare', 'Fluxul de Valoare', org.cheie, { responsabil: 'om:luciana' }),
      el('proces', 'comanda', 'Comanda de tipar', 'macroproces:flux-de-valoare', { stare: 'activ', responsabil: 'rol:tipar', campuri: { grup: null } }),
      el('proces', 'verificare', 'Verificarea sistemului', org.cheie, { stare: 'activ', responsabil: 'rol:tipar', campuri: { grup: 'founderos' } }),
      el('activitate', 'comanda/pregatire', 'Pregătire tipar', 'proces:comanda', { responsabil: 'rol:tipar', campuri: { rol: 'tipar', felDeLucru: 'manual' } }),
      el('strategie', 'calitate', 'Calitate fără reveniri', org.cheie, { stare: 'activa', responsabil: 'om:luciana', campuri: { obiectiv: 'Revenirile sub 2%', masura: 'revenirile din comenzi', tinta: 'sub 2%', orizont: '2027-06-30', revizuire: 'trimestrial', directia: 'Verificăm fiecare comandă.', deCe: null } }),
      el('proiect', 'implementarea', 'Implementarea founderOS', 'strategie:calitate', { stare: 'activ', responsabil: 'om:luciana' }),
      el('proiect', 'site', 'Pagina de prezentare', org.cheie, { stare: 'propus', responsabil: 'om:sergiu' }),
      el('proiect', 'vechi', 'Un proiect încheiat', org.cheie, { stare: 'incheiat', responsabil: 'om:sergiu' }),
      el('livrabil', 'site/texte', 'Textele paginii', 'proiect:site', { stare: 'in_lucru', responsabil: 'om:sergiu' }),
      el('task', 't-20261201-aaaaaaaa', 'Sună furnizorul de hârtie', null, { stare: 'de_facut', responsabil: 'om:sergiu', campuri: {} }),
      el('task', 't-20261201-bbbbbbbb', 'Textul de pe prima pagină', 'livrabil:site/texte', { stare: 'de_facut', responsabil: 'om:sergiu', campuri: {} }),
      el('task', 't-20261201-cccccccc', 'Un task închis', null, { stare: 'incheiata', responsabil: 'om:sergiu', campuri: {} }),
      el('observatie', '2026-12-01-hartia', 'Hârtia vine târziu', null, { stare: 'de_discutat', campuri: { de: 'om:sergiu', seOcupa: ['om:sergiu', 'om:ana'] } }),
      el('rol', 'tipar', 'Tipar', org.cheie, { stare: 'pornit', campuri: { functie: 'Tipar', titulari: ['sergiu', 'ana'], areAgent: false, personaj: null } }),
      el('rol', 'vanzari', 'Vânzări', org.cheie, { stare: 'pornit', campuri: { functie: 'Vânzări', titulari: ['sergiu'], areAgent: false, personaj: null } }),
      el('rol', 'sistem-organizational', 'asistentul de sistem', org.cheie, { stare: 'pornit', campuri: { functie: 'Asistentul de sistem', titulari: ['luciana'], areAgent: true, personaj: null, raspundeLa: [], pachet: 'sistem-organizational@0.2.0' } }),
      el('rol', 'personal-asistent', 'Ada', org.cheie, { stare: 'pornit', campuri: { functie: 'Asistent personal', titulari: ['luciana'], areAgent: true, personaj: 'Ada' } }),
    ],
    actori: [
      { ref: 'om:luciana', tip: 'om', id: 'luciana', nume: 'Luciana Pop', titlu: null, al: null },
      { ref: 'om:sergiu', tip: 'om', id: 'sergiu', nume: 'Sergiu Rusu', titlu: null, al: null },
      { ref: 'om:ana', tip: 'om', id: 'ana', nume: 'Ana Dinu', titlu: null, al: null },
      { ref: 'rol:sistem-organizational', tip: 'rol', id: 'sistem-organizational', nume: 'asistentul de sistem', titlu: 'Asistentul de sistem', al: null },
    ],
    vederi: { roluri: ['rol:tipar', 'rol:vanzari', 'rol:sistem-organizational', 'rol:personal-asistent'] },
  };
}

test('asistentul de sistem se arată cu numele canonic până îi alege organizația un personaj, dintr-un singur loc (indexul), și de două ori la fel', () => {
  const inst = instantaneu();
  const idx = L.indexeaza(inst);
  const y = idx.element('rol:sistem-organizational');
  assert.deepStrictEqual([y.campuri.personaj, y.titlu, L.numeActor(idx, 'rol:sistem-organizational')], ['asistentul de sistem', 'asistentul de sistem', 'asistentul de sistem']);
  assert.strictEqual(L.numeResponsabil(idx, 'rol:sistem-organizational'), 'asistentul de sistem');
  assert.strictEqual(L.mare(y.campuri.personaj), 'Asistentul de sistem');
  assert.strictEqual(L.initiale(y.campuri.personaj), 'S');
  assert.strictEqual(y.campuri.numePropriu, null);
  // celelalte personaje rămân cum sunt; a doua indexare nu mai adaugă nimic
  assert.strictEqual(idx.element('rol:personal-asistent').campuri.personaj, 'Ada');
  assert.strictEqual(L.indexeaza(inst).element('rol:sistem-organizational').campuri.personaj, 'asistentul de sistem');
  // un instantaneu nou, cu numele din fișă, nu pare schimbat față de cel indexat
  assert.strictEqual(L.instantaneuLaFel(inst, instantaneu()), true);
  // „cine face” nu spune „agentul agentul”
  assert.strictEqual(L.cuAgentul('Uhura'), 'asistentul Uhura');
  assert.strictEqual(L.cuAgentul('asistentul de sistem'), 'asistentul de sistem');
});

test('2.51.0 (S294): asistentul de sistem cu personajul ales de organizație se arată cu numele lui, peste tot', () => {
  const inst = instantaneu();
  const r = inst.elemente.find((e) => e.id === 'sistem-organizational');
  Object.assign(r.campuri, { personaj: 'Sherlock Holmes', raspundeLa: ['Sherlock'] });
  inst.actori.find((a) => a.ref === 'rol:sistem-organizational').nume = 'Sherlock Holmes';
  const idx = L.indexeaza(inst);
  const y = idx.element('rol:sistem-organizational');
  assert.deepStrictEqual([y.campuri.personaj, y.campuri.numePropriu, y.titlu, L.numeActor(idx, 'rol:sistem-organizational')], ['Sherlock Holmes', 'Sherlock Holmes', 'Sherlock Holmes', 'Sherlock Holmes']);
  assert.strictEqual(L.numeResponsabil(idx, 'rol:sistem-organizational'), 'Sherlock Holmes (asistentul de sistem)');
  assert.strictEqual(L.initiale(y.campuri.personaj), 'SH');
  assert.strictEqual(L.cuRolul('Uhura', 'Manager de cont'), 'asistentul Uhura (asistentul rolului Manager de cont)');
});

test('modelul pe care rulează singur un asistent (contractul 1.21), pe limba omului; nimic fără câmp', () => {
  const r = { campuri: { modelRulare: { model: 'sonnet', nume: 'Sonnet', din: 'program' } } };
  const m = L.modelulRularii(r);
  assert.deepStrictEqual([m.scurt, m.nume], ['rulează singur pe Sonnet', 'Sonnet']);
  assert.match(m.din, /^al programului: „cel ieftin”/);
  assert.match(L.modelulRularii({ campuri: { modelRulare: { model: 'opus', nume: 'Opus', din: 'fisa' } } }).din, /fișa asistentului/);
  assert.strictEqual(L.modelulRularii({ campuri: {} }), null);
});

test('S55, S64: Sistemul de Creștere pe grupe: strategia cu proiectele ei, „Fără strategie”, „De lămurit” doar cele deschise, „Fără proiect”', () => {
  const idx = L.indexeaza(instantaneu());
  const g = L.grupeleCresterii(idx);
  assert.deepStrictEqual(g.strategii.map((x) => [x.strategie.id, x.proiecte.map((p) => p.id)]), [['calitate', ['implementarea']]]);
  assert.deepStrictEqual(g.faraStrategie.map((p) => p.id), ['site', 'vechi']);
  assert.deepStrictEqual(g.deLamurit.map((p) => p.id), ['site']);
  assert.deepStrictEqual(g.faraProiect.map((t) => t.titlu), ['Sună furnizorul de hârtie']);
  // proiectul primește o strategie: iese din amândouă
  const inst = instantaneu();
  inst.elemente.find((e) => e.id === 'site').parinte = 'strategie:calitate';
  const g2 = L.grupeleCresterii(L.indexeaza(inst));
  assert.deepStrictEqual([g2.deLamurit.length, g2.faraStrategie.map((p) => p.id), g2.strategii[0].proiecte.map((p) => p.id)], [0, ['vechi'], ['implementarea', 'site']]);
});

test('elementele strategiei: cele șase, în ordine, cu cele lipsă null', () => {
  const idx = L.indexeaza(instantaneu());
  const e = L.elementeleStrategiei(idx, idx.element('strategie:calitate'));
  assert.deepStrictEqual(e.map((x) => x.titlu), ['Responsabilul', 'De ce', 'Direcția', 'Obiectivul', 'Revizuirea', 'Starea']);
  assert.deepStrictEqual(e.map((x) => x.text), ['Luciana Pop', null, 'Verificăm fiecare comandă.', `Revenirile sub 2% · revenirile din comenzi: sub 2%, până la ${L.zi('2027-06-30')}`, 'la trei luni', 'activă']);
});

test('S68: Rolurile pe oameni (fără rolurile personale); omul în organizație: de ce răspunde și ce îl așteaptă', () => {
  const idx = L.indexeaza(instantaneu());
  assert.deepStrictEqual(L.rolurileOrganizatiei(idx).map((r) => r.id), ['tipar', 'vanzari', 'sistem-organizational']);
  assert.deepStrictEqual(L.rolurilePeOameni(idx).map((x) => [x.om.id, x.roluri.map((r) => r.id)]), [['luciana', ['sistem-organizational']], ['sergiu', ['tipar', 'vanzari']], ['ana', ['tipar']]]);
  assert.deepStrictEqual(L.proceseleDeCareRaspunde(idx, 'rol:tipar').map((p) => p.id), ['comanda']);
  const l = L.omulInOrganizatie(idx, 'luciana', 'om:luciana');
  assert.deepStrictEqual(l.raspunde.map((x) => x.element.cheie), ['organizatie:delta', 'macroproces:flux-de-valoare', 'strategie:calitate', 'proiect:implementarea']);
  const s = L.omulInOrganizatie(idx, 'sergiu', 'om:luciana');
  // al lui sau al unui rol în care e titular (`prin`); proiectul încheiat și procesul despre founderOS nu se numără
  assert.deepStrictEqual(s.raspunde.map((x) => [x.element.cheie, x.prin ? x.prin.id : null]), [['proces:comanda', 'tipar'], ['proiect:site', null], ['livrabil:site/texte', null]]);
  assert.deepStrictEqual([s.observatii.map((o) => o.id), s.taskuri.map((t) => t.titlu)], [['2026-12-01-hartia'], ['Sună furnizorul de hârtie', 'Textul de pe prima pagină']]);
  assert.deepStrictEqual(L.omulInOrganizatie(idx, 'ana', 'om:luciana').raspunde.map((x) => x.element.cheie), ['proces:comanda']);
});
