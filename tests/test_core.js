/* Node tests for web/core.js — run: node tests/test_core.js */
"use strict";
const assert = require("assert");
const CS = require("../web/core.js");
let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok -", name); }

check("27 languages registered", () => assert.strictEqual(CS.LANGUAGES.length, 27));
check("every language has a template", () => {
  for (const l of CS.LANGUAGES) assert.ok(CS.TEMPLATES[l.id], l.id);
});
check("unclosed bracket is an error on its line", () => {
  const d = CS.diagnose("function f() {\n  return 1;\n", "javascript");
  assert.ok(d.some((x) => x.severity === "error" && x.line === 1 && /Unclosed/.test(x.message)));
});
check("brackets inside strings do not false-positive", () => {
  const d = CS.diagnose('const s = "((("; console.log(s);', "javascript");
  assert.strictEqual(d.filter((x) => x.severity === "error").length, 0);
});
check("unmatched HTML closing tag detected", () => {
  const d = CS.diagnose("<div><p>hi</div>", "html");
  assert.ok(d.some((x) => x.severity === "error"));
});
check("python missing colon detected", () => {
  const d = CS.diagnose("def f()\n    return 1", "python");
  assert.ok(d.some((x) => /colon/.test(x.message)));
});
check("invalid JSON located", () => {
  const d = CS.diagnose('{\n "a": 1,\n}', "json");
  assert.strictEqual(d.length, 1); assert.strictEqual(d[0].severity, "error");
});
check("valid JSON is clean", () => assert.strictEqual(CS.diagnose('{"a":1}', "json").length, 0));
check("css minify shrinks and keeps rules", () => {
  const r = CS.minify("body {\n  color : red ;\n}\n/* note */", "css");
  assert.ok(r.after < r.before && r.code.includes("color:red"));
});
check("json minify round-trips", () => {
  const r = CS.minify('{ "a" : [1, 2] }', "json");
  assert.deepStrictEqual(JSON.parse(r.code), { a: [1, 2] });
});
check("js minify strips comments, keeps strings", () => {
  const r = CS.minify('const u = "https://x"; // comment\n\n\nconsole.log(u);', "javascript");
  assert.ok(r.code.includes("https://x") && !r.code.includes("comment"));
});
check("only :free models allowed", () => {
  assert.ok(CS.isFreeModel("nvidia/nemotron-3.5-lightning:free"));
  assert.ok(CS.isFreeModel("openrouter/free"));
  assert.ok(!CS.isFreeModel("openai/gpt-5"));
  for (const m of CS.FREE_MODELS) assert.ok(CS.isFreeModel(m.id), m.id);
});
check("ai prompt carries diagnostics and language", () => {
  const p = CS.aiPrompt("fix", { lang: "python", langLabel: "Python", code: "def f()",
    diagnostics: [{ line: 1, message: "missing colon", fix: "add :" }] });
  assert.ok(p.includes("Python") && p.includes("missing colon"));
});
check("extractCode pulls fenced block", () => {
  assert.strictEqual(CS.extractCode("Here:\n```python\nprint(1)\n```"), "print(1)");
});
check("format json pretty-prints", () => {
  assert.strictEqual(CS.formatCode('{"a":1}', "json"), '{\n  "a": 1\n}');
});

check("snippets filtered by language and search", () => {
  assert.ok(CS.snippetsFor("python", "").length >= 5);
  assert.ok(CS.snippetsFor("python", "loop").some((s) => s.id === "py-loop"));
  assert.ok(CS.snippetsFor("html", "").every((s) => s.lang === "html" || s.lang === "*"));
});
check("findAll positions and case options", () => {
  const hits = CS.findAll("Foo foo\nFOO", "foo");
  assert.strictEqual(hits.length, 3);
  assert.strictEqual(hits[2].line, 2);
  assert.strictEqual(CS.findAll("Foo foo", "foo", { caseSensitive: true }).length, 1);
  assert.strictEqual(CS.findAll("cat cats cat", "cat", { wholeWord: true }).length, 2);
  assert.strictEqual(CS.findAll("a.c abc", "a.c").length, 1); // literal by default
});
check("replaceAll counts and preserves rest", () => {
  const r = CS.replaceAll("x = foo + foo", "foo", "bar");
  assert.strictEqual(r.count, 2); assert.strictEqual(r.code, "x = bar + bar");
});
check("toggleComment comments and uncomments", () => {
  const on = CS.toggleComment("print(1)\nprint(2)", 0, 17, "python");
  assert.strictEqual(on.code, "# print(1)\n# print(2)");
  const off = CS.toggleComment(on.code, 0, on.code.length, "python");
  assert.strictEqual(off.code, "print(1)\nprint(2)");
  assert.strictEqual(CS.toggleComment("<p>x</p>", 0, 3, "html").changed, false);
});
check("duplicateLine and moveLine", () => {
  assert.strictEqual(CS.duplicateLine("a\nb", 0).code, "a\na\nb");
  assert.strictEqual(CS.moveLine("a\nb\nc", 2, 1).code, "a\nc\nb");
  assert.strictEqual(CS.moveLine("a\nb", 0, -1).changed, false);
});
check("outline finds functions, classes, headings", () => {
  const o = CS.outline("def a():\n    pass\nclass B:\n# Title", "python");
  assert.deepStrictEqual(o.map((x) => x.name), ["a", "B"]);
  assert.strictEqual(CS.outline("# Hello\n## World", "markdown").length, 2);
});
check("history undo/redo with dedupe and cap", () => {
  const h = CS.createHistory(3);
  CS.historyPush(h, "a"); CS.historyPush(h, "a"); CS.historyPush(h, "b"); CS.historyPush(h, "c"); CS.historyPush(h, "d");
  assert.strictEqual(h.stack.length, 3);
  assert.strictEqual(CS.historyUndo(h), "c");
  assert.strictEqual(CS.historyRedo(h), "d");
});
check("snapshots dedupe and cap", () => {
  let list = [];
  list = CS.addSnapshot(list, { name: "a.py", code: "1" }, 2);
  list = CS.addSnapshot(list, { name: "a.py", code: "1" }, 2);
  assert.strictEqual(list.length, 1);
  list = CS.addSnapshot(list, { name: "a.py", code: "2" }, 2);
  list = CS.addSnapshot(list, { name: "a.py", code: "3" }, 2);
  assert.strictEqual(list.length, 2); assert.strictEqual(list[0].code, "3");
});
check("fuzzy command search ranks matches", () => {
  const cmds = [{ title: "Run preview" }, { title: "Compress code" }, { title: "Copy code" }];
  assert.strictEqual(CS.searchCommands(cmds, "cmp")[0].title, "Compress code");
  assert.strictEqual(CS.searchCommands(cmds, "zzzz").length, 0);
  assert.strictEqual(CS.searchCommands(cmds, "").length, 3);
});
check("share link round-trips unicode and rejects junk", () => {
  const enc = CS.encodeShare("python", "print('héllo 🌍')");
  assert.ok(!/[+/=]/.test(enc));
  assert.deepStrictEqual(CS.decodeShare(enc), { lang: "python", code: "print('héllo 🌍')" });
  assert.strictEqual(CS.decodeShare("not-a-link!!"), null);
  assert.strictEqual(CS.decodeShare(CS.encodeShare("nope", "x")), null);
});
check("themes include light and high contrast", () => {
  const ids = CS.THEMES.map((t) => t.id);
  assert.ok(ids.includes("daylight") && ids.includes("contrast") && ids.length >= 6);
});
console.log(`\n${passed} core tests passed`);
