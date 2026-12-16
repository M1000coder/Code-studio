/* Code Studio UI. MIT. No key or code is stored server-side. */
"use strict";
const $ = (id) => document.getElementById(id);
const editor = $("editor"), highlightCode = $("highlightCode"), highlight = $("highlight"), gutter = $("gutter");

let files = loadFiles();
let active = 0;
let diagnostics = [];
let debounce = null;

function loadFiles() {
  try {
    const raw = localStorage.getItem("code-studio-files");
    if (raw) { const f = JSON.parse(raw); if (Array.isArray(f) && f.length) return f; }
  } catch { /* fresh start */ }
  return [{ name: "index.html", lang: "html", code: CS.TEMPLATES.html }];
}
function save() {
  files[active].code = editor.value;
  try { localStorage.setItem("code-studio-files", JSON.stringify(files)); $("statSaved").textContent = "Autosaved locally ✓"; }
  catch { $("statSaved").textContent = "Autosave unavailable in this browser"; }
}
const file = () => files[active];
const langLabel = (id) => (CS.langById[id] || {}).label || id;
let toastTimer = null;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 3200);
}

/* ---------- selects ---------- */
for (const l of CS.LANGUAGES) {
  $("langSelect").append(new Option(l.label, l.id));
  $("convertSelect").append(new Option(l.label, l.id));
}
for (const m of CS.FREE_MODELS) $("aiModel").append(new Option(m.label, m.id));
$("convertSelect").value = "python";
for (const t of CS.THEMES) $("themeSelect").append(new Option(t.label, t.id));

/* ---------- tabs ---------- */
function renderTabs() {
  const tabs = $("tabs"); tabs.innerHTML = "";
  files.forEach((f, i) => {
    const b = document.createElement("button");
    b.className = "tab" + (i === active ? " active" : "");
    b.textContent = f.name;
    const x = document.createElement("span"); x.className = "x"; x.textContent = "✕"; x.title = "Close file";
    x.onclick = (e) => { e.stopPropagation(); if (files.length > 1) { files.splice(i, 1); active = Math.max(0, active - (i <= active ? 1 : 0)); openFile(active); } };
    b.append(x);
    b.onclick = () => openFile(i);
    b.ondblclick = () => { const n = prompt("File name", f.name); if (n) { f.name = n; renderTabs(); save(); } };
    tabs.append(b);
  });
  const add = document.createElement("button");
  add.className = "tab add"; add.textContent = "+ New file";
  add.onclick = () => {
    const lang = $("langSelect").value;
    files.push({ name: "untitled." + CS.langById[lang].ext, lang, code: CS.TEMPLATES[lang] || "" });
    openFile(files.length - 1);
  };
  tabs.append(add);
}
function openFile(i) {
  files[active].code = editor.value;
  active = i;
  editor.value = file().code;
  $("langSelect").value = file().lang;
  renderTabs(); refresh(); save();
}

/* ---------- highlighting + diagnostics ---------- */
const KEYWORDS = /\b(const|let|var|function|return|if|else|for|while|class|import|from|export|new|await|async|def|print|public|static|void|int|fn|func|package|using|echo|puts|SELECT|FROM|WHERE|GROUP|ORDER|BY|true|false|null|None|True|False|this|self)\b/g;
function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function highlightLine(text) {
  // Tokenize crudely but safely: comments, strings, numbers, keywords.
  const re = /(\/\/.*$|#.*$|--.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d+(?:\.\d+)?)\b/g;
  let out = "", last = 0, m;
  while ((m = re.exec(text))) {
    out += esc(text.slice(last, m.index)).replace(KEYWORDS, '<span class="tok-kw">$1</span>');
    const cls = m[1] ? "tok-com" : m[2] ? "tok-str" : "tok-num";
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  out += esc(text.slice(last)).replace(KEYWORDS, '<span class="tok-kw">$1</span>');
  return out || " ";
}

async function serverDiagnose(code, lang) {
  if (lang !== "python" && lang !== "json") return [];
  try {
    const r = await fetch("/api/diagnose", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, lang }) });
    if (!r.ok) return [];
    return (await r.json()).diagnostics || [];
  } catch { return []; } // opened as a plain file: local checks still run
}

