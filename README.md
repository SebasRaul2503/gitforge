# GitForge

> Interactive, in-browser visualizer for the **internals** of Git — commits,
> trees, blobs, branches, HEAD, merges, rebases, and resets — built as a
> standalone Angular 20 single-page app with no backend.

GitForge is a teaching tool. It does not call `git`, does not touch a
real repository, and does not send a single byte over the network at
runtime. Every operation is **simulated** by an immutable, signal-based
engine that mints content-addressed blob/tree/commit objects on the fly
and replays them through a custom lane-based graph layout.

---

## Why

The most common stumbling block for people learning Git is not the CLI —
it's the **mental model** behind it: what does HEAD really point at? Why
does branching cost nothing? What changes when you rebase vs. merge?
What does `--soft` *not* do?

GitForge answers those questions by making the object database visible,
the refs clickable, and every operation narratable. You type a command,
the engine produces a new immutable repository state, the graph animates
to that state, and a "what just happened" card explains exactly which
blobs / trees / commits / refs were minted or moved and why.

---

## Quick start

```bash
npm install
npm start                   # dev server on http://127.0.0.1:4200
npm run verify              # lint + typecheck + tests + production build
```

A demo repository is preloaded on first start with a small fork-and-merge
shape so the graph has something to render. Type `:help` in the terminal
to see every supported command.

---

## What you can do in the workbench

The simulator implements the operations users typically encounter in the
first few weeks of using Git. Everything runs entirely in the browser:

| command                                            | what it teaches                                                |
| -------------------------------------------------- | -------------------------------------------------------------- |
| `git init`                                         | empty object DB, unborn HEAD                                   |
| `:write <path> <content>`                          | simulator-only — drop a file into the working directory        |
| `git add <path> \| .`                              | working dir → index, no blob yet                               |
| `git commit -m "<message>"`                        | mint blob/tree/commit, fast-forward the branch ref + HEAD      |
| `git status`                                       | three-way diff: working dir ↔ index ↔ HEAD tree                |
| `git log`                                          | BFS walk through HEAD ancestors with ref annotations           |
| `git branch [name \| -d name]`                     | refs are just pointers; orphan warnings on safe delete         |
| `git checkout <branch \| commit \| prefix>`        | attached vs. detached HEAD, working dir rewrite                |
| `git checkout -b <name>` / `git switch -c <name>`  | create-and-switch in one step                                  |
| `git merge <branch>`                               | already-up-to-date / fast-forward / two-parent merge commits   |
| `git rebase <branch>`                              | replay commits onto a new base; old ids become unreachable     |
| `git reset [--soft \| --mixed \| --hard] <target>` | move HEAD; optionally rewrite index / working dir              |

Every operation supports `HEAD`, `HEAD~N`, and unique short-prefix commit
ids in addition to branch names.

---

## Architecture

```
src/app/
  core/                — keybindings, layout shell components
  features/            — top-level routed feature (the workbench)
  graph/
    layout/            — pure lane-based graph layout (no rendering)
    rendering/         — SVG view + pan/zoom directive
    interactions/      — pan/zoom controller
  inspector/           — selected-commit object inspector (overview/tree/blobs/raw)
  models/              — typed, immutable Git object interfaces
  simulation/
    factories/         — createBlob/Tree/Commit/Branch + content addressing
    operations/        — init / add / commit / status / log /
                         branch / checkout / merge / rebase / reset
    command-parser.ts  — quote-aware tokenizer
    command-dispatcher.ts — parsed command → OperationResult
    demo-repository.ts — preloaded example
  shared/ui/           — brand mark, toast service + container
  terminal/            — terminal component + service (history, recall)
  education/           — Learn mode service + lesson catalog + panel
  services/            — RepositoryStore (the single source of truth)
  utils/               — hash, traversal, type guards
  validators/          — branch name + object id rules
```

**Three layers, no leaks between them:**

1. **Domain** (`models/`, `utils/`, `validators/`) — pure TypeScript.
   Knows nothing about Angular, signals, or the DOM. Easy to unit-test.
2. **Simulation** (`simulation/`) — pure functions on `Repository` →
   `OperationResult`. No side effects, no I/O. Every operation produces
   a fresh `Repository`; the previous one is never mutated.
3. **Presentation** (everything else) — Angular standalone components
   with signal-based change detection (OnPush everywhere). The only
   piece of mutable state is `RepositoryStore`, which holds the
   current `Repository` and a few UI signals (selection, hover,
   recently-created highlight).

### The graph engine

`src/app/graph/layout/lane-layout.ts` is a deterministic, pure function
from `Repository` to `RepositoryLayout`. The algorithm is the classic
git-graph lane allocator:

1. Topologically sort every commit reachable from any branch tip or
   detached HEAD.
2. Walk newest → oldest. Each commit either inherits a lane reserved by
   one of its children, or claims the smallest unused lane.
