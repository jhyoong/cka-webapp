'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 8399;
let child;

test.before(async () => {
  child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'ignore',
  });
  const deadline = Date.now() + 10_000;
  for (;;) {
    try {
      const r = await fetch(`http://localhost:${PORT}/api/meta`);
      if (r.ok) return;
    } catch {}
    if (Date.now() > deadline) throw new Error('server did not start');
    await new Promise((r) => setTimeout(r, 200));
  }
});

test.after(() => child?.kill());

test('/api/meta ships the Learn cards', async () => {
  const meta = await (await fetch(`http://localhost:${PORT}/api/meta`)).json();
  assert.ok(Array.isArray(meta.learn), 'meta.learn is an array');
  assert.deepEqual(meta.learn.map((c) => c.id), require('../learn').loadLearn().cards.map((c) => c.id));
  assert.ok(meta.learn.length > 0);
  assert.ok(meta.quiz.length > 0);
});
