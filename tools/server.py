#!/usr/bin/env python3
"""Code Studio local server — stdlib only, MIT.

Serves the static IDE and a parse-only diagnostics endpoint.
It NEVER executes user code: Python is checked with ast.parse (syntax only),
JSON with json.loads. Binds to localhost by default.
"""
import ast
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
MAX_BODY = 512 * 1024


def diagnose(code: str, lang: str):
    diags = []
    if lang == "python":
        try:
            ast.parse(code)
        except SyntaxError as e:
            diags.append({
                "line": e.lineno or 1,
                "column": e.offset or 1,
                "severity": "error",
                "message": f"Python syntax error: {e.msg}",
                "fix": "Read this line and the one above it — a missing colon, bracket or quote is the usual cause.",
            })
    elif lang == "json":
        try:
            json.loads(code)
        except json.JSONDecodeError as e:
            diags.append({
                "line": e.lineno,
                "column": e.colno,
                "severity": "error",
                "message": f"Invalid JSON: {e.msg}",
                "fix": "Check commas, double quotes around keys/strings, and no trailing comma.",
            })
    return diags


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def log_message(self, fmt, *args):  # quiet
        pass

    def _json(self, obj, status=200):
        body = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/health":
            return self._json({"ok": True, "app": "code-studio", "version": "1.0.0",
                               "executes_user_code": False})
        if self.path.startswith("/api/"):
            return self._json({"error": "not found"}, 404)
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/diagnose":
            return self._json({"error": "not found"}, 404)
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            return self._json({"error": "code too large (512 KB max)"}, 413)
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            return self._json({"error": "invalid JSON body"}, 400)
        code = str(payload.get("code", ""))[:MAX_BODY]
        lang = str(payload.get("lang", ""))
        return self._json({"diagnostics": diagnose(code, lang)})


def main():
    host = os.environ.get("CS_HOST", "127.0.0.1")
    port = int(os.environ.get("CS_PORT", "8765"))
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"Code Studio: http://{host}:{port}  (Ctrl+C to stop)")
    print("Local only. User code is parsed for errors, never executed by this server.")
    server.serve_forever()


if __name__ == "__main__":
    main()
