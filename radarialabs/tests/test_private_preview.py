"""Testes offline do empacotador de prévia privada do Radar IA Labs."""
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/build_private_preview.py"
spec = importlib.util.spec_from_file_location("build_private_preview", SCRIPT)
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class PreviewBundleTests(unittest.TestCase):
    def test_approved_sources_exist_and_are_mock_only(self):
        hashes = builder.inspect_source()
        self.assertEqual(len(hashes), 11)
        self.assertNotIn("data/edicao-2026-12-06/lote-selecionados.json", hashes)

    def test_build_contains_only_allowed_files(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "preview-offline"
            self.assertEqual(builder.build(out), 13)
            actual = {str(p.relative_to(out)).replace("\\", "/")
                      for p in out.rglob("*") if p.is_file()}
            self.assertEqual(actual, set(builder.FILES) | set(builder.GENERATED))
            self.assertTrue((out / "data/candidates.example.json").is_file())
            self.assertFalse((out / "data/edicao-2026-12-06").exists())
            self.assertFalse((out / "scripts").exists())
            self.assertFalse((out / "docs").exists())
            self.assertFalse((out / "tests").exists())

    def test_out_inside_repository_is_rejected(self):
        path = builder.REPO / "radarialabs" / "preview-output-never-create"
        with self.assertRaisesRegex(ValueError, "dentro do repositório"):
            builder.check_output_path(path)
        self.assertFalse(path.exists())

    def test_existing_destination_cannot_be_overwritten(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaisesRegex(ValueError, "já existe"):
                builder.check_output_path(Path(folder))

    def test_missing_dependency_refuses_packaging(self):
        with tempfile.TemporaryDirectory() as folder:
            src = self.clone_fixtures(Path(folder) / "src")
            (src / "app.js").unlink()
            with self.assertRaisesRegex(ValueError, "ausente"):
                builder.inspect_source(src)

    def test_non_sample_candidates_refused(self):
        with tempfile.TemporaryDirectory() as folder:
            src = self.clone_fixtures(Path(folder) / "src")
            path = src / "data/candidates.example.json"
            body = json.loads(path.read_text(encoding="utf-8"))
            body["sample_only"] = False
            path.write_text(json.dumps(body), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "sample_only"):
                builder.inspect_source(src)

    def test_disallows_publication_enabled(self):
        with tempfile.TemporaryDirectory() as folder:
            src = self.clone_fixtures(Path(folder) / "src")
            path = src / "config/settings.example.json"
            body = json.loads(path.read_text(encoding="utf-8"))
            body["publication_enabled"] = True
            path.write_text(json.dumps(body), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "publicação"):
                builder.inspect_source(src)

    def test_extra_file_fails_manifest_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "out"
            builder.build(out)
            (out / "private-decisions.json").write_text("{}", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "não autorizados"):
                builder.check_bundle(out, builder.inspect_source())

    def test_secret_guard_blocks_token(self):
        with tempfile.TemporaryDirectory() as folder:
            src = self.clone_fixtures(Path(folder) / "src")
            with (src / "app.js").open("a", encoding="utf-8") as f:
                f.write("\nconst accidentallyPublic = 'sb_secret_EXAMPLE1234567890';\n")
            with self.assertRaisesRegex(ValueError, "chave privada"):
                builder.inspect_source(src)

    @staticmethod
    def clone_fixtures(path):
        path.mkdir(parents=True)
        for name in builder.FILES:
            src = builder.SOURCE / name
            dst = path / name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dst)
        return path


if __name__ == "__main__":
    unittest.main()
