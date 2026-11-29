# Learn tab — design

## Intent

The app can already test CKA knowledge (Quiz, Practice, Scenarios, Mock exam) and has a terse
Cheat sheet, but nothing that *teaches* the material. The Learn tab is a reading companion: the
CKA curriculum broken into small cards that you step through in a deliberate order, like a
short course. The Quiz stays the place to check what stuck.

The content already exists: the user wrote `docs/cka-flashcards.md`, 252 question-and-answer
cards covering the CNCF CKA curriculum v1.37, in a strict, documented format. The Learn tab
presents that file; the user keeps editing it there.

It must be comfortable on a phone — reading cards on the go is a primary use.

## Goals

- Present every card in `docs/cka-flashcards.md`, in file order, grouped by domain and
  curriculum objective.
- You can stop and pick up where you left off; you can see what you have read.
- Works well at phone width as well as desktop.
- Editing the Markdown file and restarting the server is all it takes to change content.

## Non-goals

- No spaced repetition, self-grading, or shuffling (that is the Quiz's job).
- No editing cards in the browser.
- No content rewriting: card text is shown as written.
- Updating the Quiz to v1.37 — a separate piece of work, done after this.

## Anti-goals

- A page that scrolls sideways on mobile.
- A second copy of the content that drifts from `docs/cka-flashcards.md`.

## Constraints

- Plain Node (no dependencies, no build step), vanilla JS front end — same as the rest of the app.
- Follows the Quiz's pattern: content loaded optionally by `server.js`, shipped in `/api/meta`,
  rendered by `public/app.js` with the existing `h()`, `show()`, `md()` and `store` helpers.
- Target Kubernetes version is v1.37 (the file's own target, and the version the user tests against).

## Approaches considered

1. **Parse `docs/cka-flashcards.md` on the server at startup, new tab in the existing SPA — chosen.**
   The file's format is strict and documented (its "Card format" section gives the parsing
   rules), so a small line-by-line parser is cheap and reliable. One source of truth.
2. Convert the Markdown once into a `learn.js` data file. Simpler runtime, but two copies that
   drift as the user edits the Markdown. Rejected.
3. Write ~100 new short concept cards (the original plan) and use the file only as source
   material. Throws away the user's finished content. Rejected.
4. A "Learn" mode inside the Quiz tab. Mixes reading with testing. Rejected.

## Design

### Source format (as defined in the file)

- `## ` lines are domain headings; `### <ID>` starts a card, which ends at the next `### ` or
  `## ` line. Anything before the first domain heading (title, "Card format" section) is not
  cards. Note the format section contains an *indented* example card, which is not parsed.
- ID prefix → domain: `ARC`→`arch`, `WRK`→`work`, `NET`→`net`, `STO`→`stor`, `TRB`→`trbl`
  (the ids in `tasks.js` `domains`).
- Each card has `**Objective:** …`, `**Type:** Concept | Command | YAML`, `**Q:** …` (one line)
  and `**A:**` followed by the answer body to the end of the card.
- Answer bodies use: paragraphs, `- ` lists **nested up to two levels** (142 indented list
  lines), `1. ` lists, `` `code` ``, `**bold**`, a few `*italic*`, and fenced code blocks
  (```` ```bash ````, ```` ```yaml ````, plain ```` ``` ````). Lines starting with `#` *inside*
  fences are shell comments, not headings — the parser must track fence state.
- Today: 252 cards (ARC 67, WRK 45, NET 50, STO 26, TRB 64), 27 objectives, each objective's
  cards contiguous, domains in the order ARC, WRK, NET, STO, TRB.

### Server: `learn.js` (parser module)

- `learn.js` at the repo root exports `parseFlashcards(markdown: string) -> { cards, errors }`
  and `loadLearn(file = 'docs/cka-flashcards.md') -> cards`.
- Parsed card: `{ id: 'ARC-001', domain: 'arch', objective, type, question, answer }`;
  `answer` is the raw Markdown body, trimmed.
- A card missing any field, with an unknown prefix, or a duplicate id is skipped and reported in
  `errors` (`server.js` logs them as warnings at startup); the rest still load.
- `server.js` loads it like `quiz.js`: a missing file → empty Learn tab, no crash. `learn` is
  added to the `/api/meta` payload. Content changes need a server restart (fine for the user's
  systemd service).

### Front end

- **Nav:** new link `Learn` (`#/learn`, `data-view="learn"`), placed before `Quiz`.
- **Routes:** `#/learn` shows the contents screen; `#/learn/<cardId>` shows that card (ids are
  URL-safe, e.g. `#/learn/ARC-001`). Back, refresh and bookmarks all work. Unknown id → contents.
- **Rendering answers:** extend the existing `md()` (or add a sibling used by Learn) to support
  fenced code blocks, two-level nested lists and `*italic*`. The existing task texts must render
  exactly as before.
- **Contents screen:** lede with overall progress ("37 of 252 cards read"); a big **Continue**
  button (last card viewed, or the first card); then each domain in file order with a progress
  bar (reuse the Quiz's `.quiz-domains`/`.bar` look and domain colours) and, under it, its
  objectives with read counts — clicking an objective opens its first card. A "reset progress"
  link with a confirm, like the Quiz's.
- **Card screen:**
  - Breadcrumb `Domain › Objective` (objectives are long, so it wraps) and position `n / N`
    within the domain; a small badge with the card type (Concept / Command / YAML).
  - The question as the heading, then the answer.
  - **Hide answers switch** (on the contents screen and the card screen, saved per device as
    `cka.learn.hide`): when on, the answer is replaced by a "Show answer" button (also Space);
    it resets to hidden on each new card.
  - At the end of an objective's last card, a link "Test yourself on <Domain> in the Quiz" that
    opens the Quiz setup with that domain preselected (saves `cka.quiz.prefs.domains = [domain]`,
    keeps the other prefs). Linking at objective level is out of scope — Quiz topics don't map
    1:1 to curriculum objectives.
  - Prev / Next buttons. Next on a domain's last card goes to the next domain's first card;
    on the very last card it becomes "Back to contents". A "Contents" link is always present.
  - Keyboard: ← / → for prev / next (ignored while focus is in an input, the terminal or editor).
  - On desktop, lines in code blocks that start with `kubectl `, `k ` or `helm ` can be clicked
    to put them into the terminal via the existing `toTerminal()`, as the Cheat sheet does.
- **Progress:** a card counts as read once it has been shown (answer hidden or not). Stored in
  `localStorage` under `cka.learn` as `{ read: { [id]: timestamp }, last: id }`. Read ids that
  no longer exist are ignored. Progress is **per device by decision**: phone and desktop keep
  separate read lists and Continue points, as the Quiz history does. Syncing through the
  server was considered and declined to keep this simple.

### Mobile (≤ 980px, the app's existing breakpoint)

- **Console hidden on the Learn tab.** Today the console takes the bottom 46vh on narrow
  screens; on Learn it starts hidden so the card gets the full height. The saved `cka.console`
  preference is never changed by this. Because the Console button today toggles `no-console`
  and saves `cka.console`, and `toTerminal()` → `showConsole()` always saves `true`, the Learn
  tab gets its own unsaved "opened here" flag: on narrow screens on Learn, the Console button
  (and `toTerminal()`) sets/clears that flag instead of the saved preference. The flag lasts
  across Prev/Next and resets when you leave the Learn tab.
- **Prev / Next pinned to the bottom** of the view (sticky), full-width, large tap targets.
  Long answers (up to ~40 lines) scroll above them.
- Code blocks scroll horizontally *inside* the block; the page itself never scrolls sideways.
- Nav already scrolls horizontally; the short label "Learn" keeps it manageable.
- Verify at 375px wide (iPhone SE-class) and 980px.

## Left to the builder

- CSS details beyond the mobile rules above; reuse existing tokens and components.
- Whether to support swipe gestures (nice to have, not required).
- Whether Learn's Markdown renderer is the extended `md()` or a separate function.
