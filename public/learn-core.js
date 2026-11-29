// Learn tab logic shared by the browser (window.LearnCore) and the Node tests: card ordering,
// reading progress and rendering of the Markdown answers from docs/cka-flashcards.md.
// No DOM access here.
(function () {
  'use strict';

  function buildLearnIndex(cards) {
    const byId = new Map();
    const domainOrder = [];
    const domainCards = {};
    const objectives = {};
    for (const card of cards) {
      byId.set(card.id, card);
      if (!domainCards[card.domain]) {
        domainOrder.push(card.domain);
        domainCards[card.domain] = [];
        objectives[card.domain] = [];
      }
      domainCards[card.domain].push(card);
      const objs = objectives[card.domain];
      if (!objs.length || objs[objs.length - 1].objective !== card.objective) objs.push({ objective: card.objective, cards: [] });
      objs[objs.length - 1].cards.push(card);
    }
    return { cards, byId, domainOrder, domainCards, objectives };
  }

  function cardPosition(ix, id) {
    const list = ix.domainCards[ix.byId.get(id).domain];
    return { n: list.findIndex((c) => c.id === id) + 1, total: list.length };
  }

  function neighbours(ix, id) {
    const i = ix.cards.findIndex((c) => c.id === id);
    return { prev: i > 0 ? ix.cards[i - 1].id : null, next: i >= 0 && i < ix.cards.length - 1 ? ix.cards[i + 1].id : null };
  }

  function isObjectiveEnd(ix, id) {
    const { next } = neighbours(ix, id);
    if (!next) return true;
    const a = ix.byId.get(id);
    const b = ix.byId.get(next);
    return a.domain !== b.domain || a.objective !== b.objective;
  }

  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

  function cleanProgress(raw, ix) {
    const read = {};
    if (isObj(raw) && isObj(raw.read)) {
      for (const [id, ts] of Object.entries(raw.read)) if (ix.byId.has(id) && typeof ts === 'number') read[id] = ts;
    }
    const last = isObj(raw) && typeof raw.last === 'string' && ix.byId.has(raw.last) ? raw.last : null;
    return { read, last };
  }

  function markRead(p, id, now) {
    return { read: { ...p.read, [id]: p.read[id] ?? now }, last: id };
  }

  function progressCounts(p, cards) {
    return { read: cards.filter((c) => p.read[c.id] != null).length, total: cards.length };
  }

  // ---------- answer Markdown ----------

  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

  // `code` first so that * inside code is left alone, then **bold**, then *italic*.
  function inline(text) {
    return text
      .split(/(`[^`]+`)/)
      .map((part, i) =>
        i % 2
          ? `<code>${esc(part.slice(1, -1))}</code>`
          : esc(part)
              .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
              .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, '$1<em>$2</em>')
      )
      .join('');
  }

  const CMD = /^(kubectl|k|helm) /;
  const LIST = /^(\s*)(-|\d+\.) (.*)$/;

  function renderAnswer(md, { clickable = false } = {}) {
    const out = [];
    let para = [];
    let list = null; // { tag, items: [{ html, sub: { tag, items: string[] } | null }] }

    const flushPara = () => {
      if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
      para = [];
    };
    const flushList = () => {
      if (!list) return;
      const items = list.items.map((it) => `<li>${it.html}${it.sub ? `<${it.sub.tag}>${it.sub.items.map((s) => `<li>${s}</li>`).join('')}</${it.sub.tag}>` : ''}</li>`);
      out.push(`<${list.tag}>${items.join('')}</${list.tag}>`);
      list = null;
    };

    const lines = String(md).split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^```\s*(\S*)/);
      if (fence) {
        flushPara();
        flushList();
        const lang = fence[1];
        const body = [];
        for (i++; i < lines.length && !/^```/.test(lines[i]); i++) body.push(lines[i]);
        const parts = [];
        for (let j = 0; j < body.length; j++) {
          if (!(clickable && lang !== 'yaml' && CMD.test(body[j]))) {
            parts.push(esc(body[j]));
            continue;
          }
          // a command continued with trailing backslashes is one button
          const cmd = [body[j]];
          while (/\\\s*$/.test(cmd[cmd.length - 1]) && j + 1 < body.length) cmd.push(body[++j]);
          const text = esc(cmd.join('\n'));
          parts.push(`<button class="learn-cmd" data-cmd="${text}">${text}</button>`);
        }
        const code = parts.join('\n');
        out.push(`<pre class="learn-code"${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${code}</code></pre>`);
        continue;
      }
      const li = line.match(LIST);
      if (li) {
        flushPara();
        const tag = li[2] === '-' ? 'ul' : 'ol';
        const nested = li[1].length >= 2 && list && list.items.length;
        if (nested) {
          const parent = list.items[list.items.length - 1];
          if (!parent.sub) parent.sub = { tag, items: [] };
          parent.sub.items.push(inline(li[3]));
        } else {
          if (list && list.tag !== tag) flushList();
          if (!list) list = { tag, items: [] };
          list.items.push({ html: inline(li[3]), sub: null });
        }
        continue;
      }
      if (!line.trim()) {
        flushPara();
        flushList();
        continue;
      }
      flushList();
      para.push(line.trim());
    }
    flushPara();
    flushList();
    return out.join('');
  }

  const api = { buildLearnIndex, cardPosition, neighbours, isObjectiveEnd, cleanProgress, markRead, progressCounts, renderAnswer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.LearnCore = api;
})();
