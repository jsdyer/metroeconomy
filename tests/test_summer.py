from pathlib import Path
import sys
import json
import unittest
from tempfile import TemporaryDirectory
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import summer as s


class Summer(unittest.TestCase):
    def test_flags(self):
        self.assertEqual(s.cell('','x'),'x')
        self.assertEqual(s.cell('0',''),0)
        self.assertEqual(s.cell('7.2','E'),[7.2,'E'])
        for n,flag in [('99','x'),('',''),('101',''),('7','unknown')]:
            with self.assertRaises(ValueError):
                s.cell(n,flag)

    def test_archive(self):
        with TemporaryDirectory() as root:
            directory=Path(root)
            item={'through':'2026-08','dates':['2026-08'],'observations':[12]}
            s.save(item,b'a',directory,'2026-12-20')
            s.save(item,b'b',directory)
            s.save({**item,'observations':[13]},b'c',directory)
            index=json.loads((directory/'summer.json').read_text())
            self.assertEqual(index['checked'],'2026-12-20')
            self.assertEqual(len(index['editions']),2)
            with self.assertRaises(ValueError):
                s.save({**item,'through':'2025-08'},b'c',directory)
