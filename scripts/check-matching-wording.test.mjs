import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { findPhrases, scan } from './check-matching-wording.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'check-matching-wording.mjs');
const publicDir = path.join(here, '..', 'public');

function tree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'matching-wording-'));
  for (const [rel, body] of Object.entries(files)) {
    const full = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  }
  return root;
}

const run = (root) => spawnSync(process.execPath, [script, root], { encoding: 'utf8' });

test('flags each wording that was swept', () => {
  for (const text of [
    'Get matched with a broker.',
    'Free broker matching, no obligation',
    'The matching service is free to borrowers.',
    'How the Matching Process Works',
    'so you can be matched to the right broker',
    'A form submission is matched to an independent, MFAA or FBAA accredited broker on the panel',
    'Your matched broker sends a checklist',
    'A comparison of matched lenders with pre-approved options',
    'They assess your situation and match you with loans',
    'Adelaide Finance Broker can pair you with a broker',
    'Free broker match.',
    'broker&#x27;s matching service',
    'Free broker\n   matching service'
  ]) {
    assert.ok(findPhrases(text).length > 0, text);
  }
});

test('allows technical use that names no provider', () => {
  for (const text of [
    "The charger should be matched to both the home's supply and the car.",
    'Besser blocks can be matched to wall height, load and drainage requirements.',
    'A matching side or driveway gate can be built with the fence.',
    'Price bands become useful only when matched to the job type.',
    'Is the structure matched to the timing gap you have? Does the lender understand the asset?',
    'The broker compares loans and recommends a lender whose policy fits.'
  ]) {
    assert.deepEqual(findPhrases(text), [], text);
  }
});

test('the published hub tree has no matching wording', { skip: !fs.existsSync(publicDir) }, () => {
  assert.deepEqual(scan(publicDir), []);
});

test('adverse: a reintroduced phrase fails the check and names the page', () => {
  const clean = tree({ 'sites-01/demo-001/index.html': '<p>Plumbers explained.</p>' });
  assert.equal(run(clean).status, 0);
  const dirty = tree({
    'sites-01/demo-001/index.html': '<meta name="description" content="Free broker matching explained"><p>Get matched with a broker.</p>',
    'sites-01/demo-002/llms.txt': '- Free broker matching'
  });
  const result = run(dirty);
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stdout, /sites-01\/demo-001\/index\.html/);
  assert.match(result.stdout, /sites-01\/demo-002\/llms\.txt/);
});
