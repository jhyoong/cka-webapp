// Learn tab content: parses docs/cka-flashcards.md (the format is described in that file's
// "Card format" section) into cards { id, domain, objective, type, question, answer }.
// The Markdown file is the only copy of the content; edit it and restart the server.

const fs = require('fs');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, 'docs', 'cka-flashcards.md');
const PREFIX_DOMAIN = { ARC: 'arch', WRK: 'work', NET: 'net', STO: 'stor', TRB: 'trbl' };
const CARD_HEADING = /^### [A-Z]{3}-\d+\s*$/;
const FIELD = /^\*\*(Objective|Type|Q):\*\*\s*(.*)$/;

function parseFlashcards(markdown) {
  const cards = [];
  const errors = [];
  const seen = new Set();
  let inDomain = false; // true after a "## " heading other than "## Card format"
  let inFence = false;
  let cur = null; // { id, fields, answer: string[] | null }

  const finish = () => {
    if (!cur) return;
    const { id, fields } = cur;
    const domain = PREFIX_DOMAIN[id.split('-')[0]];
    const answer = (cur.answer || []).join('\n').trim();
    const missing = ['Objective', 'Type', 'Q'].filter((k) => !fields[k]);
    if (cur.answer === null || !answer) missing.push('A');
    if (!/^[A-Z]{3}-\d+$/.test(id) || !domain) errors.push(`${id}: unknown card id prefix`);
    else if (cur.unclosed) errors.push(`${id}: unclosed code fence`);
    else if (missing.length) errors.push(`${id}: missing ${missing.join(', ')}`);
    else if (seen.has(id)) errors.push(`${id}: duplicate id`);
    else {
      seen.add(id);
      cards.push({ id, domain, objective: fields.Objective, type: fields.Type, question: fields.Q, answer });
    }
    cur = null;
  };

  for (const line of markdown.split(/\r?\n/)) {
    // A card heading inside a fence can only mean the previous card left its fence open.
    if (inFence && CARD_HEADING.test(line)) {
      if (cur) cur.unclosed = true;
      inFence = false;
    }
    if (!inFence && line.startsWith('## ')) {
      finish();
      inDomain = line.trim() !== '## Card format';
      continue;
    }
    if (!inFence && line.startsWith('### ')) {
      finish();
      if (inDomain) cur = { id: line.slice(4).trim(), fields: {}, answer: null };
      continue;
    }
    if (/^```/.test(line)) inFence = !inFence;
    if (!cur) continue;
    if (cur.answer !== null) {
      cur.answer.push(line);
      continue;
    }
    if (line.trim() === '**A:**') {
      cur.answer = [];
      continue;
    }
    const m = line.match(FIELD);
    if (m) cur.fields[m[1]] = m[2].trim();
  }
  if (inFence && cur) cur.unclosed = true;
  finish();
  return { cards, errors };
}

function loadLearn(file = DEFAULT_FILE) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { cards: [], errors: [] };
    throw err;
  }
  return parseFlashcards(text);
}

module.exports = { parseFlashcards, loadLearn };