async function refresh() {
  const code = editor.value, lang = file().lang;
  diagnostics = CS.diagnose(code, lang);
  const extra = await serverDiagnose(code, lang);
  for (const d of extra) if (!diagnostics.some((x) => x.line === d.line && x.message === d.message)) diagnostics.push(d);
  diagnostics.sort((a, b) => a.line - b.line);

  const byLine = new Map();
  for (const d of diagnostics) if (!byLine.has(d.line) || d.severity === "error") byLine.set(d.line, d.severity);
  const lines = code.split("\n");
  highlightCode.innerHTML = lines.map((text, i) => {
    const sev = byLine.get(i + 1);
    const cls = sev === "error" ? "line-error" : sev === "warning" ? "line-warning" : "";
    return `<span class="${cls}">${highlightLine(text)}</span>`;
  }).join("\n") + "\n";
  gutter.innerHTML = lines.map((_, i) => {
    const sev = byLine.get(i + 1);
    return sev ? `<span class="${sev === "error" ? "err" : "warn"}-line">${i + 1}</span>` : String(i + 1);
  }).join("<br>");
  syncScroll();

  const errors = diagnostics.filter((d) => d.severity === "error").length;
  const warns = diagnostics.length - errors;
  $("probCount").textContent = diagnostics.length;
  const st = CS.stats(code);
  $("statLang").textContent = langLabel(lang);
  $("statSize").textContent = `${st.lines} lines · ${st.chars} chars`;
  const sd = $("statDiag");
  sd.textContent = diagnostics.length ? `✕ ${errors} error(s) · ⚠ ${warns} warning(s)` : "✓ No problems found";
  sd.className = errors ? "bad" : "good";

  renderAnswers(); renderProblems(); renderOutline(); renderSnippets();
}
function renderAnswers() {
  const box = $("inlineAnswers");
  if (!$("chkInline").checked) { box.innerHTML = ""; return; }
  if (!diagnostics.length) { box.innerHTML = `<div class="all-good">✓ No errors detected. Press ▶ Run / Preview to see it work.</div>`; return; }
  box.innerHTML = "";
  for (const d of diagnostics.slice(0, 12)) {
    const div = document.createElement("div");
    div.className = "answer" + (d.severity === "warning" ? " warning" : "");
    div.innerHTML = `<b>Line ${d.line}</b> — ${esc(d.message)}` +
      (d.fix ? ` <span class="fix">Answer: ${esc(d.fix)}</span>` : "");
    const go = document.createElement("button"); go.textContent = "Go to line";
    go.onclick = () => gotoLine(d.line);
    div.append(go);
    box.append(div);
  }
}
function renderProblems() {
  const box = $("problemsList");
  if (!diagnostics.length) { box.innerHTML = `<p class="hint">✓ Nothing here. Clean code.</p>`; return; }
  box.innerHTML = "";
  for (const d of diagnostics) {
    const div = document.createElement("button"); div.className = "problem";
    div.innerHTML = `<span class="sev-${d.severity}">${d.severity === "error" ? "✕ Error" : "⚠ Warning"}</span>
      · line ${d.line}, col ${d.column}<br>${esc(d.message)}` +
      (d.fix ? `<br><span style="color:var(--ok)">Answer: ${esc(d.fix)}</span>` : "");
    div.onclick = () => gotoLine(d.line);
    box.append(div);
  }
}
function gotoLine(n) {
  const lines = editor.value.split("\n");
  let pos = 0; for (let i = 0; i < n - 1 && i < lines.length; i++) pos += lines[i].length + 1;
  editor.focus(); editor.setSelectionRange(pos, pos + (lines[n - 1] || "").length);
  editor.scrollTop = Math.max(0, (n - 4) * lineHeight()); syncScroll();
}
function lineHeight() { return parseFloat(getComputedStyle(editor).fontSize) * 1.55; }
function syncScroll() {
  highlight.scrollTop = editor.scrollTop; highlight.scrollLeft = editor.scrollLeft;
  gutter.scrollTop = editor.scrollTop;
  gutter.style.transform = `translateY(${-editor.scrollTop}px)`;
}
editor.addEventListener("scroll", syncScroll);
let historyTimer = null;
editor.addEventListener("input", () => {
  clearTimeout(debounce); debounce = setTimeout(() => { refresh(); save(); }, 250);
  clearTimeout(historyTimer); historyTimer = setTimeout(() => CS.historyPush(undoHist, editor.value), 700);
});
editor.addEventListener("keyup", updatePos); editor.addEventListener("click", updatePos);
function updatePos() {
  const upto = editor.value.slice(0, editor.selectionStart);
  const line = upto.split("\n").length;
  $("statPos").textContent = `Ln ${line}, Col ${upto.length - upto.lastIndexOf("\n")}`;
  [...highlightCode.children].forEach((el, i) => el.classList.toggle("line-current", i === line - 1));
}
const AUTO_CLOSE = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
function setCode(code, start, end) {
  editor.value = code;
  if (start !== undefined) editor.setSelectionRange(start, end === undefined ? start : end);
  CS.historyPush(undoHist, code);
  refresh(); save(); syncScroll();
}
editor.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); doUndo(e.shiftKey); return; }
  if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); doUndo(true); return; }
  if (mod && e.key === "/") {
    e.preventDefault();
    const r = CS.toggleComment(editor.value, editor.selectionStart, editor.selectionEnd, file().lang);
    if (r.changed) setCode(r.code, r.start, r.end); else toast("No line-comment syntax for " + langLabel(file().lang) + ".");
    return;
  }
  if (mod && e.key.toLowerCase() === "d") {
    e.preventDefault();
    const r = CS.duplicateLine(editor.value, editor.selectionStart);
    setCode(r.code, r.pos); return;
  }
  if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    e.preventDefault();
    const r = CS.moveLine(editor.value, editor.selectionStart, e.key === "ArrowUp" ? -1 : 1);
    if (r.changed) setCode(r.code, r.pos);
    return;
  }
  if (AUTO_CLOSE[e.key] && !mod && !e.altKey) {
    const s0 = editor.selectionStart, e0 = editor.selectionEnd;
    const selected = editor.value.slice(s0, e0);
    // Typing a closer over an existing auto-closed one just steps over it.
    if (!selected && editor.value[s0] === e.key && ")]}".includes(e.key)) {
      e.preventDefault(); editor.setSelectionRange(s0 + 1, s0 + 1); return;
    }
    if (selected || "([{".includes(e.key)) {
      e.preventDefault();
      editor.setRangeText(e.key + selected + AUTO_CLOSE[e.key], s0, e0, "end");
      editor.setSelectionRange(s0 + 1, s0 + 1 + selected.length);
      editor.dispatchEvent(new Event("input")); return;
    }
  }
  if (e.key === "Enter" && !mod) {
    const s0 = editor.selectionStart;
    const before = editor.value.slice(0, s0);
    const lineStart = before.lastIndexOf("\n") + 1;
    const indent = /^(\s*)/.exec(before.slice(lineStart))[1];
    const extra = /[{[(]\s*$/.test(before) || /:\s*$/.test(before.trimEnd()) && file().lang === "python" ? "  " : "";
    if (indent || extra) {
      e.preventDefault();
      editor.setRangeText("\n" + indent + extra, s0, editor.selectionEnd, "end");
      editor.dispatchEvent(new Event("input")); return;
    }
  }
  if (e.key === "Tab") {
    e.preventDefault();
    const s = editor.selectionStart;
    editor.setRangeText("  ", s, editor.selectionEnd, "end");
    editor.dispatchEvent(new Event("input"));
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); runPreview(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); download(); }
});

