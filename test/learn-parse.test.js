'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseFlashcards, loadLearn } = require('../learn');

const FENCE = '```';

function card(id, { objective = 'Obj', type = 'Concept', q = 'Question?', a = 'Answer.' } = {}) {
  return [`### ${id}`, '', `**Objective:** ${objective}`, '', `**Type:** ${type}`, '', `**Q:** ${q}`, '', '**A:**', a, ''].join('\n');
}

test('parses a card', () => {
  const answer = `Some text.\n\n${FENCE}bash\n# comment\nkubectl get pv\n${FENCE}`;
  const md = ['## Storage (10%)', '', card('STO-001', { objective: 'Manage PVs', type: 'Command', q: 'List PVs?', a: answer })].join('\n');
  const { cards, errors } = parseFlashcards(md);
  assert.deepEqual(errors, []);
  assert.deepEqual(cards, [{ id: 'STO-001', domain: 'stor', objective: 'Manage PVs', type: 'Command', question: 'List PVs?', answer }]);
});

test('ignores everything before the first domain heading, including indented example cards', () => {
  const md = [
    '# Title',
    '### ARC-000',
    '## Card format',
    FENCE,
    '    ### <CARD-ID>',
    '    **Q:** x',
    FENCE,
    '### ARC-999',
    '**Q:** not a card either',
    '## Workloads (15%)',
    card('WRK-001'),
  ].join('\n');
  const { cards, errors } = parseFlashcards(md);
  assert.deepEqual(errors, []);
  assert.deepEqual(cards.map((c) => c.id), ['WRK-001']);
});

test('a card ends at the next ### or ## line', () => {
  const md = ['## Arch', card('ARC-001', { a: 'one' }), card('ARC-002', { a: 'two' }), '## Net', card('NET-001', { a: 'three' })].join('\n');
  const { cards } = parseFlashcards(md);
  assert.deepEqual(cards.map((c) => [c.id, c.domain, c.answer]), [['ARC-001', 'arch', 'one'], ['ARC-002', 'arch', 'two'], ['NET-001', 'net', 'three']]);
});

test('#-lines inside fences do not end a card', () => {
  const answer = `${FENCE}\n### not a card\n## nor a domain\n${FENCE}\nafter`;
  const md = ['## Arch', card('ARC-001', { a: answer }), card('ARC-002')].join('\n');
  const { cards } = parseFlashcards(md);
  assert.deepEqual(cards.map((c) => c.id), ['ARC-001', 'ARC-002']);
  assert.equal(cards[0].answer, answer);
});

test('skips bad cards and reports them', () => {
  const noQ = card('ARC-002').replace('**Q:** Question?', '');
  const md = ['## Arch', card('ARC-001'), card('XYZ-001'), noQ, card('ARC-001'), card('ARC-003')].join('\n');
  const { cards, errors } = parseFlashcards(md);
  assert.deepEqual(cards.map((c) => c.id), ['ARC-001', 'ARC-003']);
  assert.equal(errors.length, 3);
  assert.match(errors[0], /XYZ-001/);
  assert.match(errors[1], /ARC-002/);
  assert.match(errors[2], /ARC-001/);
});

test('missing file gives no cards', () => {
  assert.deepEqual(loadLearn('/nonexistent/cka-flashcards.md'), { cards: [], errors: [] });
});

test('real file parses cleanly, in domain order, objectives together', () => {
  const { cards, errors } = loadLearn();
  assert.deepEqual(errors, []);
  assert.ok(cards.length > 0);
  const order = cards.map((c) => c.domain).filter((d, i, a) => d !== a[i - 1]);
  assert.deepEqual(order, ['arch', 'work', 'net', 'stor', 'trbl']);
  const runs = cards.map((c) => c.objective).filter((o, i, a) => o !== a[i - 1]);
  assert.equal(new Set(runs).size, runs.length, 'each objective is contiguous');
  for (const c of cards) for (const k of ['objective', 'type', 'question', 'answer']) assert.ok(c[k], `${c.id} has ${k}`);
});

test('an unclosed fence is reported and does not swallow later cards', () => {
  const md = ['## Arch', card('ARC-001', { a: '```bash\nkubectl get po' }), card('ARC-002'), '## Net', card('NET-001')].join('\n');
  const { cards, errors } = parseFlashcards(md);
  assert.deepEqual(cards.map((c) => c.id), ['ARC-002', 'NET-001']);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /ARC-001: unclosed code fence/);
});
