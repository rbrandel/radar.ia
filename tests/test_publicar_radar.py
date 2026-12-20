import datetime as dt
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import publicar_radar as pub

DAY = "2026-12-27"
BASE = Path(__file__).resolve().parents[1]
NOW = dt.datetime(2026, 12, 27, 8, 0, tzinfo=pub.BRT)
ITEM = {"d": "2026-12-26", "n": "Teste editorial fictício", "o": "Laboratório",
        "c": "agentes", "p": "dev", "l": "nao-informada", "s": "Descrição",
        "a": "Vantagem", "t": "Teste", "f": {"n": "Fonte", "u": "https://example.org"}}


class GateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        shutil.copy(BASE / "mesclar.py", self.root)
        self.write(self.root / "data.json", {"edicao": "20 de Dezembro de 2026",
                   "data_checagem": "2026-12-20", "lancamentos": [], "janela_dias": 21})
        self.write(self.root / "arquivo_historico.json", [])
        (self.root / "index.html").write_text('<script type="application/json" id="radar-fallback">{}</script>')
        self.package, self.approval, self.receipt = pub.date_paths(self.root, DAY)

    def write(self, path, value):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")

    def approve(self, items=None):
        self.write(self.package, [ITEM] if items is None else items)
        self.write(self.approval, {"edicao": DAY, "status": "aprovado",
            "aprovado_por": pub.OWNER, "aprovado_em": "2026-12-26T18:00:00-03:00",
            "arquivo": self.package.name, "sha256": hashlib.sha256(self.package.read_bytes()).hexdigest()})

    def snapshot(self):
        return {str(p.relative_to(self.root)): p.read_bytes()
                for p in self.root.rglob("*") if p.is_file()}

    def assert_blocked(self, now=NOW):
        before = self.snapshot()
        with self.assertRaises((pub.GateError, subprocess.CalledProcessError)):
            pub.prepare(self.root, now)
        self.assertEqual(before, self.snapshot())

    def test_sabado(self):
        self.approve()
        before = self.snapshot()
        self.assertEqual(pub.prepare(self.root, NOW - dt.timedelta(days=1)), "fora-da-janela")
        self.assertEqual(before, self.snapshot())

    def test_domingo_antes_das_oito(self):
        self.approve()
        before = self.snapshot()
        self.assertEqual(pub.prepare(self.root, NOW - dt.timedelta(seconds=1)), "fora-da-janela")
        self.assertEqual(before, self.snapshot())

    def test_sem_pacote(self):
        self.assertEqual(pub.prepare(self.root, NOW), "sem-aprovacao")

    def test_pacote_sem_aprovacao(self):
        self.write(self.package, [ITEM])
        self.assert_blocked()

    def test_hash_divergente(self):
        self.approve()
        self.write(self.package, [dict(ITEM, s="alterado")])
        self.assert_blocked()

    def test_aprovacao_futura(self):
        self.approve()
        obj = pub.read(self.approval)
        obj["aprovado_em"] = "2026-12-27T09:00:00-03:00"
        self.write(self.approval, obj)
        self.assert_blocked()

    def test_aprovador_divergente(self):
        self.approve()
        obj = pub.read(self.approval)
        obj["aprovado_por"] = "Outra pessoa"
        self.write(self.approval, obj)
        self.assert_blocked()

    def test_duplicidade_no_pacote(self):
        self.approve([ITEM, dict(ITEM, n=ITEM["n"].upper())])
        self.assert_blocked()

    def test_duplicidade_no_catalogo(self):
        self.approve()
        obj = pub.read(self.root / "data.json")
        obj["lancamentos"] = [ITEM]
        self.write(self.root / "data.json", obj)
        self.assert_blocked()

    def test_duplicidade_historica(self):
        self.approve()
        self.write(self.root / "arquivo_historico.json", [ITEM])
        self.assert_blocked()

    def test_schema_invalido_mesclar(self):
        self.approve([dict(ITEM, c="invalido")])
        self.assert_blocked()

    def test_simulacao_preserva_arquivos(self):
        self.approve()
        before = self.snapshot()
        self.assertEqual(pub.prepare(self.root, NOW, simulate=True), "simulado")
        self.assertEqual(before, self.snapshot())

    def test_publica_e_retry_sem_duplicar(self):
        self.approve()
        self.assertEqual(pub.prepare(self.root, NOW), "processado")
        self.assertFalse(self.package.exists())
        self.assertTrue(self.approval.exists())
        self.assertTrue(self.receipt.exists())
        data = pub.read(self.root / "data.json")
        self.assertEqual(data["data_checagem"], DAY)
        self.assertEqual(len(data["lancamentos"]), 1)
        before = self.snapshot()
        self.assertEqual(pub.prepare(self.root, NOW + dt.timedelta(minutes=17)), "ja-processado")
        self.assertEqual(before, self.snapshot())

    def test_atraso_no_domingo(self):
        self.approve()
        self.assertEqual(pub.prepare(self.root, NOW + dt.timedelta(hours=3)), "processado")

    def test_preserva_pacote_futuro_e_antigo(self):
        self.approve()
        future = self.root / "novos-2027-01-03.json"
        old = self.root / "novos-2026-12-20.json"
        self.write(future, [])
        self.write(old, [])
        self.assertEqual(pub.prepare(self.root, NOW), "processado")
        self.assertTrue(future.exists() and old.exists())

    def test_segunda_nao_publica(self):
        self.approve()
        before = self.snapshot()
        self.assertEqual(pub.prepare(self.root, NOW + dt.timedelta(days=1)), "fora-da-janela")
        self.assertEqual(before, self.snapshot())

    def test_checagem_sem_novidades(self):
        self.approve([])
        self.assertEqual(pub.prepare(self.root, NOW), "processado")
        self.assertEqual(pub.read(self.receipt)["quantidade"], 0)

    def test_recibo_inconsistente(self):
        self.approve()
        self.write(self.receipt, {"edicao": DAY, "sha256": "0" * 64})
        self.assert_blocked()

    def test_auditoria_segunda_detecta_atraso(self):
        self.approve()
        before = self.snapshot()
        with self.assertRaises(pub.GateError):
            pub.audit_monday(self.root, NOW + dt.timedelta(days=1))
        self.assertEqual(before, self.snapshot())

    def test_auditoria_segunda_nao_publica_sem_aprovacao(self):
        before = self.snapshot()
        pub.audit_monday(self.root, NOW + dt.timedelta(days=1))
        self.assertEqual(before, self.snapshot())

    def test_auditoria_segunda_confere_recibo(self):
        self.approve()
        pub.prepare(self.root, NOW)
        with patch.object(pub, "verify_public") as verify:
            pub.audit_monday(self.root, NOW + dt.timedelta(days=1))
            verify.assert_called_once()

    def test_verificacao_publica_sucesso(self):
        self.approve()
        pub.prepare(self.root, NOW)
        payloads = [(self.root / "data.json").read_bytes(), (self.root / "index.html").read_bytes()]
        class Response:
            def __init__(self, content): self.content = content
            def __enter__(self): return self
            def __exit__(self, *_): pass
            def read(self): return self.content
        with patch.object(pub.urllib.request, "urlopen", side_effect=[Response(p) for p in payloads]):
            pub.verify_public(self.root, NOW, attempts=1, delay=0)

    def test_verificacao_publica_falha(self):
        self.approve()
        pub.prepare(self.root, NOW)
        before = self.snapshot()
        with patch.object(pub.urllib.request, "urlopen", side_effect=OSError("offline")):
            with self.assertRaises(pub.GateError):
                pub.verify_public(self.root, NOW, attempts=1, delay=0)
        self.assertEqual(before, self.snapshot())


if __name__ == "__main__":
    unittest.main()
