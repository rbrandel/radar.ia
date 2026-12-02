import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SOURCE=Path(__file__).resolve().parents[1]/"scripts"/"assist_pipeline.py"
spec=importlib.util.spec_from_file_location("assist_pipeline",SOURCE)
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

C={"id":"COL-ONE","title":"Teste editorial","source_url":"https://example.org/one","source_type":"primary",
   "published_on":"2026-11-29","status":"under_review","category":"Modelos","summary":"Exemplo"}
B={"sample_only":False,"candidates":[C]}
def analysis(provider):
    return {"candidate_id":C["id"],"provider":provider,"summary":"Ainda precisa de conferência.",
    "verification":"parcial","recommendation":"verificar","scores":{"impacto":4,"aplicabilidade":3,"evidencia":2,"novidade":1},"evidence":[]}

class PipelineTests(unittest.TestCase):
    def test_batch_and_bad_source(self):
        self.assertEqual(len(mod.validate_batch(B)),1)
        bad={"sample_only":False,"candidates":[dict(C,source_url="http://bad.example")]}
        with self.assertRaises(ValueError):mod.validate_batch(bad)
    def test_reports_and_comparison(self):
        ids={C["id"]}
        a=mod.validate_reports([analysis("chatgpt")],"chatgpt",ids)
        b=analysis("claude");b["scores"]["impacto"]=5
        b=mod.validate_reports([b],"claude",ids)
        result=mod.consolidate([C],a,b)
        self.assertEqual(result[0]["score"],62)
        self.assertEqual(len(result[0]["divergences"]),1)
    def test_reject_wrong_provider(self):
        with self.assertRaises(ValueError):mod.validate_reports([analysis("claude")],"chatgpt",{C["id"]})
    def test_prepare_and_check_without_network(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);batch=root/"selected.json";batch.write_text(json.dumps(B),encoding="utf-8")
            manifest=mod.prepare(batch,root/"prep")
            self.assertEqual(manifest["candidates"],1)
            self.assertFalse(manifest["api_calls_enabled"])
            self.assertTrue((root/"prep"/"pedido-chatgpt.md").exists())
            chat=root/"chat.json";claude=root/"claude.json"
            chat.write_text(json.dumps([analysis("chatgpt")]),encoding="utf-8")
            claude.write_text(json.dumps([analysis("claude")]),encoding="utf-8")
            summary=mod.check(batch,chat,claude,root/"review")
            self.assertEqual(summary["both"],1)
            with self.assertRaises(FileExistsError):mod.check(batch,chat,claude,root/"review")

if __name__=="__main__":unittest.main()
