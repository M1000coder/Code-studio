#!/usr/bin/env python3
"""Server diagnostics tests — parse only, never executes user code."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from server import diagnose


class DiagnoseTests(unittest.TestCase):
    def test_python_syntax_error_located(self):
        d = diagnose("def f(:\n    pass", "python")
        self.assertEqual(len(d), 1)
        self.assertEqual(d[0]["line"], 1)
        self.assertEqual(d[0]["severity"], "error")

    def test_valid_python_clean(self):
        self.assertEqual(diagnose("print('hi')", "python"), [])

    def test_python_not_executed(self):
        # Would create a file if executed; parse-only must not.
        marker = Path("/tmp/code-studio-should-not-exist.txt")
        if marker.exists():
            marker.unlink()
        diagnose(f"open('{marker}', 'w').write('x')", "python")
        self.assertFalse(marker.exists())

    def test_json_error_located(self):
        d = diagnose('{"a": }', "json")
        self.assertEqual(len(d), 1)
        self.assertEqual(d[0]["severity"], "error")

    def test_unknown_language_no_crash(self):
        self.assertEqual(diagnose("whatever", "rust"), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
