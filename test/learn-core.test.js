'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../public/learn-core.js');

const c = (id, domain, objective) => ({ id, domain, objective, type: 'Concept', question: 'q', answer: 'a' });
const cards = [c('A1', 'arch', 'O1'), c('A2', 'arch', 'O1'), c('A3', 'arch', 'O2'), c('W1', 'work', 'O3'), c('W2', 'work', 'O3')];
const ix = L.buildLearnIndex(cards);
const F = '```';

test('buildLearnIndex groups by domain and objective in file order', () => {
  assert.deepEqual(ix.domainOrder, ['arch', 'work']);
  assert.deepEqual(ix.objectives.arch.map((o) => [o.objective, o.cards.length]), [['O1', 2], ['O2', 1]]);
  assert.deepEqual(ix.domainCards.work.map((x) => x.id), ['W1', 'W2']);
  assert.equal(ix.byId.get('A3').objective, 'O2');
});

test('cardPosition is 1-based within the domain', () => {
  assert.deepEqual(L.cardPosition(ix, 'A3'), { n: 3, total: 3 });
  assert.deepEqual(L.cardPosition(ix, 'W1'), { n: 1, total: 2 });
});

test('neighbours cross domains and stop at the ends', () => {
  assert.deepEqual(L.neighbours(ix, 'A3'), { prev: 'A2', next: 'W1' });
  assert.deepEqual(L.neighbours(ix, 'A1'), { prev: null, next: 'A2' });
  assert.deepEqual(L.neighbours(ix, 'W2'), { prev: 'W1', next: null });
});

test('isObjectiveEnd', () => {
  assert.equal(L.isObjectiveEnd(ix, 'A1'), false);
  assert.equal(L.isObjectiveEnd(ix, 'A2'), true);
  assert.equal(L.isObjectiveEnd(ix, 'A3'), true);
  assert.equal(L.isObjectiveEnd(ix, 'W2'), true);
});

test('cleanProgress treats garbage as no progress', () => {
  for (const raw of [null, undefined, 'x', 42, [], { read: [] }, { read: 'x' }]) assert.deepEqual(L.cleanProgress(raw, ix), { read: {}, last: null });
});

test('cleanProgress drops unknown ids, bad timestamps and a stale last', () => {
  assert.deepEqual(L.cleanProgress({ read: { A1: 5, gone: 6, A2: 'x' }, last: 'gone' }, ix), { read: { A1: 5 }, last: null });
  assert.deepEqual(L.cleanProgress({ read: {}, last: 'W1' }, ix), { read: {}, last: 'W1' });
});

test('markRead keeps the first timestamp, sets last and does not mutate', () => {
  const p0 = { read: { A1: 5 }, last: 'A1' };
  const p1 = L.markRead(p0, 'A1', 9);
  assert.deepEqual(p1, { read: { A1: 5 }, last: 'A1' });
  assert.deepEqual(L.markRead(p1, 'A2', 9), { read: { A1: 5, A2: 9 }, last: 'A2' });
  assert.deepEqual(p0, { read: { A1: 5 }, last: 'A1' });
});

test('progressCounts counts only the given cards', () => {
  assert.deepEqual(L.progressCounts({ read: { A1: 1, W2: 1 }, last: null }, ix.domainCards.arch), { read: 1, total: 3 });
});

test('renderAnswer escapes HTML', () => {
  const html = L.renderAnswer('kubectl get <pod> & "x"');
  assert.ok(html.includes('&lt;pod&gt; &amp;'));
  assert.ok(!html.includes('<pod>'));
});

test('renderAnswer handles inline code, bold and italic', () => {
  const html = L.renderAnswer('`k get po` **b** *i* `a*b*c`');
  assert.equal(html, '<p><code>k get po</code> <strong>b</strong> <em>i</em> <code>a*b*c</code></p>');
});

test('renderAnswer renders fenced blocks literally', () => {
  assert.equal(L.renderAnswer(`${F}yaml\na: 1\n**x**\n${F}`), '<pre class="learn-code" data-lang="yaml"><code>a: 1\n**x**</code></pre>');
});

test('renderAnswer nests lists', () => {
  assert.equal(L.renderAnswer('- a\n  - b\n- c'), '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>');
});

test('renderAnswer renders ordered lists and splits paragraphs on blank lines', () => {
  assert.equal(L.renderAnswer('1. x\n2. y\n\nOne\ntwo\n\nThree'), '<ol><li>x</li><li>y</li></ol><p>One two</p><p>Three</p>');
});

test('renderAnswer makes command lines clickable only when asked', () => {
  const md = `${F}bash\n# on the worker\nkubectl get pods\nk get no\nhelm list -A\nsystemctl restart kubelet\n${F}\n${F}yaml\nkubectl: no\n${F}`;
  const on = L.renderAnswer(md, { clickable: true });
  assert.ok(on.includes('<button class="learn-cmd" data-cmd="kubectl get pods">kubectl get pods</button>'));
  assert.ok(on.includes('<button class="learn-cmd" data-cmd="k get no">k get no</button>'));
  assert.ok(on.includes('<button class="learn-cmd" data-cmd="helm list -A">helm list -A</button>'));
  assert.equal((on.match(/learn-cmd/g) || []).length, 3);
  assert.ok(on.includes('# on the worker'));
  assert.ok(!L.renderAnswer(md).includes('learn-cmd'));
});

test('renderAnswer escapes quotes in clickable commands', () => {
  const on = L.renderAnswer(`${F}bash\nkubectl get po -o jsonpath='{.items[*]}' "x"\n${F}`, { clickable: true });
  assert.ok(on.includes('data-cmd="kubectl get po -o jsonpath=\'{.items[*]}\' &quot;x&quot;"'));
});

test('renderAnswer keeps backslash-continued commands in one button', () => {
  const md = `${F}bash\nhelm install cm jetstack/cert-manager \\\n  -n cm --create-namespace \\\n  --set crds.enabled=true\n\nkubectl get pods -n cm\n${F}`;
  const on = L.renderAnswer(md, { clickable: true });
  const cmd = 'helm install cm jetstack/cert-manager \\\n  -n cm --create-namespace \\\n  --set crds.enabled=true';
  assert.ok(on.includes(`<button class="learn-cmd" data-cmd="${cmd}">${cmd}</button>`), on);
  assert.equal((on.match(/learn-cmd/g) || []).length, 2);
});
