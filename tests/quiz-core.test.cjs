const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../quiz-core.js');
const data = require('../quiz-data.js');

test('all 16,384 answer paths follow the specified outcome priority', () => {
  const found = new Set();
  for (let code = 0; code < 4 ** 7; code++) {
    let value = code;
    const counts = { T: 0, U: 0, A: 0, X: 0 };
    for (let i = 0; i < 7; i++) {
      counts[['T', 'U', 'A', 'X'][value % 4]]++;
      value = Math.floor(value / 4);
    }
    let expected;
    if (counts.U === counts.X && counts.U >= counts.T && counts.U >= counts.A) expected = 2;
    else if (Object.values(counts).every(count => count <= 2)) expected = 6;
    else {
      const sorted = [
        { n: counts.U, outcome: 1, tie: 4 }, { n: counts.X, outcome: 3, tie: 3 },
        { n: counts.A, outcome: 4, tie: 2 }, { n: counts.T, outcome: 5, tie: 1 }
      ].sort((a, b) => b.n - a.n || b.tie - a.tie);
      expected = sorted[0].outcome;
    }
    const actual = core.outcomeId(counts);
    assert.equal(actual, expected, JSON.stringify(counts));
    found.add(actual);
  }
  assert.deepEqual([...found].sort(), [1, 2, 3, 4, 5, 6]);
});

test('the U/X tie takes precedence over a maximum score of 2', () => {
  assert.equal(core.outcomeId({ T: 1, U: 2, A: 2, X: 2 }), 2);
  assert.equal(core.outcomeId({ T: 2, U: 2, A: 2, X: 1 }), 6);
  assert.equal(core.outcomeId({ T: 0, U: 3, A: 1, X: 3 }), 2);
});

test('all seven text-question tag orders match the specification', () => {
  const orders = ['UXAT', 'TXAU', 'TXAU', 'TUXA', 'TUAX', 'AXUT', 'UTXA'];
  const questions = data.questions.filter(question => question.kind !== 'character');
  assert.equal(questions.length, 7);
  questions.forEach((question, i) => assert.equal(question.answers.map(answer => answer.type).join(''), orders[i]));
  assert.deepEqual(data.questions.map(question => question.step), [1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(data.questions.filter(question => question.kind === 'character').map(q => q.step), [5,8]);
  assert.equal(data.questions[1].delay, 700);
  assert.equal(data.questions[4].delay, 4000);
});

test('all 81 image-pick pairs survive in the invoice code', () => {
  for (let first = 1; first <= 9; first++) for (let second = 1; second <= 9; second++) {
    for (const rng of [() => 0, () => .5, () => .999999999]) {
      const value = core.invoiceNumber(first, second, rng);
      const parsed = value.match(/^Накладная № ФМ-([1-9])([1-9])-(\d{3})$/);
      assert.ok(parsed);
      assert.equal(Number(parsed[1]), first);
      assert.equal(Number(parsed[2]), second);
      assert.ok(Number(parsed[3]) >= 100 && Number(parsed[3]) <= 999);
    }
  }
  assert.throws(() => core.invoiceNumber(null, 5));
  assert.throws(() => core.invoiceNumber(1, 10));
});

test('step 8 always changes order without losing IDs or mutating step 5', () => {
  const original = data.characters.map(c => c.id);
  for (const rng of [() => 0, () => .999999, Math.random]) {
    const shuffled = core.shuffleCharacters(data.characters, original, rng);
    assert.notDeepEqual(shuffled.map(c => c.id), original);
    assert.deepEqual(shuffled.map(c => c.id).sort((a,b) => a-b), original);
    assert.deepEqual(data.characters.map(c => c.id), original);
  }
});

test('restart produces independent, empty state', () => {
  const before = core.initialState();
  before.score.U = 7; before.pick1 = 5; before.pick2 = 9; before.appealed = true;
  const after = core.initialState();
  assert.deepEqual(after.score, { T:0, U:0, A:0, X:0 });
  assert.equal(after.pick1, null); assert.equal(after.pick2, null);
  assert.equal(after.invoice, null); assert.equal(after.result, null);
  assert.equal(after.appealed, false); assert.equal(after.locked, false);
});

test('production is buildless, offline, and ships all nine local portraits', () => {
  const root = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^\"]+)"/g)) {
    assert.ok(match[1].startsWith('./'));
    assert.ok(fs.existsSync(path.resolve(root, match[1])));
  }
  for (const character of data.characters) assert.ok(fs.existsSync(path.resolve(root, character.image)));
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.doesNotMatch(app, /\b(?:fetch|alert|confirm|XMLHttpRequest)\s*\(/);
  assert.doesNotMatch(html, /type=["']module["']/);
  assert.doesNotMatch(app, /localStorage|sessionStorage/);
});
