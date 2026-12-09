'use strict';
// Ce spune platforma Claude despre locul în care rulează programul (ceasul în cloud, §8a punctul 2). Nucleul nu
// citește variabilele Claude: întreabă aici. O sesiune din cloud (programările aplicației, Claude Code pe web) are
// `CLAUDE_CODE_REMOTE` pus; pe calculator lipsește. Fără dependențe, ca nucleul să-l poată cere oricând.

const DA = (v) => v != null && v !== '' && !/^(0|false|nu|no)$/i.test(String(v).trim());

// true când sesiunea Claude rulează în cloud.
const inCloud = (env = process.env) => DA(env.CLAUDE_CODE_REMOTE);

module.exports = { inCloud };
