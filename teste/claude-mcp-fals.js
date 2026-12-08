#!/usr/bin/env node
'use strict';
// Comanda falsă în locul lui `claude mcp list`, pentru testele conectorilor din cont (`nucleu/conectori-cont.js`):
// tipărește `FALS_MCP_IESIRE` (implicit, o ieșire ca cea reală de la Liviu, 8 dec., cu adresele scoase) și iese cu
// `FALS_MCP_COD`; în `FALS_MCP_JURNAL` scrie argumentele primite, un rând pe apel.
const fs = require('fs');

if (process.env.FALS_MCP_JURNAL) fs.appendFileSync(process.env.FALS_MCP_JURNAL, `${JSON.stringify(process.argv.slice(2))}\n`);
const IMPLICIT = [
  'Checking MCP server health...',
  '',
  'claude.ai Google Calendar: https://calendar.example/mcp - √ Connected',
  'claude.ai Gmail: https://gmail.example/mcp - √ Connected',
  'claude.ai Canva: https://canva.example/mcp - ! Needs authentication',
  'whatsapp: node C:\\founderos\\program\\conector.js porneste C:\\founderos\\personal\\conectori\\whatsapp - ✓ Connected',
].join('\n');
process.stdout.write(`${process.env.FALS_MCP_IESIRE !== undefined ? process.env.FALS_MCP_IESIRE : IMPLICIT}\n`);
process.exit(Number(process.env.FALS_MCP_COD || 0));
