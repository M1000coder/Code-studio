# Code Studio

**One idea. Any language. Errors explained under the line — a free, local-first web IDE with a sandboxed preview and optional free AI generation. MIT.**

![Code Studio: red error line, fix explained underneath, live preview beside the code](assets/hero.svg)

**Problem:** beginner code breaks and the error message explains nothing.
**Result:** the faulty line turns red, the fix is written underneath, and the
preview runs beside the code — 27 languages, offline, no account.
**Try it:** `python3 run.py` then open `http://127.0.0.1:8765` — or enable
GitHub Pages on this repo and use the IDE directly from the repository.

This is a real IDE application you open and use in your browser — an editor,
diagnostics, a live preview and tools — not a prompt pack. The optional
`skill/` and `prompts/` files are small extras for people who also want an AI
assistant to help them use the IDE; the IDE itself works without them.

Write code in 27 languages. Error lines turn red, the gutter flags them, and the
answer — what is wrong and how to fix it — appears directly under the editor.
HTML, CSS, JavaScript, JSON, Markdown and XML render live in a sandboxed pane
next to the code, or fullscreen. Stuck? Ask a free AI model (NVIDIA Nemotron
3.5 and friends via OpenRouter `:free`) to generate three proposals, fix,
explain, convert to another language, write tests or refactor. No AI key?
Diagnostics, preview, format, compress and starter templates still work fully
offline.

## Start in 3 clicks

```bash
python3 run.py
# open http://127.0.0.1:8765
```

No dependencies, no build step, no account. Python 3.9+ only serves the page
and parses Python/JSON for syntax errors — it never executes your code.
You can also open `web/index.html` directly as a file; only the Python/JSON
server diagnostics need `run.py`.

### Use it directly from the GitHub repo (GitHub Pages)

In the repository: **Settings → Pages → Build and deployment → Deploy from a
branch → `main` / (root) → Save**. GitHub then serves the IDE at
`https://<owner>.github.io/code-studio/` (the root `index.html` opens the
editor in `web/`). Everything above works there — editor, red error lines,
preview, fullscreen, compress, convert and optional free AI with your own
key — except the Python/JSON server diagnostics, which need local `run.py`.

## What you get

- **27 languages** — HTML, CSS, JavaScript, TypeScript, Python, Java, C, C++,
  C#, Go, Rust, PHP, Ruby, Swift, Kotlin, SQL, Bash, JSON, Markdown, Lua, R,
  Dart, Scala, Haskell, Perl, YAML, XML — each with a runnable starter example.
- **Red error lines + answers underneath** — unmatched brackets/tags, missing
  Python colons, bad hex colors, invalid JSON, unterminated strings and more,
  each with a plain-language fix. Click a problem to jump to its line.
- **Preview pane + fullscreen** — HTML/CSS/JS render in a sandboxed iframe
  (`allow-scripts`, no same-origin access), JS `console.log` and runtime
  errors stream into the Console tab. Other languages get diagnostics mode:
  checked and explained, never executed here (safe by design).
- **Free AI, your key, session only** — OpenRouter models whose ID ends in
  `:free` only (the app refuses paid model IDs): Nemotron 3.5 Lightning,
  Nemotron 3.5 Super VL, Nemotron 3 Ultra, Nemotron 3 Nano Omni, and the
  `openrouter/free` router. Checked 2026-12-16: $0 per token, rate-limited
  (about 20 requests/min, 50/day without purchases) — re-verify on
  openrouter.ai before relying on it. Your key lives in tab memory only.
- **3 generation proposals** — clean/beginner, shortest, robust — nothing is
  applied until you click. Plus Explain, AI fix, Write tests, Refactor.
- **Convert language** — one click turns Python into JavaScript, Java into
  Kotlin, anything into anything (via the free AI; reviewed before applying).
- **Compress** — string-safe minification for HTML/CSS/JSON/JS-like code with
  a before/after report. **Format** re-indents. Local fix repairs what it
  safely can (missing closers at EOF, trailing spaces).
- **Multi-file tabs**, open/download files, copy code, autosave to your
  browser's local storage.
- **Beginner-first UX** — a 3-step welcome card, plain-language tooltips on
  every button, playable examples (clicker, todo, guess-the-number, broken
  Python to fix), and a **? Help** panel with every shortcut.
- **Command palette (Ctrl/Cmd+K)** — type “run”, “theme”, “snippet”,
  “language python”… 60+ commands, fuzzy-matched, keyboard-driven.
- **Find & replace (Ctrl/Cmd+F / H)** — match count, next/previous,
  replace one/all, match-case and whole-word options.
- **🧩 Snippets** — 20 searchable, insert-at-cursor building blocks
  (HTML page/button/form, CSS centering/card/responsive, JS fetch/loop/
  timer/localStorage, Python function/loop/class/file, SQL, Bash, Markdown).
- **Outline** — functions, classes and headings, click to jump.
- **History** — undo/redo (Ctrl/Cmd+Z) plus 20 local snapshots (manual or
  automatic), restore-as-new-tab so nothing is ever lost, and whole-project
  export/import as one JSON file.
- **🔗 Share link** — copies a URL that reopens your exact code and
  language (encoded in the link itself; nothing is uploaded anywhere).
- **Themes & comfort** — Midnight, Ocean, Forest, Sunset, Daylight (light)
  and High contrast; code text size A−/A+; 🧘 Focus mode; settings persist.
- **Real editing shortcuts** — auto-closing brackets/quotes, auto-indent,
  Ctrl/Cmd+/ comment, Ctrl/Cmd+D duplicate line, Alt+↑/↓ move line,
  current-line highlight.
- **Beautiful, responsive, accessible** — phone bottom bar
  (Code / Preview / AI / Snippets / Problems), 44px touch targets, skip
  link, ARIA tabs/labels/live regions, visible focus, reduced-motion and
  contrast preferences respected, no external assets or trackers.

## Safety model

- The server binds to `127.0.0.1`, serves static files, and parses Python
  (`ast.parse`) / JSON for errors. **It never executes user code.**
- Preview runs in a sandboxed iframe without same-origin access.
- AI calls go from your browser to OpenRouter only when you press an AI
  button, with your own key, to `:free` models only.
- AI output is a proposal: review it, run the diagnostics, then apply.

## Honest limits

- Diagnostics are fast local heuristics plus real Python/JSON parsing — not a
  full compiler for every language. For Java/Rust/Go/etc., use their own
  toolchain to compile; this studio checks, explains, converts and generates.
- Free AI tiers change: models, limits and data policies are the provider's.
  Never paste secrets or private code into any AI, free or paid.
- Minification is conservative and string-safe, not a full bundler.

## Project layout

```
index.html           GitHub Pages entry — opens the IDE
run.py               start the local server
web/index.html       IDE page
web/styles.css       design
web/core.js          languages, diagnostics, minify, snippets, find/replace,
                     history, outline, themes, share links, AI prompts (pure, tested)
web/app.js           editor, preview, AI wiring
tools/server.py      stdlib server, parse-only diagnostics
tests/               node tests/test_core.js · python3 tests/test_server.py
docs/                FREE_AI.md · SECURITY.md · LANGUAGES.md
skill/SKILL.md       any-AI skill: use this studio well
prompts/TAC_PROMPT.txt  copy-paste prompt for any AI
examples/            sample files to open
```

## License

MIT — use, copy, modify, share. Keep the copyright notice; no warranty.
