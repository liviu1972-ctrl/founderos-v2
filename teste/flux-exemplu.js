'use strict';
// SalesONE, organizația de probă a machetei s (vânzarea de cutii personalizate; date inventate): fluxul de valoare cu
// ordinea scrisă, procese scrise cu obiectele lor, o cutie goală (Livrarea), un proces care merge în paralel
// (Facturarea), unul în afara listei (Mostrele) și sprijinul (Oameni, Financiar, Administrativ–Legal). Îl folosesc
// testele fluxului (`flux.test.js`) și proba pe fictiv a raportului 162. `stare`: 'plin' (fluxul scris) sau 'inceput'
// (cutiile din cele trei întrebări și un singur proces scris); `faraLista`: macroprocesul fără `procese:`.
const fs = require('fs');
const path = require('path');

const scrie = (dir, fisiere) => {
  for (const [rel, text] of Object.entries(fisiere)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
};

const OAMENI = [['andreea', 'Andreea Pop'], ['cristina', 'Cristina Dinu'], ['luciana', 'Luciana Stan'], ['ioana', 'Ioana Rusu'], ['oana', 'Oana Mihai'], ['sorin', 'Sorin Vlad']];
const ROLURI = {
  'director-vanzari': ['Director de vânzări', 'ioana', 'Sisko'], 'manager-cont': ['Manager de cont', '[andreea, cristina]', 'Uhura'],
  'operator-personalizari': ['Operator personalizări', 'luciana', null], 'specialist-packaging': ['Specialist packaging', 'sorin', 'Scotty'],
  'operator-comenzi': ['Operator comenzi', 'oana', null], 'operator-logistica': ['Operator logistică', null, null], fondator: ['Fondator', 'sorin', null],
};
const OBIECTE = {
  lead: ['Lead', [['calificat', 'calificat']]], oferta: ['Ofertă', [['acceptata', 'acceptată']]], comanda: ['Comandă', [['ferma', 'fermă']]],
  cutie: ['Cutie', [['personalizata', 'personalizată']]], colet: ['Colet', [['livrat', 'livrat']]], factura: ['Factură', [['incasata', 'încasată']]], parere: ['Părerea clientului', [['scrisa', 'scrisă']]],
};
const ob = (o, s) => `{ obiect: ${o}, stare: ${s} }`;

// [id, titlu, macroproces, [[id, titlu, rol]], { intra, preda, stare, rezultat, responsabil }]
const PROCESE = [
  ['atragere', 'Atragerea clienților', 'flux-de-valoare', [['studiu', 'Publicare studiu de caz', 'manager-cont'], ['raspuns', 'Răspuns la solicitare', 'manager-cont'], ['calificare', 'Calificare lead', 'manager-cont'], ['repartizare', 'Repartizare lead', 'director-vanzari']], { preda: ob('lead', 'calificat'), rezultat: 'un lead calificat, dat unui manager de cont' }],
  ['ofertare', 'Ofertarea', 'flux-de-valoare', [['intelegere', 'Înțelegere proiect', 'manager-cont'], ['simulare', 'Simulare grafică', 'operator-personalizari'], ['cotatie', 'Calcul cotație', 'manager-cont'], ['trimitere', 'Trimitere ofertă', 'manager-cont']], { intra: ob('lead', 'calificat'), preda: ob('oferta', 'acceptata'), rezultat: 'oferta acceptată de client' }],
  ['comanda', 'Comanda', 'flux-de-valoare', [['introducere', 'Introducere comandă', 'operator-comenzi'], ['verificare', 'Verificare comandă', 'manager-cont'], ['ferma', 'Confirmare comandă fermă', 'manager-cont']], { intra: ob('oferta', 'acceptata'), preda: ob('comanda', 'ferma'), rezultat: 'comanda fermă, confirmată de client' }],
  ['personalizare', 'Personalizarea și producția', 'flux-de-valoare', [['bt', 'Pregătire bun de tipar', 'operator-personalizari'], ['mockup', 'Verificare mock-up', 'specialist-packaging'], ['productie', 'Urmărire producție', 'operator-personalizari']], { intra: ob('comanda', 'ferma'), preda: ob('cutie', 'personalizata'), rezultat: 'cutiile personalizate, ambalate' }],
  ['livrare', 'Livrarea', 'flux-de-valoare', [], { responsabil: 'rol:operator-logistica' }],
  ['facturare', 'Facturarea', 'flux-de-valoare', [['proforma', 'Trimitere proformă', 'operator-comenzi'], ['avans', 'Factură de avans', 'operator-comenzi'], ['incasare', 'Urmărire încasare', 'director-vanzari'], ['finala', 'Factură finală', 'operator-comenzi']], { stare: 'proba', intra: ob('comanda', 'ferma'), preda: ob('factura', 'incasata'), rezultat: 'factura finală, încasată' }],
  ['feedback', 'Feedbackul', 'flux-de-valoare', [['cerere', 'Cerere feedback', 'manager-cont'], ['discutie', 'Discuție cu clientul', 'manager-cont']], { intra: ob('colet', 'livrat'), preda: ob('parere', 'scrisa'), rezultat: 'părerea clientului, scrisă' }],
  ['mostre', 'Mostrele', 'flux-de-valoare', [['trimitere', 'Trimitere mostre', 'manager-cont']], { rezultat: 'mostrele, la client' }],
  ['recrutare', 'Recrutarea', 'oameni', [['anunt', 'Publicare anunț', 'fondator'], ['interviu', 'Interviu', 'fondator']], { rezultat: 'omul nou, angajat' }],
  ['integrare', 'Integrarea omului nou', 'oameni', [], { responsabil: 'rol:fondator' }],
  ['inchidere', 'Închiderea lunii', 'financiar', [['documente', 'Trimitere documente la contabil', 'operator-comenzi'], ['balanta', 'Verificare balanță', 'director-vanzari']], { intra: ob('factura', 'incasata'), rezultat: 'luna închisă la contabil' }],
  ['plati', 'Plata furnizorilor', 'financiar', [['plata', 'Plata facturilor', 'director-vanzari']], { stare: 'proba', rezultat: 'facturile furnizorilor, plătite' }],
  ['contracte', 'Contractele și documentele', 'administrativ-legal', [['contract', 'Redactare contract', 'fondator']], { rezultat: 'contractul, semnat și pus la dosar' }],
];
const LISTA = ['atragere', 'ofertare', 'comanda', 'personalizare', 'livrare', 'facturare', 'feedback'];
// la început (§20): cutiile din cele trei întrebări și un singur proces scris, cel de care avea nevoie organizația
const LA_INCEPUT = ['atragere', 'ofertare', 'comanda', 'personalizare', 'livrare'];

function salesone(loc, { stare = 'plin', faraLista = false } = {}) {
  const f = {
    'loc.yaml': `id: salesone\nnume: "SalesONE"\nfel: organizatie\nproba: true\nadmin_agenti: sorin\nresponsabil: om:sorin\n`,
    'membri.yaml': `membri:\n${OAMENI.map(([id, nume]) => `  - id: ${id}\n    nume: ${nume}\n    nivel: ${id === 'sorin' ? 'admin' : 'standard'}\n`).join('')}`,
    'operational/macroprocese/flux-de-valoare.md': `---\nid: flux-de-valoare\ntitlu: "Fluxul de Valoare"\ncod: MP01\nresponsabil: om:ioana\n${faraLista ? '' : `procese: [${(stare === 'plin' ? LISTA : LA_INCEPUT).join(', ')}]\n`}---\n\nCum ajunge o cutie personalizată de la primul contact la client.\n`,
    'operational/macroprocese/oameni.md': '---\nid: oameni\ntitlu: "Oameni"\ncod: MP02\nresponsabil: om:sorin\n---\n\nCum vin, cum învață și cum rămân oamenii.\n',
    'operational/macroprocese/financiar.md': '---\nid: financiar\ntitlu: "Financiar"\ncod: MP03\nresponsabil: om:ioana\n---\n\nBanii: încasări, plăți, închiderea lunii.\n',
    'operational/macroprocese/administrativ-legal.md': '---\nid: administrativ-legal\ntitlu: "Administrativ–Legal"\ncod: MP04\nresponsabil: om:sorin\n---\n\nContractele, documentele, obligațiile legale.\n',
  };
  for (const [id, [functie, titular, personaj]] of Object.entries(ROLURI)) {
    f[`roluri/${id}/fisa.md`] = `---\nid: ${id}\nfunctie: "${functie}"\n${titular ? `titular: ${titular}\n` : ''}${personaj ? `personaj: "${personaj}"\n` : 'agent: false\n'}---\n\n# ${functie}\n`;
  }
  for (const [id, [titlu, stari]] of Object.entries(OBIECTE)) {
    f[`operational/obiecte/${id}.md`] = `---\nid: ${id}\ntitlu: "${titlu}"\nstari:\n${stari.map(([s, t]) => `  - { id: ${s}, titlu: "${t}" }\n`).join('')}---\n`;
  }
  const scrise = stare === 'plin' ? null : ['ofertare'];
  for (const [id, titlu, mp, act, x] of PROCESE) {
    if (stare !== 'plin' && mp === 'flux-de-valoare' && !LA_INCEPUT.includes(id)) continue;
    if (stare !== 'plin' && mp !== 'flux-de-valoare' && id !== 'contracte') continue;
    const goala = !act.length || (scrise && mp === 'flux-de-valoare' && !scrise.includes(id));
    const a = goala ? [] : act;
    f[`operational/procese/${id}/proces.md`] = `---\nid: ${id}\ntitlu: "${titlu}"\nmacroproces: ${mp}\nstare: ${x.stare || 'activ'}\n${x.responsabil ? `responsabil: ${x.responsabil}\n` : ''}${!goala && x.rezultat ? `rezultat: "${x.rezultat}"\n` : ''}declansator: { fel: om }\nactivitati: [${a.map((y) => y[0]).join(', ')}]\n---\n`;
    a.forEach(([aid, at, rol], i) => {
      const intra = i === 0 && x.intra ? `intrare: ${x.intra}\n` : '';
      const preda = i === a.length - 1 && x.preda ? `rezultat: ${x.preda}\n` : '';
      f[`operational/procese/${id}/activitati/${aid}.md`] = `---\nid: ${aid}\ntitlu: "${at}"\nrol: ${rol}\nfel_de_lucru: asistat\n${intra}${preda}criteriu_predare: "e gata"\n---\n\n## Pași\n\n- ${at}\n`;
    });
  }
  scrie(loc, f);
  return loc;
}

module.exports = { salesone, LISTA, LA_INCEPUT, OAMENI, ROLURI };
