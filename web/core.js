/* Code Studio core — pure logic, browser + Node. MIT. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CS = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LANGUAGES = [
    { id: "html", label: "HTML", ext: "html", preview: true, comment: "<!-- -->" },
    { id: "css", label: "CSS", ext: "css", preview: true, comment: "/* */" },
    { id: "javascript", label: "JavaScript", ext: "js", preview: true, comment: "//" },
    { id: "typescript", label: "TypeScript", ext: "ts", preview: false, comment: "//" },
    { id: "python", label: "Python", ext: "py", preview: false, comment: "#" },
    { id: "java", label: "Java", ext: "java", preview: false, comment: "//" },
    { id: "c", label: "C", ext: "c", preview: false, comment: "//" },
    { id: "cpp", label: "C++", ext: "cpp", preview: false, comment: "//" },
    { id: "csharp", label: "C#", ext: "cs", preview: false, comment: "//" },
    { id: "go", label: "Go", ext: "go", preview: false, comment: "//" },
    { id: "rust", label: "Rust", ext: "rs", preview: false, comment: "//" },
    { id: "php", label: "PHP", ext: "php", preview: false, comment: "//" },
    { id: "ruby", label: "Ruby", ext: "rb", preview: false, comment: "#" },
    { id: "swift", label: "Swift", ext: "swift", preview: false, comment: "//" },
    { id: "kotlin", label: "Kotlin", ext: "kt", preview: false, comment: "//" },
    { id: "sql", label: "SQL", ext: "sql", preview: false, comment: "--" },
    { id: "bash", label: "Bash", ext: "sh", preview: false, comment: "#" },
    { id: "json", label: "JSON", ext: "json", preview: true, comment: "" },
    { id: "markdown", label: "Markdown", ext: "md", preview: true, comment: "" },
    { id: "lua", label: "Lua", ext: "lua", preview: false, comment: "--" },
    { id: "r", label: "R", ext: "r", preview: false, comment: "#" },
    { id: "dart", label: "Dart", ext: "dart", preview: false, comment: "//" },
    { id: "scala", label: "Scala", ext: "scala", preview: false, comment: "//" },
    { id: "haskell", label: "Haskell", ext: "hs", preview: false, comment: "--" },
    { id: "perl", label: "Perl", ext: "pl", preview: false, comment: "#" },
    { id: "yaml", label: "YAML", ext: "yaml", preview: false, comment: "#" },
    { id: "xml", label: "XML", ext: "xml", preview: true, comment: "<!-- -->" },
  ];
  const langById = Object.fromEntries(LANGUAGES.map((l) => [l.id, l]));

  const TEMPLATES = {
    html: `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title>Hello</title>\n<style>body{font-family:system-ui;display:grid;place-items:center;min-height:100vh;background:#0b1020;color:#fff}button{padding:12px 22px;border-radius:999px;border:0;background:#7c5cff;color:#fff;font-size:18px;cursor:pointer}</style></head>\n<body><main><h1 id="t">Hello, world!</h1><button onclick="t.textContent='It works!'">Click me</button></main></body>\n</html>`,
    css: `body { font-family: system-ui; background: #0b1020; color: white; }\nh1 { font-size: 3rem; }`,
    javascript: `const name = "world";\nconsole.log("Hello, " + name + "!");\nfor (let i = 1; i <= 3; i++) console.log("count", i);`,
    typescript: `type User = { name: string; age: number };\nconst user: User = { name: "Ada", age: 36 };\nconsole.log(user.name);`,
    python: `def greet(name):\n    return f"Hello, {name}!"\n\nfor i in range(3):\n    print(greet("world"), i)`,
    java: `public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, world!");\n  }\n}`,
    c: `#include <stdio.h>\nint main(void) { printf("Hello, world!\\n"); return 0; }`,
    cpp: `#include <iostream>\nint main() { std::cout << "Hello, world!\\n"; }`,
    csharp: `using System;\nConsole.WriteLine("Hello, world!");`,
    go: `package main\nimport "fmt"\nfunc main() { fmt.Println("Hello, world!") }`,
    rust: `fn main() { println!("Hello, world!"); }`,
    php: `<?php\necho "Hello, world!\\n";`,
    ruby: `puts "Hello, world!"`,
    swift: `print("Hello, world!")`,
    kotlin: `fun main() { println("Hello, world!") }`,
    sql: `SELECT name, COUNT(*) AS total\nFROM users\nGROUP BY name\nORDER BY total DESC;`,
    bash: `#!/usr/bin/env bash\nset -euo pipefail\necho "Hello, world!"`,
    json: `{\n  "hello": "world",\n  "count": 3,\n  "ok": true\n}`,
    markdown: `# Hello\n\nWrite **bold**, *italic*, and \`code\`.\n\n- one\n- two`,
    lua: `print("Hello, world!")`,
    r: `print("Hello, world!")`,
    dart: `void main() { print('Hello, world!'); }`,
    scala: `@main def hello(): Unit = println("Hello, world!")`,
    haskell: `main :: IO ()\nmain = putStrLn "Hello, world!"`,
    perl: `print "Hello, world!\\n";`,
    yaml: `hello: world\ncount: 3\nok: true`,
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<hello>world</hello>`,
  };

  function diag(line, column, severity, message, fix) {
    return { line, column: column || 1, severity, message, fix: fix || "" };
  }

  /* Strip strings/comments (length-preserving) so bracket checks don't false-positive. */
  function mask(code, lang) {
    let out = "", i = 0, state = null;
    const hashComment = ["python", "ruby", "bash", "r", "perl", "yaml"].includes(lang);
    const dashComment = ["sql", "lua", "haskell"].includes(lang);
    while (i < code.length) {
      const c = code[i], n = code[i + 1] || "";
      if (state === "line") { out += c === "\n" ? "\n" : " "; if (c === "\n") state = null; i++; continue; }
      if (state === "block") {
        if (c === "*" && n === "/") { out += "  "; i += 2; state = null; }
        else { out += c === "\n" ? "\n" : " "; i++; }
        continue;
      }
      if (state) { // inside a quote; state is the quote char
        if (c === "\\") { out += "  "; i += 2; continue; }
        out += c === "\n" ? "\n" : " ";
        if (c === state) state = null;
        if (c === "\n" && state !== "`") state = null;
        i++; continue;
      }
      if (c === "/" && n === "/") { state = "line"; out += "  "; i += 2; continue; }
      if (c === "/" && n === "*") { state = "block"; out += "  "; i += 2; continue; }
      if (hashComment && c === "#") { state = "line"; out += " "; i++; continue; }
      if (dashComment && c === "-" && n === "-") { state = "line"; out += "  "; i += 2; continue; }
      if (c === '"' || c === "'" || c === "`") { state = c; out += " "; i++; continue; }
      out += c; i++;
    }
    return { masked: out, unterminated: state && state !== "line" && state !== "block" ? state : null, unterminatedBlock: state === "block" };
  }

  function diagnose(code, lang) {
    const diags = [];
    const lines = code.split("\n");
    if (!code.trim()) return [diag(1, 1, "warning", "The file is empty.", "Type code, pick an example, or ask the AI to generate it.")];

    if (lang === "json") {
      try { JSON.parse(code); }
      catch (e) {
        const m = /position (\d+)/.exec(e.message);
        let line = 1, col = 1;
        if (m) { const upto = code.slice(0, +m[1]); line = upto.split("\n").length; col = upto.length - upto.lastIndexOf("\n"); }
        diags.push(diag(line, col, "error", "Invalid JSON: " + e.message, "Check commas, double quotes around keys/strings, and no trailing comma."));
      }
      return diags;
    }

    const { masked, unterminated, unterminatedBlock } = mask(code, lang);
    const pairs = { "(": ")", "[": "]", "{": "}" };
    const closers = { ")": "(", "]": "[", "}": "{" };
    const stack = [];
    const mLines = masked.split("\n");
    mLines.forEach((text, li) => {
      for (let ci = 0; ci < text.length; ci++) {
        const c = text[ci];
        if (pairs[c]) stack.push({ c, line: li + 1, col: ci + 1 });
        else if (closers[c]) {
          const top = stack[stack.length - 1];
          if (!top || top.c !== closers[c]) {
            diags.push(diag(li + 1, ci + 1, "error", `Unmatched closing “${c}”.`, `Remove this “${c}” or add its opening “${closers[c]}” before it.`));
          } else stack.pop();
        }
      }
    });
    stack.slice(-5).forEach((s) =>
      diags.push(diag(s.line, s.col, "error", `Unclosed “${s.c}” opened here.`, `Add the matching “${pairs[s.c]}” — often at the end of the block.`)));
    if (unterminated) diags.push(diag(lines.length, 1, "error", `Unterminated string (missing closing ${unterminated}).`, `Close the string with ${unterminated} on the same line.`));
    if (unterminatedBlock) diags.push(diag(lines.length, 1, "error", "Unterminated /* comment.", "Add */ to close the comment."));

    if (lang === "html" || lang === "xml") {
      const voidTags = new Set(["br", "hr", "img", "input", "meta", "link", "source", "area", "base", "col", "embed", "track", "wbr"]);
      const tagStack = [];
      const re = /<\/?([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
      let m;
      while ((m = re.exec(code))) {
        const full = m[0], name = m[1].toLowerCase();
        const line = code.slice(0, m.index).split("\n").length;
        if (full.startsWith("</")) {
          const top = tagStack[tagStack.length - 1];
          if (!top || top.name !== name)
            diags.push(diag(line, 1, "error", `Closing </${name}> does not match ${top ? "<" + top.name + "> from line " + top.line : "any open tag"}.`, `Close tags in reverse order, or fix the tag name.`));
          else tagStack.pop();
        } else if (!full.endsWith("/>") && !voidTags.has(name)) tagStack.push({ name, line });
      }
      tagStack.slice(-5).forEach((t) => diags.push(diag(t.line, 1, "error", `<${t.name}> is never closed.`, `Add </${t.name}> where this section ends.`)));
    }

    if (lang === "python") {
      lines.forEach((text, li) => {
        if (/^\s*(def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(text) && !/:\s*(#.*)?$/.test(text) && !text.trimEnd().endsWith("\\"))
          diags.push(diag(li + 1, text.length, "error", "This Python block header is missing its colon.", "End the line with : and indent the block below it."));
        if (/^\t/.test(text) && lines.some((l) => /^    /.test(l)))
          diags.push(diag(li + 1, 1, "warning", "Tabs mixed with spaces for indentation.", "Use 4 spaces everywhere (the Format button helps)."));
        if (/\bprint\s+[^(]/.test(text) && !/^\s*#/.test(text))
          diags.push(diag(li + 1, text.indexOf("print") + 1, "error", "print needs parentheses in Python 3.", "Write print(...) with the value inside."));
      });
    }

    if (["javascript", "typescript", "java", "c", "cpp", "csharp", "go", "rust", "php", "swift", "kotlin", "dart", "scala"].includes(lang)) {
      lines.forEach((text, li) => {
        const t = text.trim();
        if (/\bconsole\.log\s+[^(\s]/.test(text)) diags.push(diag(li + 1, 1, "error", "console.log needs parentheses.", "Write console.log(value)."));
        if (lang === "javascript" && /[^=!<>]=(?!=)/.test(t) && /^(if|while)\s*\(/.test(t))
          diags.push(diag(li + 1, 1, "warning", "Single = inside a condition assigns instead of comparing.", "Use === to compare, = to assign."));
        if (t.length > 160) diags.push(diag(li + 1, 161, "warning", "Very long line — hard to read and debug.", "Split it, or use Compress only for shipping, not for editing."));
      });
    }

    if (lang === "css") {
      lines.forEach((text, li) => {
        const t = text.trim();
        if (/^[a-z-]+\s*:\s*[^;{}]+$/.test(t) && !t.endsWith(","))
          diags.push(diag(li + 1, text.length, "warning", "CSS declaration may be missing its semicolon.", "End declarations with ; inside a { } block."));
        if (/:\s*#[0-9a-fA-F]{1,2}\b/.test(t) || /:\s*#[0-9a-fA-F]{5}\b/.test(t) || /:\s*#[0-9a-fA-F]{7}\b/.test(t))
          diags.push(diag(li + 1, 1, "error", "Hex colors need 3, 4, 6 or 8 digits.", "Example: #fff, #ffffff, #ffffffcc."));
      });
    }

    if (lang === "sql" && code.trim() && !/;\s*$/.test(code.trim()))
      diags.push(diag(lines.length, 1, "warning", "SQL statement does not end with a semicolon.", "Add ; at the end so tools know where it stops."));

    return diags.sort((a, b) => a.line - b.line || a.column - b.column).slice(0, 60);
  }

  /* Safe-ish minifiers: never touch string contents. */
  function minify(code, lang) {
    const before = code.length;
    let out = code;
    if (lang === "json") { try { out = JSON.stringify(JSON.parse(code)); } catch { /* keep */ } }
    else if (lang === "html" || lang === "xml") {
      out = code.replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim();
    } else if (lang === "css") {
      out = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ")
        .replace(/\s*([{}:;,>])\s*/g, "$1").replace(/;}/g, "}").trim();
    } else if (lang === "python" || lang === "ruby" || lang === "bash") {
      out = code.split("\n").map((l) => l.replace(/\s+$/, ""))
        .filter((l, i, a) => l.trim() !== "" || (a[i - 1] && a[i - 1].trim() !== ""))
        .join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
    } else {
      out = stripComments(code).split("\n").map((l) => l.replace(/\s+$/, ""))
        .filter((l, i, a) => l.trim() !== "" || (a[i - 1] && a[i - 1].trim() !== ""))
        .join("\n").trim() + "\n";
    }
    return { code: out, before, after: out.length, savedPct: before ? Math.round((1 - out.length / before) * 100) : 0 };
  }
  /* Remove // and block comments, never touching string/template contents. */
  function stripComments(code) {
    let out = "", i = 0, state = null;
    while (i < code.length) {
      const c = code[i], n = code[i + 1] || "";
      if (state === "line") { if (c === "\n") { out += c; state = null; } i++; continue; }
      if (state === "block") {
        if (c === "*" && n === "/") { i += 2; state = null; }
        else { if (c === "\n") out += c; i++; }
        continue;
      }
      if (state) {
        out += c;
        if (c === "\\") { out += n; i += 2; continue; }
        if (c === state) state = null;
        if (c === "\n" && state !== "`") state = null;
        i++; continue;
      }
      if (c === "/" && n === "/") { state = "line"; i += 2; continue; }
      if (c === "/" && n === "*") { state = "block"; i += 2; continue; }
      if (c === '"' || c === "'" || c === "`") state = c;
      out += c; i++;
    }
    return out;
  }

  function formatCode(code, lang) {
    if (lang === "json") { try { return JSON.stringify(JSON.parse(code), null, 2); } catch { return code; } }
    if (lang === "python") return code.replace(/\t/g, "    ").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n");
    if (["javascript", "typescript", "css", "java", "c", "cpp", "csharp", "go", "rust", "php", "swift", "kotlin", "dart", "scala"].includes(lang)) {
      let indent = 0; const out = [];
      for (const raw of code.split("\n")) {
        const t = raw.trim();
        if (!t) { out.push(""); continue; }
        if (/^[}\])]/.test(t)) indent = Math.max(0, indent - 1);
        out.push("  ".repeat(indent) + t);
        const opens = (t.match(/[{[(]/g) || []).length, closes = (t.match(/[}\])]/g) || []).length;
        indent = Math.max(0, indent + opens - closes - (/^[}\])]/.test(t) ? 0 : 0));
        if (/^[}\])]/.test(t) && opens > closes) indent += 0;
      }
      return out.join("\n");
    }
    return code.split("\n").map((l) => l.replace(/\s+$/, "")).join("\n");
  }

  const FREE_MODELS = [
    { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (free)" },
    { id: "nvidia/nemotron-3.5-super-vl:free", label: "Nemotron 3.5 Super VL (free)" },
    { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra (free)" },
    { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", label: "Nemotron 3 Nano Omni (free)" },
    { id: "openrouter/free", label: "OpenRouter free router" },
  ];
  function isFreeModel(id) { return id === "openrouter/free" || /:free$/.test(String(id || "")); }

  function aiPrompt(action, ctx) {
    const base = `You are a senior coding assistant inside a local IDE. Target language: ${ctx.langLabel}. ` +
      `Reply with code only in one fenced block unless asked to explain. Never invent APIs; keep it runnable and complete.`;
    const code = ctx.code ? `\n\nCurrent code:\n\`\`\`${ctx.lang}\n${ctx.code.slice(0, 12000)}\n\`\`\`` : "";
    const diagText = ctx.diagnostics && ctx.diagnostics.length
      ? "\n\nDiagnostics:\n" + ctx.diagnostics.map((d) => `Line ${d.line}: ${d.message} Fix hint: ${d.fix}`).join("\n") : "";
    switch (action) {
      case "generate": return `${base}\n\nTask: ${ctx.request}${code}\n\nWrite the complete ${ctx.langLabel} program. Add short comments only where they help a beginner.`;
      case "fix": return `${base}\n\nFix every error below. Return the full corrected file, changing as little else as possible.${code}${diagText}`;
      case "explain": return `Explain this ${ctx.langLabel} code to a beginner, line by line where it matters, then list any bugs you see. No code block needed unless a fix is tiny.${code}${diagText}`;
      case "convert": return `${base}\n\nConvert this ${ctx.fromLabel} code to idiomatic ${ctx.langLabel}, preserving behavior exactly. Return the full converted file.${code}`;
      case "tests": return `${base}\n\nWrite runnable tests for this code using the standard test approach of ${ctx.langLabel}. Cover the happy path and two edge cases.${code}`;
      case "refactor": return `${base}\n\nRefactor for readability and safety without changing behavior. Return the full file.${code}`;
      case "compress": return `${base}\n\nMake this code as short as possible while staying correct and runnable. Return the full compressed file.${code}`;
      default: return `${base}\n\n${ctx.request || ""}${code}${diagText}`;
    }
  }

  function extractCode(text) {
    const m = /```[\w+-]*\n([\s\S]*?)```/.exec(text || "");
    return m ? m[1].replace(/\n$/, "") : (text || "").trim();
  }

  function stats(code) {
    return {
      lines: code ? code.split("\n").length : 0,
      chars: code.length,
      words: code.trim() ? code.trim().split(/\s+/).length : 0,
    };
  }


  /* ---------- snippets: insert-ready building blocks ---------- */
  const SNIPPETS = [
    { id:"html-page", lang:"html", title:"Full HTML page", hint:"doctype, head, body", code:"<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>My page</title>\n</head>\n<body>\n  <h1>Hello</h1>\n  <p>Write something nice.</p>\n</body>\n</html>" },
    { id:"html-button", lang:"html", title:"Button that reacts", hint:"click counter", code:"<button id=\"btn\">Clicked 0 times</button>\n<script>\nlet n = 0;\ndocument.getElementById('btn').onclick = () => {\n  n++;\n  document.getElementById('btn').textContent = 'Clicked ' + n + ' times';\n};\n<\/script>" },
    { id:"html-form", lang:"html", title:"Simple form", hint:"label + input + submit", code:"<form id=\"f\">\n  <label>Your name <input name=\"name\" required></label>\n  <button>Send</button>\n</form>\n<p id=\"out\"></p>\n<script>\ndocument.getElementById('f').onsubmit = (e) => {\n  e.preventDefault();\n  document.getElementById('out').textContent = 'Hello ' + new FormData(e.target).get('name');\n};\n<\/script>" },
    { id:"css-center", lang:"css", title:"Center anything", hint:"grid place-items", code:".center {\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n}" },
    { id:"css-card", lang:"css", title:"Card", hint:"shadow, radius, padding", code:".card {\n  background: white;\n  border-radius: 16px;\n  padding: 20px;\n  box-shadow: 0 10px 30px rgba(0,0,0,.15);\n}" },
    { id:"css-responsive", lang:"css", title:"Responsive breakpoint", hint:"mobile first media query", code:"@media (max-width: 700px) {\n  body { font-size: 16px; }\n  .grid { grid-template-columns: 1fr; }\n}" },
    { id:"js-fetch", lang:"javascript", title:"Fetch JSON from an API", hint:"async/await + error check", code:"async function loadData() {\n  const res = await fetch('https://api.example.com/data');\n  if (!res.ok) throw new Error('HTTP ' + res.status);\n  const data = await res.json();\n  console.log(data);\n  return data;\n}\nloadData().catch(console.error);" },
    { id:"js-loop", lang:"javascript", title:"Loop over a list", hint:"for…of", code:"const items = ['apple', 'banana', 'cherry'];\nfor (const item of items) {\n  console.log(item);\n}" },
    { id:"js-function", lang:"javascript", title:"Function with a return", hint:"reusable block", code:"function add(a, b) {\n  return a + b;\n}\nconsole.log(add(2, 3)); // 5" },
    { id:"js-timer", lang:"javascript", title:"Timer / countdown", hint:"setInterval", code:"let seconds = 10;\nconst timer = setInterval(() => {\n  console.log(seconds);\n  seconds--;\n  if (seconds < 0) { clearInterval(timer); console.log('Done!'); }\n}, 1000);" },
    { id:"js-localstorage", lang:"javascript", title:"Remember data in browser", hint:"localStorage save/load", code:"localStorage.setItem('score', JSON.stringify(42));\nconst score = JSON.parse(localStorage.getItem('score') || '0');\nconsole.log(score);" },
    { id:"py-function", lang:"python", title:"Function", hint:"def + return", code:"def greet(name):\n    return f\"Hello, {name}!\"\n\nprint(greet(\"world\"))" },
    { id:"py-loop", lang:"python", title:"Loop with enumerate", hint:"index + value", code:"fruits = [\"apple\", \"banana\", \"cherry\"]\nfor i, fruit in enumerate(fruits, start=1):\n    print(i, fruit)" },
    { id:"py-if", lang:"python", title:"If / elif / else", hint:"conditions", code:"score = 85\nif score >= 90:\n    print(\"Excellent\")\nelif score >= 50:\n    print(\"Passed\")\nelse:\n    print(\"Try again\")" },
    { id:"py-file", lang:"python", title:"Read a text file", hint:"with open, utf-8", code:"with open(\"notes.txt\", encoding=\"utf-8\") as f:\n    text = f.read()\nprint(text)" },
    { id:"py-class", lang:"python", title:"Small class", hint:"__init__ + method", code:"class Dog:\n    def __init__(self, name):\n        self.name = name\n\n    def bark(self):\n        return f\"{self.name} says woof!\"\n\nprint(Dog(\"Rex\").bark())" },
    { id:"sql-select", lang:"sql", title:"Select with filter", hint:"WHERE + ORDER BY + LIMIT", code:"SELECT id, name, created_at\nFROM users\nWHERE active = 1\nORDER BY created_at DESC\nLIMIT 20;" },
    { id:"bash-loop", lang:"bash", title:"Loop over files", hint:"for in *.txt", code:"for f in *.txt; do\n  echo \"File: $f\"\ndone" },
    { id:"md-table", lang:"markdown", title:"Table", hint:"columns and rows", code:"| Name | Score |\n| --- | --- |\n| Ada | 10 |\n| Grace | 9 |" },
    { id:"generic-todo", lang:"*", title:"TODO comment", hint:"mark work to finish", code:"TODO: describe what to finish here" },
  ];
  function snippetsFor(lang, query) {
    const q = String(query || "").trim().toLowerCase();
    return SNIPPETS.filter((s) => (s.lang === lang || s.lang === "*") &&
      (!q || (s.title + " " + s.hint + " " + s.id).toLowerCase().includes(q)));
  }

  /* ---------- find & replace (pure) ---------- */
  function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function findAll(code, query, opts) {
    opts = opts || {};
    if (!query) return [];
    let re;
    try {
      const src = opts.regex ? query : escapeRegExp(query);
      re = new RegExp(opts.wholeWord ? `\\b(?:${src})\\b` : src, opts.caseSensitive ? "g" : "gi");
    } catch { return []; }
    const out = []; let m;
    while ((m = re.exec(code)) && out.length < 5000) {
      if (m[0] === "") { re.lastIndex++; continue; }
      const upto = code.slice(0, m.index);
      out.push({ index: m.index, length: m[0].length, text: m[0],
        line: upto.split("\n").length, column: upto.length - upto.lastIndexOf("\n") });
    }
    return out;
  }
  function replaceAll(code, query, replacement, opts) {
    const hits = findAll(code, query, opts);
    let out = code;
    for (let i = hits.length - 1; i >= 0; i--)
      out = out.slice(0, hits[i].index) + replacement + out.slice(hits[i].index + hits[i].length);
    return { code: out, count: hits.length };
  }

  /* ---------- editing helpers (pure, selection-aware) ---------- */
  const LINE_COMMENT = { javascript:"//", typescript:"//", java:"//", c:"//", cpp:"//", csharp:"//",
    go:"//", rust:"//", php:"//", swift:"//", kotlin:"//", dart:"//", scala:"//",
    python:"#", ruby:"#", bash:"#", r:"#", perl:"#", yaml:"#", sql:"--", lua:"--", haskell:"--" };
  function lineRange(code, start, end) {
    const ls = code.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    let le = code.indexOf("\n", end); if (le === -1) le = code.length;
    return { ls, le };
  }
  function toggleComment(code, start, end, lang) {
    const marker = LINE_COMMENT[lang];
    if (!marker) return { code, start, end, changed: false };
    const { ls, le } = lineRange(code, start, Math.max(start, end - (end > start ? 1 : 0)));
    const block = code.slice(ls, le);
    const lines = block.split("\n");
    const nonEmpty = lines.filter((l) => l.trim());
    const allCommented = nonEmpty.length > 0 && nonEmpty.every((l) => l.trimStart().startsWith(marker));
    const next = lines.map((l) => {
      if (!l.trim()) return l;
      if (allCommented) return l.replace(new RegExp("^(\\s*)" + escapeRegExp(marker) + " ?"), "$1");
      const indent = /^(\s*)/.exec(l)[1];
      return indent + marker + " " + l.slice(indent.length);
    }).join("\n");
    return { code: code.slice(0, ls) + next + code.slice(le),
      start: ls, end: ls + next.length, changed: true };
  }
  function duplicateLine(code, pos) {
    const { ls, le } = lineRange(code, pos, pos);
    const line = code.slice(ls, le);
    const insertAt = le < code.length ? le + 1 : le;
    const text = le < code.length ? line + "\n" : "\n" + line;
    return { code: code.slice(0, insertAt) + text + code.slice(insertAt),
      pos: pos + text.length };
  }
  function moveLine(code, pos, dir) {
    const lines = code.split("\n");
    const upto = code.slice(0, pos);
    const idx = upto.split("\n").length - 1;
    const target = idx + dir;
    if (target < 0 || target >= lines.length) return { code, pos, changed: false };
    const col = pos - (upto.lastIndexOf("\n") + 1);
    [lines[idx], lines[target]] = [lines[target], lines[idx]];
    let newPos = col;
    for (let i = 0; i < target; i++) newPos += lines[i].length + 1;
    return { code: lines.join("\n"), pos: newPos, changed: true };
  }

  /* ---------- outline: jump to functions / headings ---------- */
  function outline(code, lang) {
    const out = [];
    code.split("\n").forEach((text, i) => {
      let m = null, kind = "";
      if ((m = /^\s*(?:async\s+)?function\s+([\w$]+)/.exec(text)) ||
          (m = /^\s*(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?\(/.exec(text))) kind = "function";
      else if ((m = /^\s*def\s+(\w+)/.exec(text))) kind = "function";
      else if ((m = /^\s*class\s+(\w+)/.exec(text))) kind = "class";
      else if ((m = /^\s*fn\s+(\w+)/.exec(text)) || (m = /^\s*func\s+(?:\([^)]*\)\s*)?(\w+)/.exec(text))) kind = "function";
      else if (lang === "markdown" && (m = /^(#{1,6})\s+(.+)/.exec(text))) { kind = "heading"; m = [m[0], m[2]]; }
      else if ((lang === "html" || lang === "xml") && (m = /<h([1-6])[^>]*>([^<]+)/i.exec(text))) { kind = "heading"; m = [m[0], m[2].trim()]; }
      else if (lang === "css" && (m = /^([.#]?[\w-]+(?:\s*,\s*[.#]?[\w-]+)*)\s*\{/.exec(text.trim()))) kind = "rule";
      if (m && m[1]) out.push({ name: m[1], kind, line: i + 1 });
    });
    return out.slice(0, 200);
  }

  /* ---------- undo history + version snapshots (pure) ---------- */
  function createHistory(limit) { return { limit: limit || 100, stack: [], index: -1 }; }
  function historyPush(h, value) {
    if (h.stack[h.index] === value) return h;
    h.stack = h.stack.slice(0, h.index + 1);
    h.stack.push(value);
    if (h.stack.length > h.limit) h.stack.shift();
    h.index = h.stack.length - 1;
    return h;
  }
  function historyUndo(h) { if (h.index > 0) h.index--; return h.stack[h.index]; }
  function historyRedo(h) { if (h.index < h.stack.length - 1) h.index++; return h.stack[h.index]; }
  function addSnapshot(list, snap, limit) {
    const out = (list || []).filter((s) => !(s.name === snap.name && s.code === snap.code));
    out.unshift(snap);
    return out.slice(0, limit || 20);
  }

  /* ---------- command palette fuzzy search ---------- */
  function fuzzyScore(query, text) {
    const q = String(query || "").toLowerCase(), t = String(text || "").toLowerCase();
    if (!q) return 1;
    let qi = 0, score = 0, streak = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
      if (t[i] === q[qi]) { qi++; streak++; score += 2 + streak; if (i === 0 || /[\s\-_/]/.test(t[i - 1])) score += 5; }
      else streak = 0;
    }
    return qi === q.length ? score : 0;
  }
  function searchCommands(commands, query) {
    return commands.map((c) => ({ c, s: fuzzyScore(query, c.title + " " + (c.hint || "")) }))
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.c);
  }

  /* ---------- themes + share link ---------- */
  const THEMES = [
    { id: "midnight", label: "Midnight (dark)" },
    { id: "ocean", label: "Ocean (dark blue)" },
    { id: "forest", label: "Forest (dark green)" },
    { id: "sunset", label: "Sunset (dark warm)" },
    { id: "daylight", label: "Daylight (light)" },
    { id: "contrast", label: "High contrast" },
  ];
  function encodeShare(lang, code) {
    const raw = JSON.stringify({ lang, code });
    const b64 = typeof Buffer !== "undefined"
      ? Buffer.from(raw, "utf8").toString("base64")
      : btoa(unescape(encodeURIComponent(raw)));
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeShare(text) {
    try {
      const b64 = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
      const raw = typeof Buffer !== "undefined"
        ? Buffer.from(b64, "base64").toString("utf8")
        : decodeURIComponent(escape(atob(b64)));
      const obj = JSON.parse(raw);
      if (!obj || typeof obj.code !== "string" || !langById[obj.lang]) return null;
      return { lang: obj.lang, code: obj.code.slice(0, 200000) };
    } catch { return null; }
  }

  return { LANGUAGES, langById, TEMPLATES, diagnose, minify, formatCode, FREE_MODELS, isFreeModel, aiPrompt, extractCode, stats,
    SNIPPETS, snippetsFor, findAll, replaceAll, toggleComment, duplicateLine, moveLine, outline,
    createHistory, historyPush, historyUndo, historyRedo, addSnapshot, fuzzyScore, searchCommands,
    THEMES, encodeShare, decodeShare };
});