/* ---------- language / files ---------- */
$("langSelect").onchange = () => {
  file().lang = $("langSelect").value;
  file().name = file().name.replace(/\.[^.]+$/, "") + "." + CS.langById[file().lang].ext;
  renderTabs(); refresh(); save();
};
$("btnExample").onclick = () => { editor.value = CS.TEMPLATES[file().lang] || ""; refresh(); save(); runPreview(); };
$("btnOpen").onclick = () => $("fileInput").click();
$("fileInput").onchange = async () => {
  const f = $("fileInput").files[0]; if (!f) return;
  const text = await f.text();
  const ext = f.name.split(".").pop().toLowerCase();
  const lang = (CS.LANGUAGES.find((l) => l.ext === ext) || {}).id || "markdown";
  files.push({ name: f.name, lang, code: text }); openFile(files.length - 1);
};
function download() {
  files[active].code = editor.value;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([editor.value], { type: "text/plain" }));
  a.download = file().name; a.click(); URL.revokeObjectURL(a.href);
}
$("btnDownload").onclick = download;
$("btnShare").onclick = async () => { await navigator.clipboard.writeText(editor.value); toast("Code copied ✓"); };
$("btnShareLink").onclick = async () => {
  const url = location.origin + location.pathname + "#s=" + CS.encodeShare(file().lang, editor.value);
  try { await navigator.clipboard.writeText(url); toast("Share link copied 🔗 Anyone opening it sees this exact code."); }
  catch { prompt("Copy your share link:", url); }
};
$("chkInline").onchange = renderAnswers;
$("chkPreview").onchange = () => {
  $("sidePane").classList.toggle("hidden", !$("chkPreview").checked);
  $("layout").classList.toggle("no-preview", !$("chkPreview").checked);
};

/* ---------- side tabs ---------- */
document.querySelectorAll(".side-tab").forEach((b) => b.onclick = () => showSide(b.dataset.side));
const SIDE_TABS = ["preview", "ai", "snippets", "outline", "history", "problems", "console"];
function showSide(name) {
  document.querySelectorAll(".side-tab").forEach((b) => {
    const on = b.dataset.side === name;
    b.classList.toggle("active", on); b.setAttribute("aria-selected", on ? "true" : "false");
  });
  for (const n of SIDE_TABS) $("side-" + n).classList.toggle("hidden", n !== name);
  if (window.innerWidth <= 900) setMobile("side", name);
  if (name === "history") renderHistory();
  if (name === "snippets") renderSnippets();
  if (name === "outline") renderOutline();
}
function setMobile(pane, sideName) {
  document.body.dataset.mobile = pane;
  document.querySelectorAll("#mobileNav button").forEach((b) =>
    b.classList.toggle("active", pane === "code" ? b.dataset.mobile === "code" : b.dataset.mobile === sideName));
}
document.querySelectorAll("#mobileNav button").forEach((b) => b.onclick = () => {
  if (b.dataset.mobile === "code") setMobile("code");
  else { if (!$("chkPreview").checked) { $("chkPreview").checked = true; $("chkPreview").onchange(); } showSide(b.dataset.mobile); }
});
$("btnSnippets").onclick = () => { showSide("snippets"); $("snippetSearch").focus(); };
$("btnPreviewFull").onclick = () => $("btnFullscreen").click();

