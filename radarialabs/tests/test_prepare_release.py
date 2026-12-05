import unittest
import json
import subprocess
import sys
import tempfile
import os
import importlib.util
from pathlib import Path
SRC=Path(__file__).resolve().parents[1]/"scripts"/"prepare_release.py"
spec=importlib.util.spec_from_file_location("prepare_release",SRC)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
C={"id":"COL-1","title":"Exemplo ficticio","source_url":"https://example.org/release","summary":"Teste"}
def data(dec="approved"):
 return {"publication_enabled":False,"candidates":[C],
 "analyses":[{"candidate_id":"COL-1","provider":"chatgpt"},{"candidate_id":"COL-1","provider":"claude"}],
 "decisions":[{"candidate_id":"COL-1","decision":dec,"note":"Fonte ainda deve ser revisada.","at":"2026-12-01T12:00:00Z"}]}
class TestRelease(unittest.TestCase):
 def test_draft_never_publishable(self):
  result=m.prepare(data())
  self.assertEqual(len(result["approved_drafts"]),1)
  item=result["approved_drafts"][0]
  self.assertIsNone(item["d"])
  self.assertIsNone(item["o"])
  self.assertTrue(result["review_required"])
  self.assertFalse(result["publication_enabled"])
 def test_unapproved_excluded(self):
  result=m.prepare(data("rejected"))
  self.assertEqual(result["approved_drafts"],[])
 def test_no_single_model_approval(self):
  value=data()
  value["analyses"].pop()
  with self.assertRaises(ValueError):m.prepare(value)
 def test_last_decision_wins(self):
  value=data()
  value["decisions"].append({"candidate_id":"COL-1","decision":"rejected","note":"Nao confirmar.","at":"2026-12-01T13:00:00Z"})
  self.assertEqual(m.prepare(value)["approved_drafts"],[])
 def test_output_path_rejects_repo_root_and_subdirectories(self):
  root=SRC.resolve().parents[2]
  with self.assertRaises(ValueError):m.validate_output_path(root/"rascunho.json")
  with self.assertRaises(ValueError):m.validate_output_path(root/"radarialabs"/"rascunho.json")
  with self.assertRaises(ValueError):m.validate_output_path(root/"radarialabs"/".."/"rascunho.json")

 def test_output_path_allows_private_external_folder(self):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/"rascunhos"/"draft.json"
   self.assertEqual(m.validate_output_path(path),path.resolve())

 def test_regression_executed_from_subfolder_does_not_write_repo_root(self):
  root=SRC.resolve().parents[2]
  target=root/("__radarlabs_regression_no_write_"+str(os.getpid())+".json")
  self.assertFalse(target.exists(),"Arquivo de teste ja existe; interrompendo teste")
  with tempfile.TemporaryDirectory() as directory:
   source=Path(directory)/"curadoria.json"
   source.write_text(json.dumps(data()),encoding="utf-8")
   result=subprocess.run(
    [sys.executable,str(SRC),"--export",str(source),"--out",str(target)],
    cwd=str(root/"radarialabs"),capture_output=True,text=True,check=False)
  self.assertNotEqual(result.returncode,0)
  self.assertIn("Destino dentro do repositorio proibido",result.stderr)
  self.assertFalse(target.exists())

 def test_symlink_to_repository_is_rejected(self):
  root=SRC.resolve().parents[2]
  with tempfile.TemporaryDirectory() as directory:
   shortcut=Path(directory)/"link-repo"
   shortcut.symlink_to(root,target_is_directory=True)
   with self.assertRaises(ValueError):m.validate_output_path(shortcut/"arquivo.json")
if __name__=="__main__":unittest.main()
