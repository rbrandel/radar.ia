"""Regressões sem rede: execução da edição genérica em sandbox e bloqueios de publicação."""
import contextlib
import copy
import importlib.util
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main, mock

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/simulate_weekly_release.py"
spec = importlib.util.spec_from_file_location("radar_weekly_sim", SCRIPT)
sim = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sim)

ITEM = {
    "d": "2026-12-14", "n": "Exemplo simulado", "o": "Exemplo",
    "c": "agentes", "p": "dev", "l": "nao-informada",
    "s": "Resumo simulado", "a": "Teste", "t": "Validar localmente",
    "f": {"n": "Fonte exemplo", "u": "https://example.org"}
}
DRAFT = {
    "edition": "2026-12-20", "draft_only": True,
    "selection_approved_by_editor": True,
    "editorial_texts_approved_for_simulation": True,
    "publication_enabled": False, "publication_authorized": False,
    "items_for_review": [ITEM]
}
STUB = (
    "print('[SIMULAÇÃO] Edição: 20 de Dezembro de 2026')\n"
    "print('  novos: 1 | atualizados: 0 | enviados ao arquivo: 3')\n"
    "print('  ativos no radar: 19 | arquivados no total: 47')\n"
)
FILES = {
    "mesclar.py": STUB.encode(),
    "data.json": json.dumps({"data_checagem": "2026-12-13", "lancamentos": []}).encode(),
    "arquivo_historico.json": b"[]",
    "index.html": b"<html></html>"
}


class TestWeeklySimulation(TestCase):
    def test_gate_approval_is_required(self):
        for key, wrong in (
            ("editorial_texts_approved_for_simulation", False),
            ("selection_approved_by_editor", False),
            ("publication_enabled", True),
            ("publication_authorized", True),
            ("draft_only", False)
        ):
            body = copy.deepcopy(DRAFT)
            body[key] = wrong
            with self.subTest(key=key), self.assertRaises(ValueError):
                sim.validate_draft(body, "2026-12-20")

    def test_reject_wrong_date_and_shape(self):
        body = copy.deepcopy(DRAFT)
        body["edition"] = "2026-12-13"
        with self.assertRaises(ValueError):
            sim.validate_draft(body, "2026-12-20")
        body = copy.deepcopy(DRAFT)
        body["items_for_review"][0]["unexpected"] = True
        with self.assertRaises(ValueError):
            sim.validate_draft(body, "2026-12-20")

    def test_isolated_simulation_does_not_write_snapshot(self):
        with TemporaryDirectory() as folder:
            draft = Path(folder) / "draft.json"
            draft.write_text(json.dumps(DRAFT), encoding="utf-8")
            with mock.patch.object(sim, "rev_parse", return_value="f" * 40), \
                 mock.patch.object(sim, "git_bytes", side_effect=lambda ref, name: FILES[name]):
                out = io.StringIO()
                with contextlib.redirect_stdout(out):
                    result = sim.simulate(draft, "2026-12-20", "origin/main")
                self.assertEqual(result["new"], 1)
                self.assertEqual(result["updated"], 0)
                self.assertEqual(result["archived"], 3)
                self.assertIn("NÃO concede autorização", out.getvalue())

    def test_simulator_detects_write_even_if_stdout_success(self):
        malicious = ("from pathlib import Path\n"
                     "Path(__file__).with_name('data.json').write_text('ALTERADO')\n" + STUB)
        with TemporaryDirectory() as folder:
            draft = Path(folder) / "draft.json"
            draft.write_text(json.dumps(DRAFT), encoding="utf-8")
            modified = dict(FILES, **{"mesclar.py": malicious.encode()})
            with mock.patch.object(sim, "rev_parse", return_value="f"*40), \
                 mock.patch.object(sim, "git_bytes", side_effect=lambda ref, name: modified[name]):
                with self.assertRaisesRegex(RuntimeError, "alterados"):
                    sim.simulate(draft, "2026-12-20", "origin/main")

    def test_prevents_duplicate_updates_for_new_release(self):
        stub = STUB.replace("novos: 1 | atualizados: 0", "novos: 0 | atualizados: 1")
        with TemporaryDirectory() as folder:
            draft = Path(folder) / "draft.json"
            draft.write_text(json.dumps(DRAFT), encoding="utf-8")
            modified = dict(FILES, **{"mesclar.py": stub.encode()})
            with mock.patch.object(sim, "rev_parse", return_value="f"*40), \
                 mock.patch.object(sim, "git_bytes", side_effect=lambda ref, name: modified[name]):
                with self.assertRaisesRegex(RuntimeError, "inconclusiva"):
                    sim.simulate(draft, "2026-12-20", "origin/main")

    def test_reject_if_main_already_checked_edition(self):
        with TemporaryDirectory() as folder:
            draft = Path(folder) / "draft.json"
            draft.write_text(json.dumps(DRAFT), encoding="utf-8")
            modified = dict(FILES, **{"data.json": b'{"data_checagem":"2026-12-20"}'})
            with mock.patch.object(sim, "rev_parse", return_value="f"*40), \
                 mock.patch.object(sim, "git_bytes", side_effect=lambda ref, name: modified[name]):
                with self.assertRaisesRegex(ValueError, "já informa checagem"):
                    sim.simulate(draft, "2026-12-20", "origin/main")


if __name__ == "__main__":
    main()
