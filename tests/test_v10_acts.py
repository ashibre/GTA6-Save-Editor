"""The v10 pages press the classic page's own actions (ui/v10-src/src/classic.tsx act): each one must still exist in ui/app.js."""
import re
import unittest
from pathlib import Path

UI = Path(__file__).resolve().parent.parent / 'ui'
APP = (UI / 'app.js').read_text(encoding='utf-8')


class Acts(unittest.TestCase):
    def test_every_action_the_pages_press_is_handled(self):
        src = ''.join(p.read_text(encoding='utf-8') for p in (UI / 'v10-src' / 'src').rglob('*.tsx'))
        acts = set()
        for call in re.findall(r"\bact\(([^,{)]+)", src):
            acts |= set(re.findall(r"'([a-z][\w-]*)'", call))
        self.assertGreater(len(acts), 10)
        gone = [a for a in sorted(acts) if not re.search(r"""(?:'|"|\b)""" + re.escape(a) + r"""(?:'|"|:)""", APP)]
        self.assertEqual(gone, [])


if __name__ == '__main__':
    unittest.main()
