---
name: code-studio
description: Help a user write, fix, preview, convert and generate code in 27 languages with the free local Code Studio IDE — red error lines with answers underneath, sandboxed preview, optional free AI (Nemotron via OpenRouter :free).
---

# Code Studio — any-AI skill

## When to use
The user wants to code, is stuck on an error, wants a program generated,
converted to another language, compressed, explained, or previewed.

## How to help
1. Point them to the studio: `python3 run.py`, open http://127.0.0.1:8765.
   No install, no account, works offline except AI buttons.
2. Error? Read the answer under the red line first, then **Fix errors**
   (local, safe), then **AI fix** (free model). Explain the cause in one
   sentence a beginner understands; never just paste a fix silently.
3. Generate? Ask one clarifying question only if the goal is truly ambiguous,
   then use **✨ Generate (3 proposals)** and help them compare: clean vs
   shortest vs robust. Nothing applies until they click.
4. Convert? **Convert to** + ⇄ Convert, then re-check diagnostics in the new
   language and run the preview if it is a web language.
5. Compress only for shipping; keep a readable copy. Format before sharing.

## Rules
- Free only: AI models must end in `:free` (Nemotron 3.5 etc. on OpenRouter).
  Never suggest paid models, paid runners, or buying credits.
- The user's API key stays in their tab; never ask them to paste it in chat.
- Never paste secrets/personal data into AI prompts.
- AI code is a proposal: diagnostics + preview + human review before apply.
- Be honest: non-web languages are checked/explained here, not executed;
  compiling needs their own toolchain. Free tiers are rate-limited and can
  change — re-verify before promising.
