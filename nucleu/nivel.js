'use strict';
// Nivelul de implementare al unui loc (§13, „Nivelul, arătat discret”; §22): socotit de program din ce există, nescris
// nicăieri și fără nicio încuietoare. Nivelul arătat e cel mai mare dintre 1–5 a cărui condiție e îndeplinită:
//   1, Asistentul           locul personal (se arată doar pe Pagina omului, cât omul nu are nicio organizație)
//   2, Organizația          locul organizației există
//   3, Agenții specialiști  un rol cu agent, pornit (fără `agent: false` și fără `stare: pregatit`), altul decât
//                           asistentul de sistem (`metoda`, `sistem-organizational`) și decât rolurile personale
//   4, Execuția asistată    un caz al unui proces din afara grupului „founderOS”, în sistemul de lucru de bază, cu un
//                           task încheiat al unei activități asistate
//   5, Execuția autonomă    o activitate autonomă într-un proces activ, din afara grupului „founderOS”, a altui rol
//                           decât asistentul de sistem
// Legătura cu sistemul de lucru al organizației (6) e o ramură, nu o treaptă; e tranșa B și nu se socotește aici.
// Pleacă de la elementele întregi ale locului (și cele închise demult), în forma contractului.

const NUME = { 1: 'Asistentul personal', 2: 'Organizația', 3: 'Asistenții specialiști', 4: 'Execuția asistată', 5: 'Execuția autonomă' };
const METODA = 'metoda';
// Asistentul de sistem: `metoda` până la pachetul lui, apoi `sistem-organizational` (planul nivelului 2, T7). Procesele lui
// periodice (verificarea, pregătirea sesiunii de Jurnal) sunt întreținerea frameworkului, ca somnul, nu execuția
// organizației: nu ridică nivelul la 5 (raportul 118).
const DE_SISTEM = [METODA, 'sistem-organizational'];
const alSistemului = (rol) => DE_SISTEM.includes(String(rol || ''));

function nivelul(elemente, fel) {
  const de = (n) => ({ numar: n, nume: NUME[n] });
  if (fel === 'personal') return de(1);
  const pe = new Map(elemente.map((e) => [e.cheie, e]));
  const procesul = (activitate) => pe.get(`proces:${String(activitate.id).split('/')[0]}`) || null;
  const alOrganizatiei = (p) => !!p && p.campuri.grup !== 'founderos';
  const activitati = elemente.filter((e) => e.tip === 'activitate');
  if (activitati.some((a) => a.campuri.felDeLucru === 'autonom' && !alSistemului(a.campuri.rol) && alOrganizatiei(procesul(a)) && procesul(a).stare === 'activ')) return de(5);
  const asistata = (cheie) => { const a = pe.get(cheie); return !!a && a.campuri.felDeLucru === 'asistat'; };
  const lucratAsistat = elemente.some((t) => {
    if (t.tip !== 'task' || t.stare !== 'incheiata' || !t.campuri.caz || !t.campuri.activitate) return false;
    const caz = pe.get(`caz:${t.campuri.caz}`);
    const p = caz ? pe.get(`proces:${caz.campuri.proces}`) : null;
    return alOrganizatiei(p) && (p.campuri.sistemDeLucru || {}).id === 'baza' && asistata(`activitate:${caz.campuri.proces}/${t.campuri.activitate}`);
  });
  if (lucratAsistat) return de(4);
  const specialist = elemente.some((r) => r.tip === 'rol' && r.campuri.areAgent && r.stare === 'pornit' && !alSistemului(r.id) && !alSistemului(String(r.campuri.pachet || '').split(/[@\s]/)[0]) && !/^personal-/.test(r.id));
  return de(specialist ? 3 : 2);
}

module.exports = { nivelul, NUME };
