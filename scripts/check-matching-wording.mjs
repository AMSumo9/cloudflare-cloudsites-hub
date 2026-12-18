#!/usr/bin/env node
// Fail when a published hub page says the site matches people with providers.
//
// Owner rule (28 Nov 2026): say plainly what the page and the business do. A
// page must not claim to match, pair or route a person to a broker, specialist,
// technician or builder. The same pattern list runs in live-sites-cloudsites
// (_scripts/check_matching_wording.py) so a page cannot reintroduce the wording
// when it is imported into this aggregate host.
//
// Usage: node scripts/check-matching-wording.mjs [PUBLIC_DIR]   (default: public)
// Technical use stays allowed: "a charger matched to the car and supply" names
// no provider, so it does not match.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROVIDER = '(?:brokers?|specialists?|technicians?|renovators?|builders?|cabinetmakers?|tradies|tradespeople|contractors?|installers?|plumbers?|electricians?|providers?|professionals?)';
const PROVIDER_OR_LENDER = PROVIDER.slice(0, -1) + '|lenders?)';
const FILLER = '(?:an? |the |your |local |vetted |right |suitable |available |panel |[a-z-]+ )';
const PEOPLE = '(?:you|homeowners|borrowers|buyers|customers|clients|readers)';

export const PATTERNS = [
  '\\bbroker match(?:ing)?\\b',
  '\\bmatching (?:service|network|platform|process)s?\\b',
  '\\bget(?:ting)? matched\\b',
  `\\bmatched (?:with|to) [^.?!<>;]{0,60}?\\b${PROVIDER}\\b`,
  `\\bmatched (?:with|to) ${FILLER}{0,4}lenders?\\b`,
  `\\bmatched ${PROVIDER_OR_LENDER}\\b`,
  `\\b(?:match|pair)(?:es|s|ed|ing)? ${PEOPLE} (?:with|to)\\b`,
  '\\b(?:enquir(?:y|ies)|deals?|form submissions?) (?:is|are) (?:often )?matched\\b'
];
const RX = new RegExp(PATTERNS.join('|'), 'gi');
const SUFFIXES = ['.html', 'llms.txt'];

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function unescapeHtml(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : whole;
    }
    return NAMED[code.toLowerCase()] ?? whole;
  });
}

export function findPhrases(text) {
  const plain = unescapeHtml(text).replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
  return [...plain.matchAll(RX)].map((match) => match[0]);
}

export function scan(root) {
  const hits = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.') && entry.name !== 'node_modules') walk(full);
      } else if (SUFFIXES.some((suffix) => entry.name.endsWith(suffix))) {
        const rel = path.relative(root, full).split(path.sep).join('/');
        for (const phrase of findPhrases(fs.readFileSync(full, 'utf8'))) hits.push({ file: rel, phrase });
      }
    }
  };
  walk(root);
  return hits;
}

function main(argv) {
  const root = path.resolve(argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public'));
  const hits = scan(root);
  for (const { file, phrase } of hits) console.log(`${file}: '${phrase}'`);
  if (hits.length) {
    console.log(`matching wording found in ${new Set(hits.map((hit) => hit.file)).size} file(s); say plainly what the page and business do (see scripts/check-matching-wording.mjs)`);
    return 1;
  }
  console.log('matching wording check passed');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv);
}
