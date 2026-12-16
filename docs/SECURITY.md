# Security model

- **Local-first.** The server binds to `127.0.0.1` by default
  (`CS_HOST`/`CS_PORT` to change). No accounts, no telemetry, no external
  assets.
- **No code execution on the server.** Python is checked with `ast.parse`
  (syntax only), JSON with `json.loads`. A test proves a file-writing payload
  is parsed, not run. Request bodies are capped at 512 KB.
- **Sandboxed preview.** HTML/CSS/JS run in an iframe with
  `sandbox="allow-scripts allow-modals"` and no `allow-same-origin`, so
  preview code cannot read this page, your storage, or your AI key.
- **AI key hygiene.** The key lives in a password field and tab memory; it is
  sent only to `openrouter.ai` as a Bearer token when you press an AI button.
  Only `:free` model IDs are accepted.
- **Proposals, not auto-apply.** AI output is shown first; you click to apply,
  then diagnostics re-check it immediately.
- **Autosave** uses browser local storage on your device only. Download your
  files to keep them; clearing site data erases autosaves.

If you expose the server beyond localhost, put it behind your own
authentication and HTTPS — it is a personal tool, not a public service.
