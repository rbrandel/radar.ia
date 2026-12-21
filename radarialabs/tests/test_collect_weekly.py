import datetime as dt
import importlib.util
from pathlib import Path
import unittest

source = Path(__file__).resolve().parents[1] / "scripts" / "collect_weekly.py"
spec = importlib.util.spec_from_file_location("collect_weekly", source)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class TestCollection(unittest.TestCase):
    def test_window_url_and_status(self):
        items = [
            {"nome":"A","url":"https://example.org/a","data":dt.date(2026,11,28)},
            {"nome":"B","url":"https://example.org/b","data":dt.date(2026,11,1)},
            {"nome":"C","url":"http://example.org/c","data":dt.date(2026,11,28)}
        ]
        result=mod.normalizar(items,"openrouter",dt.date(2026,11,23),dt.date(2026,11,29))
        self.assertEqual(len(result),1)
        self.assertEqual(result[0]["status"],"collected")
        self.assertEqual(result[0]["source_type"],"secondary")
    def test_dedup_and_offline(self):
        class Fake: pass
        lote, relatorio = mod.coletar(dt.date(2026,11,29),offline=True,modulo=Fake())
        self.assertFalse(lote["sample_only"])
        self.assertEqual(lote["candidates"],[])
        self.assertEqual(len(relatorio["falhas"]),3)

if __name__ == "__main__":
    unittest.main()
