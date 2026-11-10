'use strict';
// Harta acțiunilor: numele scurte din `drepturi.yaml` al omului (și, ca îndrumare, din fișele rolurilor)
// → uneltele conectorilor. O singură hartă pentru tot programul; un nume care nu e aici rămâne text pentru model.
// Harta ține doar numele uneltelor, nu ale serverelor: serverele au alt nume în aplicație și în `claude -p`.

const HARTA = {
  'citeste-email': { gmail: ['search_threads', 'get_thread', 'get_message', 'list_labels', 'list_drafts', 'get_draft'] },
  'organizeaza-email': { gmail: ['create_label', 'update_label', 'label_message', 'label_thread', 'unlabel_message', 'unlabel_thread', 'update_message_labels',
    'trash_message', 'trash_thread', 'untrash_message', 'untrash_thread', 'mark_message_spam', 'mark_thread_spam', 'unmark_message_spam', 'unmark_thread_spam'] },
  'scrie-ciorne': { gmail: ['create_draft', 'update_draft'] },
  'trimite-email': { gmail: ['send_message', 'reply', 'forward'] },
  'citeste-calendar': { calendar: ['list_calendars', 'list_events', 'get_event', 'search_events', 'suggest_time'] },
  'scrie-calendar': { calendar: ['create_event', 'update_event', 'respond_to_event'] },
  'citeste-drive': { drive: ['search_files', 'read_file_content', 'download_file_content', 'get_file_metadata', 'get_file_permissions', 'list_recent_files', 'list_shared_drives', 'get_shared_drive_metadata'] },
  'scrie-drive': { drive: ['create_file', 'update_file', 'copy_file'] },
  partajeaza: { drive: ['share_file'] },
  sterge: { drive: ['trash_file'], calendar: ['delete_event'] },
  'sterge-definitiv': { gmail: ['delete_draft', 'delete_label'] },
  'trimite-whatsapp': { whatsapp: ['executa'] },
};

// Uneltele unei acțiuni, cu numele generic de server (`mcp__*__send_message`): platforma îl primește la „întreabă” și „refuză”,
// oricum s-ar numi conectorul. Pentru „permite” nu se scrie nicio regulă (§7).
const generice = (lista) => [...new Set((lista || []).flatMap((x) => Object.values(HARTA[x] || {}).flat().map((u) => `mcp__*__${u}`)))].sort();

module.exports = { HARTA, generice };
