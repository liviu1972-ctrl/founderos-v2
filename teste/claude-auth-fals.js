#!/usr/bin/env node
'use strict';
// Comanda falsă în locul lui `claude auth status --json`, pentru testele și proba loginului Claude Code
// (`nucleu/login-claude.js`; din v1, `tests/fixtures/claude-fals.js`: fără login, JSON cu `loggedIn: false` și codul 1).
// `FALS_AUTH` alege răspunsul:
//   (lipsă), conectat   loginul merge, cu `loginExpiresAt` din `FALS_AUTH_EXPIRA` (implicit, peste 30 de zile)
//   vechi               loginul merge, fără `loginExpiresAt` (versiunile mai vechi ale lui Claude Code)
//   cazut               `loggedIn: false`, codul 1
//   nu-json             altceva decât JSON, codul 1
//   tace                nu răspunde (stă un minut)
// În `FALS_AUTH_JURNAL` scrie argumentele primite, un rând pe apel. Răspunsul are și emailul, ca cel real: programul nu-l ține.
const fs = require('fs');

if (process.env.FALS_AUTH_JURNAL) fs.appendFileSync(process.env.FALS_AUTH_JURNAL, `${JSON.stringify(process.argv.slice(2))}\n`);
const mod = process.env.FALS_AUTH || 'conectat';
if (mod === 'tace') { setTimeout(() => {}, 60000); return; }
if (mod === 'nu-json') { process.stdout.write('Error: something went wrong\n'); process.exit(1); }
if (mod === 'cazut') { process.stdout.write(`${JSON.stringify({ loggedIn: false, authMethod: 'none', apiProvider: 'firstParty' }, null, 2)}\n`); process.exit(1); }
const o = { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty', email: 'ilinca.marin@exemplu.test', orgId: 'org-fals', orgName: 'Organizația de probă', subscriptionType: 'team' };
if (mod !== 'vechi') o.loginExpiresAt = process.env.FALS_AUTH_EXPIRA || new Date(Date.now() + 30 * 86400000).toISOString();
process.stdout.write(`${JSON.stringify(o, null, 2)}\n`);