/* ---------- preview / run ---------- */
function logConsole(text) { $("consoleOut").textContent += text + "\n"; }
$("btnClearConsole").onclick = () => $("consoleOut").textContent = "";
window.addEventListener("message", (e) => {
  if (e.data && e.data.pcsConsole) logConsole(e.data.pcsConsole);
});
function previewDocument() {
  const lang = file().lang, code = editor.value;
  const hook = `<script>
    const send=(t)=>parent.postMessage({pcsConsole:t},"*");
    for (const k of ["log","info","warn","error"]) { const o=console[k].bind(console);
      console[k]=(...a)=>{ send(k.toUpperCase()+": "+a.map(x=>{try{return typeof x==="object"?JSON.stringify(x):String(x)}catch{return String(x)}}).join(" ")); o(...a); }; }
    window.onerror=(m,s,l)=>send("ERROR line "+l+": "+m);
  <\/script>`;
  if (lang === "html") return code.includes("</body>") ? code.replace("</body>", hook + "</body>") : code + hook;
  if (lang === "css") return `<!DOCTYPE html><style>${code}</style><body><h1>Heading</h1><p>Paragraph with a <a href="#">link</a>.</p><button>Button</button><div class="card">.card</div>${hook}</body>`;
  if (lang === "javascript") return `<!DOCTYPE html><body style="font-family:system-ui;background:#0b1020;color:#fff;padding:24px">
    <h2>JavaScript running…</h2><p>Open the Console tab for output. DOM is available: document.body, etc.</p>${hook}
    <script>try{\n${code}\n}catch(e){console.error(e.message)}<\/script></body>`;
  if (lang === "json") {
    let pretty; try { pretty = JSON.stringify(JSON.parse(code), null, 2); } catch (e) { pretty = "Invalid JSON: " + e.message; }
    return `<!DOCTYPE html><body style="font-family:ui-monospace;background:#0b1020;color:#9ece6a;padding:24px"><pre>${esc(pretty)}</pre></body>`;
  }
  if (lang === "markdown") {
    const html = esc(code)
      .replace(/^### (.*)$/gm, "<h3>$1</h3>").replace(/^## (.*)$/gm, "<h2>$1</h2>").replace(/^# (.*)$/gm, "<h1>$1</h1>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>").replace(/^- (.*)$/gm, "<li>$1</li>")
      .replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>");
    return `<!DOCTYPE html><body style="font-family:system-ui;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6"><p>${html}</p></body>`;
  }
  if (lang === "xml") return code;
  return null;
}
function runPreview() {
  const lang = file().lang;
  const doc = previewDocument();
  if (doc !== null) {
    $("previewKind").textContent = `${langLabel(lang)} preview — sandboxed iframe, no access to this page.`;
    $("preview").srcdoc = doc;
    showSide("preview");
  } else {
    $("previewKind").textContent = `${langLabel(lang)} is checked here, not executed (safe by design). Use AI fix / convert, or run it with its own toolchain.`;
    $("preview").srcdoc = `<!DOCTYPE html><body style="font-family:system-ui;background:#0b1020;color:#eef1ff;padding:28px;line-height:1.6">
      <h2>${esc(langLabel(lang))} — diagnostics mode</h2>
      <p>Errors are underlined in red in the editor, with the answer under each line.
      For a visual result, convert to HTML/JavaScript, or ask the AI to generate a web version.</p></body>`;
    showSide(diagnostics.length ? "problems" : "preview");
  }
  logConsole(`— Run ${file().name} (${langLabel(lang)}) —`);
}
$("btnRun").onclick = runPreview;
$("btnRefresh").onclick = runPreview;
$("btnFullscreen").onclick = () => {
  showSide("preview");
  const wrap = $("previewWrap");
  if (document.fullscreenElement) document.exitFullscreen();
  else if (wrap.requestFullscreen) wrap.requestFullscreen();
};

/* ---------- format / compress / local fix ---------- */
$("btnFormat").onclick = () => { editor.value = CS.formatCode(editor.value, file().lang); refresh(); save(); };
$("btnCompress").onclick = () => {
  const r = CS.minify(editor.value, file().lang);
  editor.value = r.code; refresh(); save();
  logConsole(`Compressed: ${r.before} → ${r.after} chars (${r.savedPct}% smaller). Keep a readable copy before shipping minified code.`);
  toast(`Compressed ${r.before} → ${r.after} chars (${r.savedPct}% smaller). Undo: Ctrl/⌘+Z`);
  showSide("console");
};
$("btnFix").onclick = () => {
  // Honest local fixes only: trailing spaces, final newline, obvious missing closers at EOF.
  let code = editor.value.split("\n").map((l) => l.replace(/\s+$/, "")).join("\n");
  const unclosed = diagnostics.filter((d) => /Unclosed/.test(d.message));
  const closers = { "(": ")", "[": "]", "{": "}" };
  for (const d of unclosed.reverse()) {
    const ch = /“(.)”/.exec(d.message);
    if (ch) code += closers[ch[1]];
  }
  if (!code.endsWith("\n")) code += "\n";
  editor.value = code; refresh(); save();
  logConsole(diagnostics.length
    ? "Local fix applied what it safely could. Remaining problems are listed with answers — or press AI fix."
    : "Nothing to fix locally. For deeper fixes, use AI fix with a free model.");
};

/* ---------- AI (free models only, user's own key, session memory) ---------- */
function aiContext(action, extra) {
  return Object.assign({
    lang: file().lang, langLabel: langLabel(file().lang), code: editor.value,
    diagnostics, request: $("aiRequest").value.trim(),
  }, extra || {});
}
async function callAI(prompt, temperature) {
  const key = $("aiKey").value.trim();
  const model = $("aiModel").value;
  if (!CS.isFreeModel(model)) throw new Error("Refused: only free models (ID ending in :free) are allowed here.");
  if (!key) throw new Error("No API key. Paste a free OpenRouter key, or use the offline starter proposals.");
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, temperature: temperature ?? 0.4,
      messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) throw new Error(`AI request failed (${r.status}). Free models are rate-limited (about 20/min, 50/day) — wait and retry.`);
  const data = await r.json();
  return data.choices?.[0]?.message?.content || "";
}
function showProposals(list, applyLabel) {
  const box = $("proposals"); box.innerHTML = "";
  list.forEach((p, i) => {
    const div = document.createElement("div"); div.className = "proposal";
    const h = document.createElement("h4"); h.textContent = p.title || `Proposal ${i + 1}`;
    const pre = document.createElement("pre"); pre.textContent = p.code.slice(0, 4000);
    const apply = document.createElement("button"); apply.className = "primary"; apply.textContent = applyLabel || "Use this code";
    apply.onclick = () => {
      if (p.lang && p.lang !== file().lang) { file().lang = p.lang; $("langSelect").value = p.lang;
        file().name = file().name.replace(/\.[^.]+$/, "") + "." + CS.langById[p.lang].ext; renderTabs(); }
      editor.value = p.code; refresh(); save(); runPreview();
    };
    div.append(h, pre, apply); box.append(div);
  });
}
function offlineProposals(action, ctx) {
  const lang = ctx.lang;
  if (action === "generate") {
    const starter = CS.TEMPLATES[lang] || "";
    return [
      { title: "Offline starter (no AI key)", code: starter },
      { title: "Offline starter + TODO plan", code: (CS.langById[lang].comment.startsWith("//") ? "// " : CS.langById[lang].comment.startsWith("#") ? "# " : "")
        + "Plan: " + (ctx.request || "describe the goal") + "\n" + starter },
    ];
  }
  return [{ title: "Offline note", code: "This action needs the free AI (paste a free OpenRouter key above). " +
    "Local diagnostics, format, compress and preview already work without any key." }];
}
async function aiAction(action, extra, proposals) {
  showSide("ai");
  const ctx = aiContext(action, extra);
  const status = $("aiStatus");
  if (!$("aiKey").value.trim()) {
    status.textContent = "No key — showing offline proposals. Add a free key for real generation.";
    showProposals(offlineProposals(action, ctx));
    return;
  }
  status.textContent = "Asking the free model… (free tier can be slow)";
  try {
    if (proposals) {
      const styles = ["Clean and beginner-friendly, with short comments.",
        "Shortest correct version.", "Robust version with input checks and error handling."];
      const results = [];
      for (let i = 0; i < styles.length; i++) {
        const text = await callAI(CS.aiPrompt(action, ctx) + "\n\nStyle: " + styles[i], [0.3, 0.6, 0.9][i]);
        results.push({ title: `Proposal ${i + 1} — ${styles[i].split(",")[0]}`, code: CS.extractCode(text), lang: ctx.lang });
        showProposals(results);
      }
      status.textContent = "3 proposals ready. Pick one — nothing is applied until you click.";
    } else if (action === "explain") {
      const text = await callAI(CS.aiPrompt(action, ctx), 0.3);
      showProposals([{ title: "Explanation", code: text }], "Copy explanation");
      status.textContent = "Explanation ready.";
    } else {
      const text = await callAI(CS.aiPrompt(action, ctx), 0.3);
      showProposals([{ title: langLabel(ctx.lang) + " result", code: CS.extractCode(text), lang: ctx.lang }]);
      status.textContent = "Done. Review before applying — AI code can be wrong.";
    }
  } catch (e) {
    status.textContent = e.message;
    showProposals(offlineProposals(action, ctx));
  }
}
$("btnGenerate").onclick = () => {
  if (!$("aiRequest").value.trim() && $("aiKey").value.trim()) { $("aiStatus").textContent = "Describe what to generate first."; showSide("ai"); return; }
  aiAction("generate", null, true);
};
$("btnExplain").onclick = () => aiAction("explain");
$("btnAiFix").onclick = () => aiAction("fix");
$("btnTests").onclick = () => aiAction("tests");
$("btnRefactor").onclick = () => aiAction("refactor");
$("btnConvert").onclick = () => {
  const target = $("convertSelect").value;
  if (target === file().lang) { logConsole("Already in " + langLabel(target) + "."); showSide("console"); return; }
  aiAction("convert", { lang: target, langLabel: langLabel(target), fromLabel: langLabel(file().lang) });
};


