# Learn tab — design

## Intent

The app can already test CKA knowledge (Quiz, Practice, Scenarios, Mock exam) and has a terse
Cheat sheet, but nothing that *teaches* the material. The Learn tab is a reading companion: the
CKA curriculum broken into small concept cards that you step through in a deliberate order,
like a short course. The Quiz stays the place to check what stuck.

It must be comfortable on a phone — reading cards on the go is a primary use.

## Goals

- Ordered, bite-sized concept cards covering the whole CKA curriculum (all five domains).
- You can stop and pick up where you left off; you can see what you have read.
- Works well at phone width as well as desktop.

## Non-goals

- No spaced repetition, self-grading, or shuffling (that is the Quiz's job).
- No editing cards in the browser; content lives in a source file.
- No changes to the Quiz, Practice or other tabs beyond a cross-link (below).

## Anti-goals

- Cards that are walls of text. If a card needs scrolling on a phone to read the prose, it is
  two cards.
- A page that scrolls sideways on mobile.

## Constraints

- Plain Node (no dependencies, no build step), vanilla JS front end — same as the rest of the app.
- Follows the Quiz's pattern: content file at the repo root, loaded optionally by `server.js`,
  shipped in `/api/meta`, rendered by `public/app.js` with the existing `h()`, `show()`, `md()`
  and `store` helpers.
- Content targets Kubernetes v1.33/1.34, matching `quiz.js`.

## Approaches considered

1. **Content file + new tab, same pattern as the Quiz — chosen.** `learn.js` holds ordered
   cards; a new `#/learn` view renders them. Fits the codebase, no deps, can link to Quiz topics.
2. Markdown files per domain, split into cards at headings. Nicer to author, but needs a
   hand-rolled Markdown parser and a looser, easier-to-break format. Rejected.
3. A "Learn" mode inside the Quiz tab. Mixes reading with testing and grows already-large Quiz
   code. Rejected.

## Design

### Content: `learn.js`

Exports `{ learn }`, an array whose **order is the reading order**. Each card:

| field    | required | notes |
|----------|----------|-------|
| `id`     | yes | unique, domain-prefixed, e.g. `arch-static-pods` |
| `domain` | yes | one of the ids in `tasks.js` `domains` (`trbl`, `arch`, `net`, `work`, `stor`) |
| `topic`  | yes | short label; **reuse the Quiz's topic strings** where the concept matches so the cross-link works |
| `title`  | yes | the concept name, e.g. "Static Pods" |
| `body`   | yes | 2–4 sentences; inline code in `backticks`, rendered with the existing `md()` |
| `code`   | no  | a short command or YAML snippet (≤ ~12 lines), shown as a preformatted block |
| `ref`    | no  | kubernetes.io docs URL |

Cards of one topic are contiguous; topics of one domain are contiguous.

Scope *(builder's call within this)*: roughly 100 cards, about 2–5 per topic, covering every
topic that appears in `quiz.js` plus anything in the domain competencies in `tasks.js` that the
Quiz doesn't cover. Domain order in the file is a **learning order, not exam weight**:
Architecture (`arch`) → Workloads (`work`) → Services & networking (`net`) → Storage (`stor`) →
Troubleshooting (`trbl`), since troubleshooting builds on everything else.

### Server

`server.js` loads `./learn` exactly the way it loads `./quiz` (optional; missing file → empty
array, other load errors → warning) and adds `learn` to the `/api/meta` payload. README gets a
line about the tab.

### Front end

- **Nav:** new link `Learn` (`#/learn`, `data-view="learn"`), placed before `Quiz`.
- **Routes:** `#/learn` shows the contents screen; `#/learn/<cardId>` shows that card. Using
  the hash means browser back, refresh and bookmarks all work. Unknown id → contents screen.
- **Contents screen:** lede with overall progress ("37 of 104 cards read"); a big **Continue**
  button (to the last card viewed, or the first card); then each domain in file order with its
  progress bar (reuse the Quiz's `.quiz-domains`/`.bar` look and domain colours) and, under it,
  its topics with read counts — clicking a topic opens its first card. A "reset progress" link
  with a confirm, like the Quiz's.
- **Card screen:**
  - Breadcrumb `Domain › Topic` and position `n / N` within the domain.
  - Title, body, optional code block, optional docs link.
  - At the end of a topic's last card, a link "Test yourself: <topic> in the Quiz" — only if the
    Quiz has questions with that exact topic. *(Builder's call how it starts the Quiz — e.g.
    preselect that domain; adding a topic filter to the Quiz is out of scope.)*
  - Prev / Next buttons. Next on a domain's last card goes to the next domain's first card;
    on the very last card it becomes "Back to contents". A "Contents" link is always present.
  - Keyboard: ← / → for prev / next (mirroring the Quiz's key handling; inactive while focus is
    in the terminal or editor).
  - On desktop, code lines can be clicked to put them into the terminal via the existing
    `toTerminal()`, as the Cheat sheet does. *(Builder's call whether YAML blocks get this.)*
- **Progress:** a card counts as read once it has been shown. Stored in `localStorage` under
  `cka.learn` as `{ read: { [id]: timestamp }, last: id }` via the existing `store` helper. Read
  ids that no longer exist in `learn.js` are ignored. Progress is **per device by decision**:
  phone and desktop keep separate read lists and Continue points, as the Quiz history does.
  Syncing through the server was considered and declined to keep this simple.

### Mobile (≤ 980px, the app's existing breakpoint)

- **Console hidden on the Learn tab.** Today the console takes the bottom 46vh on narrow
  screens; on Learn it starts hidden so the card gets the full height. Implement with a
  view-scoped class on `#layout` (e.g. `view-learn`) plus a media query — do **not** change the
  saved `cka.console` preference. The Console button still opens it if wanted.
  *(Call made during review:)* because the button today toggles `no-console` and saves
  `cka.console`, and `toTerminal()` → `showConsole()` always saves `true`, the Learn tab needs its
  own unsaved "opened here" flag. On narrow screens on Learn, the Console button (and
  `toTerminal()`) sets/clears that flag instead of the saved preference. The flag lasts across
  Prev/Next and resets when you leave the Learn tab.
- **Prev / Next pinned to the bottom** of the view (sticky), full-width, large tap targets.
- Code blocks scroll horizontally *inside* the block (`overflow-x: auto`, no wrapping);
  the page itself never scrolls sideways.
- Nav already scrolls horizontally; the short label "Learn" keeps it manageable.
- Verify at 375px wide (iPhone SE-class) and 980px.

## Left to the builder

- Exact card wording and the precise card count (within the scope above).
- CSS details beyond the mobile rules above; reuse existing tokens and components.
- Whether to support swipe gestures (nice to have, not required).
