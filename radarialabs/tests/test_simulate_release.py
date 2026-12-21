"""Regressoes do simulador: nao toca no repositorio nem publica."""
import copy
import importlib.util
import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest import mock

SRC=Path(__file__).resolve().parents[1]/"scripts"/"simulate_release.py"
spec=importlib.util.spec_from_file_location("radar_release_sim",SRC)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
DRAFT=json.loads(m.DRAFT.read_text(encoding="utf-8"))

class ReleaseSimulationTests(unittest.TestCase):
    def test_three_editor_approved_items(self):
        items=m.validate_draft(DRAFT)
        self.assertEqual(len(items),3)
        self.assertFalse(any("Aure" in x["n"] for x in items))

    def test_requires_specific_approval_for_simulation(self):
        value=copy.deepcopy(DRAFT)
        value["editorial_texts_approved_for_simulation"]=False
        with self.assertRaises(ValueError):
            m.validate_draft(value)

    def test_cannot_mistake_publication_for_approval(self):
        value=copy.deepcopy(DRAFT)
        value["publication_authorized"]=True
        with self.assertRaises(ValueError):
            m.validate_draft(value)

    def test_unapproved_deepl_cannot_enter(self):
        value=copy.deepcopy(DRAFT)
        value["items_for_review"][0]["n"]="DeepL Aure v2"
        with self.assertRaises(ValueError):
            m.validate_draft(value)

    def test_rejects_incompatible_format(self):
        value=copy.deepcopy(DRAFT)
        value["items_for_review"][0].pop("f")
        with self.assertRaises(ValueError):
            m.validate_draft(value)

    def test_rejects_exceeding_maximum(self):
        value=copy.deepcopy(DRAFT)
        value["items_for_review"][0]["s"]="x"*421
        with self.assertRaises(ValueError):
            m.validate_draft(value)

    def test_rejects_out_of_window(self):
        value=copy.deepcopy(DRAFT)
        value["items_for_review"][0]["d"]="2026-11-26"
        with self.assertRaises(ValueError):
            m.validate_draft(value)

    def test_temp_run_does_not_modify_snapshot(self):
        self._run_stub("print('[SIMULAÇÃO] Edição: 6 de Dezembro de 2026')\n",False)

    def test_detects_mutation_in_temp_even_if_script_returns_success(self):
        self._run_stub("from pathlib import Path\nPath(__file__).with_name('data.json').write_text('ALTERADO')\nprint('[SIMULAÇÃO]')\n",True)

    def _run_stub(self, stub, expect_failure):
        fixture={
            "mesclar.py":stub.encode(),
            "data.json":json.dumps({"lancamentos":[]},ensure_ascii=False).encode(),
            "index.html":b"<!doctype html>",
            "arquivo_historico.json":b"[]",
        }
        real_run=subprocess.run
        def run_cmd(cmd,*a,**kw):
            if cmd[:2]==["git","rev-parse"]:
                return subprocess.CompletedProcess(cmd,0,stdout="test-main-sha\n",stderr="")
            return real_run(cmd,*a,**kw)
        with mock.patch.object(m,"git_read",side_effect=lambda name:fixture[name]),\
             mock.patch.object(m.subprocess,"run",side_effect=run_cmd):
            if expect_failure:
                with self.assertRaises(RuntimeError) as ctx:
                    m.simulate()
                self.assertIn("Arquivo alterado",str(ctx.exception))
            else:
                self.assertEqual(m.simulate(),"test-main-sha")

if __name__=="__main__":
    unittest.main()