/* ---------- settings: theme, font size, beginner mode, welcome ---------- */
const settings = (() => {
  try { return Object.assign({ theme: "midnight", font: 14, beginner: true, welcomed: false },
    JSON.parse(localStorage.getItem("code-studio-settings") || "{}")); }
  catch { return { theme: "midnight", font: 14, beginner: true, welcomed: false }; }
})();
function saveSettings() {
  try { localStorage.setItem("code-studio-settings", JSON.stringify(settings)); } catch { /* private mode */ }
}
function applySettings() {
  document.documentElement.dataset.theme = CS.THEMES.some((t) => t.id === settings.theme) ? settings.theme : "midnight";
  $("themeSelect").value = document.documentElement.dataset.theme;
  document.documentElement.style.setProperty("--code-size", settings.font + "px");
  document.body.classList.toggle("beginner", !!settings.beginner);
  $("chkBeginner").checked = !!settings.beginner;
  $("welcome").classList.toggle("hidden", settings.welcomed || !settings.beginner);
}
$("themeSelect").onchange = () => { settings.theme = $("themeSelect").value; applySettings(); saveSettings(); toast("Theme: " + $("themeSelect").selectedOptions[0].textContent); };
$("btnFontUp").onclick = () => { settings.font = Math.min(22, settings.font + 1); applySettings(); saveSettings(); };
$("btnFontDown").onclick = () => { settings.font = Math.max(11, settings.font - 1); applySettings(); saveSettings(); };
$("chkBeginner").onchange = () => { settings.beginner = $("chkBeginner").checked; applySettings(); saveSettings(); };
$("btnWelcomeClose").onclick = () => { settings.welcomed = true; applySettings(); saveSettings(); };
$("btnZen").onclick = () => {
  const on = document.body.classList.toggle("zen");
  $("btnZen").textContent = on ? "🧘 Exit focus" : "🧘 Focus";
  editor.focus();
};

/* ---------- undo / redo ---------- */
const undoHist = CS.createHistory(120);
function doUndo(redo) {
  const value = redo ? CS.historyRedo(undoHist) : CS.historyUndo(undoHist);
  if (value === undefined || value === editor.value) { toast(redo ? "Nothing to redo." : "Nothing to undo."); return; }
  editor.value = value; refresh(); save(); syncScroll(); updateUndoButtons();
}
function updateUndoButtons() {
  $("btnUndo").disabled = undoHist.index <= 0;
  $("btnRedo").disabled = undoHist.index >= undoHist.stack.length - 1;
}
$("btnUndo").onclick = () => doUndo(false);
$("btnRedo").onclick = () => doUndo(true);
setInterval(updateUndoButtons, 800);