3. The commit's first parent inherits the same lane (history "flows"
   along it); any additional parents (merge sources) get fresh lanes.

Layouts are stable: identical inputs always produce identical
positions. That's what lets the CSS transitions on
`.gf-graph-node` / `.gf-graph-edge` smoothly *animate* between two
snapshots after a rebase or reset.

### The simulation engine

Every operation is a single exported function:

```ts
function gitCommit(repo: Repository, message: string, now?: () => number): OperationResult;
```

`OperationResult` is a `kind: 'ok' | 'error'` union. The `ok` branch
carries the next `Repository`, the terminal output lines, an array of
narrative bullets (the "what just happened" card), the list of newly
created object ids (for the graph's fresh-node highlight), and any
warnings (orphan commits, conflict auto-resolution, detached HEAD risk).

Operations never throw. The dispatcher is exhaustive: every recognised
command has a case, unknown commands return a friendly error.

### Reactive state

`RepositoryStore` is the only injectable signal owner. The rest of the
app derives from it through `computed`:

```ts
readonly layout       = computed(() => computeLaneLayout(this.repository()));
readonly selectedCommit = computed(() => /* ... */);
readonly commitCount    = computed(() => /* ... */);
```

A `setRepository(next, createdObjects?)` call atomically swaps state and
flags freshly-created objects. Components subscribe by reading the
signal in their template — no Observables, no `async` pipes, no manual
subscription bookkeeping.

---

## Testing

```bash
npm test                    # 95 tests, ~600ms
npm run test:watch          # vitest UI
npm run test:coverage       # v8 coverage report
```

The test suite focuses on the simulation layer, not the Angular shell —
that's where correctness actually lives. Seven suites cover:

- hash determinism and distribution (no collisions across 1000 ids)
- graph traversal (ancestor walks, merge base, topological order)
- ref / branch name validation (table-driven, 18 cases)
- factories (content addressing, tree de-dup, commit nonce)
- command parser (quote handling, directive forms, error paths)
- lane layout (empty, linear, branch+merge stability)
- operations: every `git ...` command including the documented
  edge cases — detached HEAD merges, root rebases, unresolved targets,
  orphan-creating resets, conflict auto-resolution

Run `npm run verify` before pushing — that single script runs lint,
typecheck, tests, and a production build.

---

## Keyboard shortcuts

| key                  | action                              |
| -------------------- | ----------------------------------- |
| `/` or `⌘K` / `Ctrl K` | focus the terminal input            |
| `Esc`                | clear commit selection / close lesson |
| `L`                  | toggle Learn mode                   |
| `?`                  | show shortcut sheet                 |
| `↑` / `↓`            | recall previous / next command      |
| `Ctrl L` / `⌘L`      | clear terminal                      |

---

## Known limitations

This is an educational simulator, not a Git clone. By design it does
not implement:

- **Diff at line granularity.** Three-way merges and rebases compare
  whole-file content; conflicts are detected per file, not per hunk.
- **`--allow-unrelated-histories`.** Merge and rebase refuse two trees
  with no common ancestor.
- **`--rebase-merges`.** Rebase skips merge commits in the replayed
  range and reports them as a warning.
- **Tags, remotes, stash, reflog, submodules, partial cloning.** Out
  of scope for the workbench experience.
- **Cryptographic hashes.** Object ids are 12-hex-char FNV-1a digests,
  not SHA-1 / SHA-256. Identical content still produces identical
  ids — the content-addressing semantics are preserved — but the
  hash is not collision-resistant against adversarial input.

The app gracefully refuses every other unsupported operation rather
than crashing.

---

## Roadmap

Ordered roughly by likely-next-up:

- Drag-to-pan on touchpad without holding modifier
- Multi-step graph diff overlay (show "what would change" before a
  rebase / reset is applied)
- Cherry-pick (`git cherry-pick`) — one-commit replay
- Reflog visualization — show the abandoned commits a reset / rebase
  leaves behind
- Conflict markers in the inspector (per-path, base/ours/theirs view)
- Saveable / shareable workbench state (URL-encoded repository)
- Authored tests for the Angular components (TestBed); the simulation
  engine has 95 framework-free tests already

---

## Project scripts

```
npm start              # dev server (http://127.0.0.1:4200)
npm run build          # production build → dist/gitforge/
npm run build:dev      # development build
npm run watch          # rebuild on change
npm test               # run all 95 tests (vitest, happy-dom)
npm run test:watch     # vitest in watch mode
npm run test:coverage  # v8 coverage report → coverage/
npm run lint           # ESLint (typescript-eslint + @angular-eslint)
npm run lint:fix       # ESLint with autofix
npm run typecheck      # tsc --noEmit for both app and spec configs
npm run format         # Prettier write
npm run format:check   # Prettier check
npm run verify         # the full belt-and-braces check
```

---

## License

This project is provided for educational use. See the repository for
any specific license terms.
