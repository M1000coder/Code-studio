# Install by AI (Claude, ChatGPT, Gemini, Muse, Copilot, Cursor, local)

Give this folder (or its zip) to your AI and say:

> Install Code Studio for me, step by step, free only. Verify first,
> replace nothing without a backup, and show me how to start it.

The AI should:
1. Check Python 3.9+ exists (`python3 --version`). Nothing else to install.
2. Run the tests: `node tests/test_core.js` (if Node exists) and
   `python3 tests/test_server.py`.
3. Start it: `python3 run.py`, then open http://127.0.0.1:8765.
4. Optionally guide you to a free OpenRouter key (https://openrouter.ai/keys)
   for the AI tab — you paste it in the app yourself, never in chat.

Per-tool notes:
- **Claude / ChatGPT / Gemini / Muse**: upload the zip, ask for the steps
  above; use `prompts/TAC_PROMPT.txt` as your first message for coding help.
- **Copilot / Cursor / Windsurf / Continue / Aider**: open the folder as a
  project; `skill/SKILL.md` describes how the assistant should behave.
- **Ollama / local models**: the studio's AI tab speaks to OpenRouter free
  models; for fully offline AI, fork `web/app.js` `callAI()` to your local
  OpenAI-compatible endpoint.
