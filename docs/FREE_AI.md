# Free AI in Code Studio

Checked 2026-12-16. Free tiers change often — re-verify on the provider's
official site the day you rely on them.

## What the app uses

OpenRouter models whose ID ends in `:free`, called directly from your browser
with **your own** free API key (https://openrouter.ai/keys):

| Model ID | Good for |
|---|---|
| `nvidia/nemotron-3.5-lightning:free` | fast generation, fixes, conversion |
| `nvidia/nemotron-3.5-super-vl:free` | code + screenshots/images |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | hardest reasoning tasks |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | reasoning, multimodal |
| `openrouter/free` | router picks an available free model |

At check time these cost $0 per token, rate-limited to about 20 requests per
minute and 50 per day for accounts that never bought credits (1,000/day after
a one-time $10 purchase — this app never asks you to pay; 50/day is plenty
for learning). The app **refuses any model ID that is not `:free`** so a typo
cannot spend money.

## Privacy rules

- Your key is kept in tab memory only: not in local storage, files, or logs.
- Code is sent to the provider only when you press an AI button.
- Free endpoints may log requests for security/product improvement (NVIDIA's
  free endpoints say so). Never paste secrets, passwords, personal data or
  private company code into any AI.
- AI code can be wrong or insecure: read it, let diagnostics check it, run
  the preview, then apply.

## No key? Still useful

Offline mode gives starter templates for all 27 languages, diagnostics with
answers, sandboxed preview, format, compress and local fixes. The AI only
adds generation/conversion/explanation on top.

## Alternatives researched

- Self-hosted runners (Piston MIT, Judge0 GPL-3.0) execute many languages but
  need a server you patch and sandbox yourself; the public Piston API became
  whitelist-only in February 2026 and hosted Judge0 has no free tier. This
  studio therefore previews web languages in a browser sandbox and checks —
  never executes — the rest.
- Monaco Editor / CodeMirror 6 (both MIT) are excellent embeddable editors;
  this studio ships a dependency-free editor so it works offline from a
  folder, and documents Monaco/CodeMirror as upgrade paths.
- Local models (Ollama etc.) work through any OpenAI-compatible endpoint you
  run yourself; point your own fork at it if you prefer fully offline AI.