/* ---------- find & replace ---------- */
let findHits = [], findIdx = -1;
function findOpts() { return { caseSensitive: $("chkCase").checked, wholeWord: $("chkWord").checked }; }
function runFind(jump) {
  findHits = CS.findAll(editor.value, $("findInput").value, findOpts());
  $("findCount").textContent = $("findInput").value
    ? (findHits.length ? `${findHits.length} match(es)` : "No matches") : "";
  if (jump && findHits.length) gotoHit(0);
}
function gotoHit(i) {
  if (!findHits.length) return;
  findIdx = ((i % findHits.length) + findHits.length) % findHits.length;
  const h = findHits[findIdx];
  editor.focus(); editor.setSelectionRange(h.index, h.index + h.length);
  editor.scrollTop = Math.max(0, (h.line - 4) * lineHeight()); syncScroll(); updatePos();
  $("findCount").textContent = `${findIdx + 1} of ${findHits.length}`;
}
function openFind(withReplace) {
  $("findBar").classList.remove("hidden");
  const sel = editor.value.slice(editor.selectionStart, editor.selectionEnd);
  if (sel && sel.length < 80 && !sel.includes("\n")) $("findInput").value = sel;
  runFind(false);
  (withReplace ? $("replaceInput") : $("findInput")).focus();
  $("findInput").select();
}
function closeFind() { $("findBar").classList.add("hidden"); editor.focus(); }
$("btnFind").onclick = () => openFind(false);
$("btnFindClose").onclick = closeFind;
$("findInput").addEventListener("input", () => runFind(false));
$("chkCase").onchange = () => runFind(false);
$("chkWord").onchange = () => runFind(false);
$("btnFindNext").onclick = () => gotoHit(findIdx + 1);
$("btnFindPrev").onclick = () => gotoHit(findIdx - 1);
$("findInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); gotoHit(findIdx + (e.shiftKey ? -1 : 1)); }
  if (e.key === "Escape") closeFind();
});
$("btnReplaceOne").onclick = () => {
  runFind(false);
  if (!findHits.length) { toast("Nothing to replace."); return; }
  const h = findHits[Math.max(0, findIdx)] || findHits[0];
  setCode(editor.value.slice(0, h.index) + $("replaceInput").value + editor.value.slice(h.index + h.length), h.index);
  runFind(false); toast("Replaced 1 match. Undo: Ctrl/⌘+Z");
};
$("btnReplaceAll").onclick = () => {
  const r = CS.replaceAll(editor.value, $("findInput").value, $("replaceInput").value, findOpts());
  if (!r.count) { toast("Nothing to replace."); return; }
  setCode(r.code, editor.selectionStart);
  runFind(false); toast(`Replaced ${r.count} match(es). Undo: Ctrl/⌘+Z`);
};

/* ---------- snippets ---------- */
function renderSnippets() {
  const box = $("snippetList"); if (!box) return;
  $("snippetLang").textContent = langLabel(file().lang);
  const list = CS.snippetsFor(file().lang, $("snippetSearch").value);
  box.innerHTML = list.length ? "" : `<p class="hint">No snippet matches. Try “loop”, “button”, “fetch”…</p>`;
  for (const sn of list) {
    const b = document.createElement("button"); b.className = "snippet";
    b.innerHTML = `<strong>${esc(sn.title)}</strong><small>${esc(sn.hint)} — click to insert at cursor</small>`;
    const pre = document.createElement("pre"); pre.textContent = sn.code;
    b.append(pre);
    b.onclick = () => {
      const s0 = editor.selectionStart;
      const text = sn.lang === "*" && CS.langById[file().lang].comment.startsWith("//") ? "// " + sn.code
        : sn.lang === "*" && CS.langById[file().lang].comment.startsWith("#") ? "# " + sn.code : sn.code;
      editor.setRangeText(text, s0, editor.selectionEnd, "end");
      CS.historyPush(undoHist, editor.value);
      refresh(); save(); editor.focus();
      if (window.innerWidth <= 900) setMobile("code");
      toast("Inserted: " + sn.title);
    };
    box.append(b);
  }
}
$("snippetSearch").addEventListener("input", renderSnippets);

/* ---------- outline ---------- */
function renderOutline() {
  const box = $("outlineList"); if (!box) return;
  const items = CS.outline(editor.value, file().lang);
  box.innerHTML = items.length ? "" : `<p class="hint">No functions, classes or headings found yet. Define one and it appears here.</p>`;
  for (const it of items) {
    const b = document.createElement("button"); b.className = "outline-item";
    b.innerHTML = `<span class="kind">${esc(it.kind)}</span>${esc(it.name)}<span class="ln">line ${it.line}</span>`;
    b.onclick = () => { gotoLine(it.line); if (window.innerWidth <= 900) setMobile("code"); };
    box.append(b);
  }
}

