"""Testes offline do verificador de acesso anônimo (nenhuma requisição HTTP)."""
import importlib.util
from pathlib import Path
import unittest

SOURCE = Path(__file__).resolve().parents[1] / "scripts/check_private_access.py"
spec = importlib.util.spec_from_file_location("radarlabs_access_probe", SOURCE)
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)
BASE = "https://homologacao.example.org/"
LOGIN = "equipe.cloudflareaccess.com"

class PrivateAccessProbeTests(unittest.TestCase):
    def test_http_200_is_exposure(self):
        self.assertEqual(probe.classify(200,None,BASE,LOGIN),"EXPOSIÇÃO/PENDÊNCIA")

    def test_anonymous_403_is_blocked(self):
        self.assertEqual(probe.classify(403,None,BASE,LOGIN),"BLOQUEADO")

    def test_external_redirect_is_not_a_login_proof(self):
        self.assertEqual(probe.classify(302,"https://malicious.example.net/login",BASE,LOGIN),
                         "EXPOSIÇÃO/PENDÊNCIA")

    def test_explicit_cloudflare_login_host_is_accepted(self):
        self.assertEqual(probe.classify(302,"https://equipe.cloudflareaccess.com/cdn-cgi/access/login",BASE,LOGIN),
                         "LOGIN")

    def test_host_relative_access_login_allowed(self):
        self.assertEqual(probe.classify(302,"/cdn-cgi/access/login",BASE,LOGIN),"LOGIN")

    def test_404_only_allowed_for_absent_private_files(self):
        self.assertEqual(probe.classify(404,None,BASE,LOGIN,excluded=True),"NÃO EXISTE")
        self.assertEqual(probe.classify(404,None,BASE,LOGIN,excluded=False),
                         "EXPOSIÇÃO/PENDÊNCIA")

    def test_base_requires_https_and_no_credentials(self):
        for url in ["http://homologacao.example.org/",
                    "https://user:pass@homologacao.example.org/",
                    "https://homologacao.example.org/path",
                    "https://homologacao.example.org/?secret=1"]:
            with self.assertRaises(ValueError):
                probe.validate_base(url, LOGIN)

if __name__ == "__main__":
    unittest.main()
