# Languages: what works where

| Capability | Languages |
|---|---|
| Live preview (sandboxed) | HTML, CSS (with demo page), JavaScript (console captured), JSON (pretty), Markdown (rendered), XML |
| Real parse diagnostics | Python (`ast.parse`), JSON (`json.loads`) |
| Heuristic diagnostics + answers | all 27: brackets, strings, comments; HTML/XML tag matching; Python colons/indentation/print; CSS semicolons/hex; SQL semicolon; JS `=` in conditions |
| Starter template | all 27 |
| Format | JSON, Python (tabs→spaces), brace languages (re-indent), others (trim) |
| Compress | HTML/XML, CSS, JSON, Python/Ruby/Bash (blank-line fold), JS-like (comment strip, string-safe) |
| AI generate / fix / explain / tests / refactor | all 27 (free model) |
| AI convert | any → any of the 27 |
| Execute | web languages in the sandbox only; compile/run others with their own toolchain |

Why not execute everything here? Running arbitrary code safely needs a real
sandbox (isolate/containers, CPU/memory/network limits, patching). Pretending
otherwise would be dangerous. The studio is honest: preview what the browser
can sandbox, check and explain the rest, and let the free AI convert a
program to a web version when you want to see it run.
