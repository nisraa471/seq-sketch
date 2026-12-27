'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { sketch, parse } = require('../src/index.js');
const { layout, width } = require('../src/render.js');

const CLI = path.join(__dirname, '..', 'bin', 'seq-sketch.js');
const run = (args, input) => spawnSync(process.execPath, [CLI, ...args], { input, encoding: 'utf8' });

test('draws a simple exchange exactly', () => {
  assert.equal(sketch('A -> B: hi\nB --> A: yo', { ascii: true }), [
    '+---+   +---+',
    '| A |   | B |',
    '+-+-+   +-+-+',
    '  |       |',
    '  |  hi   |',
    '  |------>|',
    '  |       |',
    '  |  yo   |',
    '  |<......|',
    '  |       |',
    '+-+-+   +-+-+',
    '| A |   | B |',
    '+---+   +---+',
    '',
  ].join('\n'));
});

test('parses aliases, arrows, notes, comments and CRLF', () => {
  const d = parse('# c\r\ntitle: T\r\nparticipant a as Big Name\r\na --> b: x -> y: z\r\nnote over b, a: n');
  assert.equal(d.title, 'T');
  assert.deepEqual(d.participants.map((p) => p.label), ['Big Name', 'b']);
  assert.deepEqual(d.steps, [
    { type: 'message', from: 0, to: 1, dashed: true, text: 'x -> y: z' },
    { type: 'note', from: 0, to: 1, text: 'n' },
  ]);
});

test('reports errors with line numbers', () => {
  assert.throws(() => parse('A -> B\nnonsense'), /line 2: cannot understand/);
  assert.throws(() => parse('participant A\nparticipant A'), /line 2: .*declared twice/);
  assert.throws(() => parse('A -> B\nparticipant A as X'), /before using it/);
  assert.throws(() => parse('note over a, b, c: x'), /one participant, or two/);
  assert.throws(() => parse('# nothing'), /no participants/);
});

test('random diagrams keep every label intact and never run off the left edge', () => {
  let seed = 7; // small repeatable generator
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 500; round++) {
    const names = Array.from({ length: 1 + rnd(5) }, (_, i) => `p${i}${'n'.repeat(rnd(12))}`);
    const pick = () => names[rnd(names.length)];
    const labels = [];
    const source = names.map((n) => `participant ${n}`);
    for (let i = 0; i < 6; i++) {
      const label = `L${i}${'x'.repeat(rnd(30))}E`;
      labels.push(label);
      source.push([
        `${pick()} -> ${pick()}: ${label}`,
        `note over ${pick()}: ${label}`,
        `note over ${pick()}, ${pick()}: ${label}`,
      ][rnd(3)]);
    }
    const text = source.join('\n');
    const x = layout(parse(text));
    for (let i = 1; i < x.length; i++) assert.ok(x[i] > x[i - 1]);
    const lines = sketch(text).split('\n');
    for (const label of labels) {
      const line = lines.find((l) => l.includes(label));
      assert.ok(line, `${label} missing in:\n${text}`);
      // A note box covers the lifelines behind it; a message label must not
      // eat the lifeline on either side of it.
      if (source.some((l) => l.startsWith('note') && l.endsWith(label))) continue;
      const start = line.indexOf(label);
      const touching = x.filter((c) => c === start - 1 || c === start + label.length);
      for (const c of touching) assert.equal(line[c], '│');
    }
    // Boxes must stay closed: as many left corners as right corners.
    const count = (re) => (lines.join('').match(re) || []).length;
    assert.equal(count(/└/g), count(/┌/g), text);
  }
});

test('wide characters take two cells', () => {
  assert.equal(width('日本'), 4);
  const lines = sketch('A -> B: 日本').split('\n');
  assert.equal(width(lines[4]), width(lines[5]));
});

test('CLI reads files and stdin, and fails cleanly', () => {
  const ok = run([path.join(__dirname, '..', 'examples', 'login.seq')]);
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /check password hash/);

  const ascii = run(['--ascii', '--no-footer', '-'], 'A -> A: loop');
  assert.equal(ascii.status, 0);
  assert.match(ascii.stdout, /^[\x20-\x7e\n]+$/);
  assert.equal(ascii.stdout.match(/\| A \|/g).length, 1);

  const bad = run(['-'], 'oops');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^seq-sketch: line 1/);
  assert.equal(run(['missing.seq']).status, 1);
  assert.equal(run([]).status, 1);
});
