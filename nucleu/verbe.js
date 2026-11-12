'use strict';
// Clasificarea unei unelte după verbul din numele ei, luată din v1 (`hooks/lib/frane-externe.js`, `clasificaMcp`, cu
// regula `citireStricta` de la MiniCRM). În v2 nu oprește nimic la rulare: o folosește verificarea unui pachet de
// conector, ca o unealtă care după nume șterge, trimite sau plătește să nu stea la o acțiune de citire (§7).

const CLASE = [
  ['financiar', /(^|_)(pay|payment|payments|transfer|trade|buy|sell|purchase|checkout|charge|refund|withdraw|deposit|invoice_pay)(_|$)/i],
  ['citire', /^(get|list|search|read|fetch|query|find|describe|view|count|check|suggest|who)(_|$)|(^|_)preview$/i],
  ['draft', /(^|_)drafts?(_|$)/i],
  ['stergere', /(^|_)(delete|trash|remove|purge|destroy|erase|empty)(_|$)/i],
  ['trimitere', /(^|_)(send|schedule|reply|forward|post|publish|share|invite|respond|notify|message|comment|tweet)(_|$)|^(create|update)_event$/i],
];
const CITIRE_PURA = CLASE.find((x) => x[0] === 'citire')[1];
// Verbii care schimbă ceva într-un sistem extern.
const ALTEREAZA = /(^|_)(create|add|update|edit|assign|move|rename|modify|upsert|set|complete|reopen|close|tag|untag|merge|delete|remove|trash|purge|destroy|erase|empty|send|reply|forward|post|publish|share|invite|archive|import)(_|$)/i;
const EXECUTIE = /(^|_)(pay|buy|sell|purchase|checkout|withdraw|transfer|trade|charge|refund|deposit|invoice_pay)(_|$)/i;
const LEGAT = /(^|_)(and|then|or)_(pay|payment|payments|transfer|transfers|trade|trades|buy|sell|purchase|checkout|charge|refund|withdraw|deposit|invoice_pay)(_|$)/i;
const FIN = /(^|_)(pay|payment|payments|transfer|transfers|trade|trades|order|orders|purchase|purchases|charge|charges|refund|refunds|withdrawal|withdrawals|deposit|deposits|invoice|invoices)(_|$)/i;
const CREARE = /(^|_)(create|make|add|new|submit|execute|process|initiate|issue|post|send|approve|confirm|complete|capture|authorize|place|run|do|start|perform)(_|$)/i;

// `nume`: numele scurt al uneltei sau cel întreg (`mcp__server__unealta`). Clasele: citire, draft, stergere,
// trimitere, financiar, export, modificare. Mereu strict: un nume care începe ca o citire, dar are mai departe un verb
// care schimbă ceva (`get_and_delete_contact`, `list_then_update_todos`), nu e citire.
function clasifica(nume) {
  const m = /^mcp__(.+?)__(.+)$/.exec(String(nume));
  const n = m ? m[2] : String(nume);
  if (CITIRE_PURA.test(n) && ALTEREAZA.test(n.replace(/^[a-z]+(?=_)/i, ''))) {
    return /(^|_)(delete|remove|trash|purge|destroy|erase|empty)(_|$)/i.test(n) ? 'stergere' : 'modificare';
  }
  if (CITIRE_PURA.test(n) && !EXECUTIE.test(n) && !LEGAT.test(n) && !(FIN.test(n) && CREARE.test(n))) return 'citire';
  if (/^(download|export)(_|$)/i.test(n)) return 'export';
  for (const [clasa, re] of CLASE) {
    if (clasa === 'draft' && /^(delete|send)_/i.test(n)) continue; // delete_draft e ștergere, send_draft e trimitere
    // etichetele, marcajele și scoaterea din coș pe un mesaj nu trimit nimic: sunt modificări
    if (clasa === 'trimitere' && /^(un)?(label|mark)_|^untrash_|^apply_|^update_message/i.test(n)) continue;
    if (re.test(n)) return clasa;
  }
  return 'modificare';
}

module.exports = { clasifica };