/* ---------- history snapshots + project export/import ---------- */
function loadSnapshots() {
  try { const v = JSON.parse(localStorage.getItem("code-studio-snapshots") || "[]"); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function saveSnapshot(auto) {
  const snap = { name: file().name, lang: file().lang, code: editor.value, at: new Date().toISOString() };
  const list = CS.addSnapshot(loadSnapshots(), snap, 20);
  try { localStorage.setItem("code-studio-snapshots", JSON.stringify(list)); } catch { /* full/private */ }
  if (!auto) { renderHistory(); toast("Snapshot saved 📸"); }
}
function renderHistory() {
  const box = $("historyList"); if (!box) return;
  const list = loadSnapshots();
  box.innerHTML = list.length ? "" : `<p class="hint">No snapshots yet. Press “Save snapshot now”, or just keep working — one is saved automatically every few minutes of editing.</p>`;
  list.forEach((snap, i) => {
    const div = document.createElement("div"); div.className = "history-item";
    const when = new Date(snap.at);
    div.innerHTML = `<strong>${esc(snap.name)}</strong> <small>${esc(langLabel(snap.lang))} · ${when.toLocaleString()} · ${snap.code.length} chars</small>`;
    const row = document.createElement("div"); row.className = "row";
    const restore = document.createElement("button"); restore.className = "tool small"; restore.textContent = "Restore";
    restore.onclick = () => {
      saveSnapshot(true); // never lose current work
      files.push({ name: snap.name.replace(/(\.[^.]+)?$/, "-restored$1"), lang: snap.lang, code: snap.code });
      openFile(files.length - 1);
      toast("Restored as a new tab. Your previous code is safe in its tab + a fresh snapshot.");
    };
    const del = document.createElement("button"); del.className = "ghost small"; del.textContent = "Delete";
    del.onclick = () => {
      const next = loadSnapshots(); next.splice(i, 1);
      try { localStorage.setItem("code-studio-snapshots", JSON.stringify(next)); } catch { /* ignore */ }
      renderHistory();
    };
    row.append(restore, del); div.append(row); box.append(div);
  });
}
$("btnSnapshot").onclick = () => saveSnapshot(false);
setInterval(() => { if (editor.value.trim()) saveSnapshot(true); }, 180000);
$("btnExportProject").onclick = () => {
  files[active].code = editor.value;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "code-studio", version: 1, files }, null, 2)], { type: "application/json" }));
  a.download = "code-studio-project.json"; a.click(); URL.revokeObjectURL(a.href);
  toast("Project exported (all open files, one JSON).");
};
$("btnImportProject").onclick = () => $("projectInput").click();
$("projectInput").onchange = async () => {
  const f = $("projectInput").files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const imported = (data.files || []).filter((x) => x && typeof x.code === "string" && CS.langById[x.lang])
      .map((x) => ({ name: String(x.name || "imported.txt").slice(0, 80), lang: x.lang, code: x.code.slice(0, 500000) }));
    if (!imported.length) throw new Error("empty");
    saveSnapshot(true);
    files = imported; active = 0; editor.value = file().code; $("langSelect").value = file().lang;
    renderTabs(); refresh(); save(); runPreview();
    toast(`Imported ${imported.length} file(s). Previous work saved as snapshot.`);
  } catch { toast("That file is not a Code Studio project JSON."); }
};

/* ---------- command palette + help ---------- */
const COMMANDS = [
  { title: "Run / Preview", hint: "Ctrl/⌘+Enter", run: () => runPreview() },
  { title: "Fullscreen preview", hint: "big result", run: () => $("btnFullscreen").click() },
  { title: "Find & replace", hint: "Ctrl/⌘+F", run: () => openFind(true) },
  { title: "Insert a snippet", hint: "building blocks", run: () => $("btnSnippets").click() },
  { title: "Format code", hint: "re-indent", run: () => $("btnFormat").click() },
  { title: "Compress code", hint: "minify", run: () => $("btnCompress").click() },
  { title: "Fix errors (local)", hint: "safe fixes", run: () => $("btnFix").click() },
  { title: "Convert language", hint: "free AI", run: () => $("btnConvert").click() },
  { title: "AI: generate 3 proposals", hint: "free model", run: () => { showSide("ai"); $("aiRequest").focus(); } },
  { title: "AI: explain my code", hint: "beginner friendly", run: () => $("btnExplain").click() },
  { title: "AI: fix my code", hint: "free model", run: () => $("btnAiFix").click() },
  { title: "Load example", hint: "starter template", run: () => $("btnExample").click() },
  { title: "New file tab", hint: "multi-file", run: () => document.querySelector(".tab.add").click() },
  { title: "Open file…", hint: "from device", run: () => $("btnOpen").click() },
  { title: "Download file", hint: "Ctrl/⌘+S", run: () => download() },
  { title: "Copy code", hint: "clipboard", run: () => $("btnShare").click() },
  { title: "Copy share link", hint: "reopens this code", run: () => $("btnShareLink").click() },
  { title: "Save snapshot", hint: "history", run: () => { saveSnapshot(false); showSide("history"); } },
  { title: "Show history", hint: "restore versions", run: () => showSide("history") },
  { title: "Show outline", hint: "jump to function", run: () => showSide("outline") },
  { title: "Show problems", hint: "errors list", run: () => showSide("problems") },
  { title: "Show console", hint: "output", run: () => showSide("console") },
  { title: "Focus mode (zen)", hint: "editor only", run: () => $("btnZen").click() },
  { title: "Bigger code text", hint: "A+", run: () => $("btnFontUp").click() },
  { title: "Smaller code text", hint: "A−", run: () => $("btnFontDown").click() },
  { title: "Help & shortcuts", hint: "?", run: () => openHelp() },
  ...CS.THEMES.map((t) => ({ title: "Theme: " + t.label, hint: "appearance",
    run: () => { settings.theme = t.id; applySettings(); saveSettings(); } })),
  ...CS.LANGUAGES.map((l) => ({ title: "Language: " + l.label, hint: "switch editor language",
    run: () => { $("langSelect").value = l.id; $("langSelect").onchange(); } })),
];

