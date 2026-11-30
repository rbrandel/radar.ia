# Radar IA Labs · Etapa 1

Painel experimental do Radar de IAs para comparar análises independentes e simular a curadoria editorial. Os candidatos, análises e decisões iniciais são fictícios.

## Executar localmente

Na raiz do repositório, com Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory radarialabs
```

Abra <http://127.0.0.1:8000/>. O painel usa HTML, CSS e JavaScript nativo e carrega somente JSON do servidor local. As decisões são salvas no navegador e no endereço usados na sessão. Para restaurar os exemplos, limpe os dados desse endereço no navegador.

## Arquitetura

| Arquivos | Função |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Painel responsivo, comparação, fila e histórico |
| `config/settings.example.json` | Parâmetros editoriais e pesos, sem credenciais |
| `schemas/` | Contratos JSON Draft 2020-12 para candidatos, análises, consolidações e decisões |
| `data/` | Entradas fictícias e saída consolidada reproduzível |
| `prompts/` | Instruções independentes para ChatGPT e Claude |
| `scripts/` | Validação offline e geração da saída consumida pelo painel |
| `docs/` | Fluxo editorial, critérios e limites de segurança |

## Validar e regenerar os dados

O painel não exige dependências. A validação de contratos usa `jsonschema`, que deve estar instalado no ambiente Python para executar o script. A execução dos validadores funciona offline.

```sh
python3 -m pip install -r radarialabs/scripts/requirements.txt
python3 radarialabs/scripts/validate_candidates.py
python3 radarialabs/scripts/consolidate.py --check
```

Depois de editar candidatos, análises ou critérios, execute `python3 radarialabs/scripts/consolidate.py` para regenerar o JSON consolidado.

## Limitações e evolução

O histórico local serve para demonstração e pode ser editado ou apagado no navegador. Não há autenticação, sincronização entre dispositivos, verificação de links nem chamadas a modelos. A comparação verifica igualdade de campos estruturados. Os resumos ficam lado a lado para interpretação humana.

Os contratos por ID permitem adicionar um coletor de fontes confiáveis e adaptadores de API que gravem análises independentes. Em uma etapa posterior, um serviço editorial autenticado pode persistir decisões e expor consolidações versionadas para a Rota.IA. Qualquer publicação no Radar depende de fluxo e autorização próprios. Veja [fluxo editorial](docs/workflow.md) e [segurança](docs/security.md).

## Etapa 2.2 — Fechamento do ciclo editorial (manual)

O painel contém uma seção separada de **Análises reais e decisão editorial**. Importe o lote de notícias selecionadas na triagem, importe os JSONs independentes do ChatGPT e Claude, veja notas, consensos e divergências e registre sua decisão com justificativa. A exportação da curadoria é um arquivo local, **não publica matérias** e não substitui o formato da produção.

Leia [as instruções de análise e decisão](docs/etapa2-analise-real.md). Execute os testes com `node --test radarialabs/tests/review-workflow.test.mjs`. O painel demonstrativo e sua base fictícia permanecem separados.

## Etapa 3 — Automação assistida

Os scripts experimentais `scripts/assist_pipeline.py` preparam solicitações independentes para ChatGPT e Claude e validam/comparam os retornos sem APIs nem publicação. Consulte [o roteiro da Etapa 3](docs/etapa3-automacao-assistida.md). Os arquivos gerados devem ficar fora da pasta pública do painel e não devem ser enviados ao GitHub.