const EXAMPLES = [
  { title: "Example: Clicker game (HTML)", hint: "playable", lang: "html", name: "clicker.html",
    code: "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>Clicker</title>\n<style>body{font-family:system-ui;display:grid;place-items:center;min-height:100vh;background:#0b1020;color:#fff}button{font-size:22px;padding:16px 34px;border-radius:999px;border:0;background:#7c5cff;color:#fff;cursor:pointer}</style></head>\n<body><main><h1 id=\"score\">0</h1><button id=\"btn\">Click me!</button></main>\n<script>let n=0;btn.onclick=()=>{n++;score.textContent=n;};<\/script></body></html>" },
  { title: "Example: Todo list (HTML)", hint: "add + remove", lang: "html", name: "todo.html",
    code: "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>Todo</title>\n<style>body{font-family:system-ui;max-width:480px;margin:40px auto;padding:0 16px}li{margin:8px 0}button{margin-left:8px}</style></head>\n<body><h1>My todo list</h1><input id=\"text\" placeholder=\"New task…\"> <button id=\"add\">Add</button><ul id=\"list\"></ul>\n<script>add.onclick=()=>{if(!text.value.trim())return;const li=document.createElement('li');li.textContent=text.value;const x=document.createElement('button');x.textContent='✕';x.onclick=()=>li.remove();li.append(x);list.append(li);text.value='';};<\/script></body></html>" },
  { title: "Example: Broken Python (fix the red lines)", hint: "learn diagnostics", lang: "python", name: "broken.py",
    code: "def greet(name)\n    print \"Hello\" + name\n\nfor i in range(3):\n    greet(\"world\"" },
  { title: "Example: Guess the number (JavaScript)", hint: "console game", lang: "javascript", name: "guess.js",
    code: "const secret = Math.floor(Math.random() * 10) + 1;\nlet guess = 5;\nconsole.log('I picked a number from 1 to 10. You guessed', guess);\nconsole.log(guess === secret ? '🎉 Correct!' : 'Nope, it was ' + secret + '. Change guess and run again!');" },
];
for (const ex of EXAMPLES) COMMANDS.push({ title: ex.title, hint: ex.hint, run: () => {
  files.push({ name: ex.name, lang: ex.lang, code: ex.code }); openFile(files.length - 1); runPreview();
  toast("Example loaded in a new tab. Break it, fix it, make it yours!");
} });

let paletteIdx = 0, paletteItems = [];
function renderPalette() {
  paletteItems = CS.searchCommands(COMMANDS, $("paletteInput").value).slice(0, 14);
  paletteIdx = Math.min(paletteIdx, Math.max(0, paletteItems.length - 1));
  const box = $("paletteList"); box.innerHTML = "";
  paletteItems.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "palette-item" + (i === paletteIdx ? " selected" : "");
    b.setAttribute("role", "option"); b.setAttribute("aria-selected", i === paletteIdx ? "true" : "false");
    b.innerHTML = `<span>${esc(c.title)}</span><small>${esc(c.hint || "")}</small>`;
    b.onclick = () => runPalette(i);
    box.append(b);
  });
  if (!paletteItems.length) box.innerHTML = `<p class="hint">No command matches. Try “run”, “theme”, “snippet”…</p>`;
}
function runPalette(i) {
  const c = paletteItems[i]; if (!c) return;
  closePalette(); c.run();
}
function openPalette() {
  $("palette").classList.remove("hidden");
  $("paletteInput").value = ""; paletteIdx = 0; renderPalette();
  $("paletteInput").focus();
}
function closePalette() { $("palette").classList.add("hidden"); editor.focus(); }
$("btnPalette").onclick = openPalette;
$("paletteInput").addEventListener("input", () => { paletteIdx = 0; renderPalette(); });
$("paletteInput").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); paletteIdx = Math.min(paletteItems.length - 1, paletteIdx + 1); renderPalette(); }
  if (e.key === "ArrowUp") { e.preventDefault(); paletteIdx = Math.max(0, paletteIdx - 1); renderPalette(); }
  if (e.key === "Enter") { e.preventDefault(); runPalette(paletteIdx); }
  if (e.key === "Escape") closePalette();
});
$("palette").addEventListener("click", (e) => { if (e.target === $("palette")) closePalette(); });
function openHelp() { $("help").classList.remove("hidden"); $("btnHelpClose").focus(); }
function closeHelp() { $("help").classList.add("hidden"); editor.focus(); }
$("btnHelp").onclick = openHelp;
$("btnHelpClose").onclick = closeHelp;
$("help").addEventListener("click", (e) => { if (e.target === $("help")) closeHelp(); });

/* ---------- global shortcuts ---------- */
document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); }
  else if (mod && e.key.toLowerCase() === "f") { e.preventDefault(); openFind(false); }
  else if (mod && e.key.toLowerCase() === "h") { e.preventDefault(); openFind(true); }
  else if (e.key === "Escape") {
    if (!$("palette").classList.contains("hidden")) closePalette();
    else if (!$("help").classList.contains("hidden")) closeHelp();
    else if (!$("findBar").classList.contains("hidden")) closeFind();
  } else if (e.key === "?" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) openHelp();
});

/* ---------- boot ---------- */
(function boot() {
  const shared = location.hash.startsWith("#s=") ? CS.decodeShare(location.hash.slice(3)) : null;
  if (shared) {
    files = [{ name: "shared." + CS.langById[shared.lang].ext, lang: shared.lang, code: shared.code }];
    active = 0;
    setTimeout(() => toast("Opened from a share link 🔗 This code is yours to edit — it autosaves locally."), 400);
  }
  editor.value = file().code;
  $("langSelect").value = file().lang;
  applySettings();
  CS.historyPush(undoHist, editor.value);
  updateUndoButtons();
  renderTabs(); refresh(); runPreview(); renderHistory();
  setMobile("code"); // phones start on the code, not the preview
})();
$("footNote").textContent = "Checked 2026-12-16: OpenRouter :free models (incl. Nemotron 3.5) cost $0 with rate limits; re-verify before relying on them.";
