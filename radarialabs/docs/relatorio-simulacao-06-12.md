# Relatório de preparação da simulação — Radar de IAs, 06/12/2026

**Data:** 04/12/2026 (horário de Brasília)  
**Status:** conferência lógica e teste de estrutura realizados; **execução do publicador Python real ainda PENDENTE no ambiente Codex**.  
**Autorização:** editor aprovou os textos para **simulação técnica somente**. **Não autorizou merge, deploy, publicação ou alterações na branch main**.

## Referência exata dos arquivos de produção consultados

- `main:data.json`, blob SHA `854eb559b964c3a58770a81c43f6cbfab691eef1` (edição 29/11, 20 lançamentos ativos).
- `main:arquivo_historico.json`, blob SHA `18658a5b6b45d58030b90494bc1faa5d1a17e586` (27 itens).
- `main:mesclar.py`, blob SHA `417d86b93c883c30bd27e99cd41d1c40e5059054`.
- `release/2026-12-06:radarialabs/data/edicao-2026-12-06/rascunho-lancamentos-publicos.json`.

## Conferência estática das regras do publicador

| Métrica | Resultado preliminar |
| --- | ---: |
| Itens iniciais ativos em main | 20 |
| Novos registros autorizados para revisão | **3** |
| Atualizações por mesmo nome + organização | **0** |
| Removidos da janela ativa de 21 dias em 06/12 | **8** |
| Itens ativos previstos após o corte | **15** |
| Arquivo histórico inicial | **27** |
| Violações de limite de tamanho / categoria / licença / perfil | **0** |
| DeepL Aure v2 na seleção de domingo | **Não** |

Data de corte da janela: `2026-11-15`. Os 8 itens mais antigos deverão migrar para arquivo pelo comportamento normal de `mesclar.py`. **Esses são números da conferência lógica**, não saída real do processo Python; o resultado pode mudar se `main` receber novos commits.

## Simulador de isolamento preparado

- Script `radarialabs/scripts/simulate_release.py` — não cria arquivos na raiz.
- Usa os blobs de `origin/main` com `git show` (leitura) para obter `mesclar.py`, `data.json`, `index.html`, `arquivo_historico.json`.
- Cria um `novos-2026-12-06.json` **somente dentro de uma pasta temporária descartável** a partir dos três itens revisados.
- Executa o publicador real com `--simular --hoje 2026-12-06`, exige retorno zero e a marca `[SIMULAÇÃO]`.
- Confere SHA-256 de todos os arquivos temporários antes/depois do teste, detectando mutações.
- Falha se detectar itens fora da pauta, DeepL na edição, dados incompatíveis ou duplicatas de nome/organização na `main`.
- Não executa `git checkout`, `git push`, commit, deploy, Supabase, network API de terceiros ou qualquer operação em `main`.

## Passo de execução no Codex Cloud (branch de release)

Trabalhar com a branch `release/2026-12-06`, preservando arquivos modificados localmente. Confirmar `git status` antes de qualquer operação. **Não rebasear nem fazer merge** nesta etapa.

```bash
git status --short
git fetch origin main
python3 -m unittest discover -s radarialabs/tests -p 'test_simulate_release.py' -v
python3 -m unittest discover -s radarialabs/tests -p 'test_prepare_release.py' -v
python3 radarialabs/scripts/simulate_release.py
git status --short
```

`git fetch origin main` atualiza a referência remota **`origin/main`**, mas não modifica a branch local `main` nem cria commit. O script nunca escreve em qualquer checkout ou branch. Se o Codex identificar arquivos locais pré-existentes, deve preservá-los; não usar `reset --hard` nem `clean -fd`.

**Aprovação do teste:** todos os testes passam, o simulador retorna `APROVADO`, imprime `[SIMULAÇÃO]` e o `git status` depois da execução não mostra novos arquivos ou alterações em relação ao status inicial. Anotar SHA da referência `origin/main` usada e saída original do publicador.

## Escopo específico das matérias

A execução acima testa **somente os três lançamentos do `data.json`**. As duas matérias completas são arquivos de rascunho em `radarialabs/data/edicao-2026-12-06/rascunho-materias-publicas.json`, com `status: rascunho` e `publicada_em: null`. O publicador dominical `mesclar.py` **não as publica**; dependem de fluxo separado via editor de matérias, que também exige autorização de publicação distinta.

## Próximas barreiras

1. Aprovação da execução real do simulador e rechecagem da versão de `main`.
2. Revisão final do pacote resultante e ausência de colisões.
3. Se a simulação passar, **solicitar autorização explícita e separada** antes de gravar qualquer conteúdo em `main`.
4. Para as duas matérias, decidir o processo de publicação pelo administrador do site sem inserir rascunhos em `noticias.json` manualmente.
5. Nenhum agendamento, deploy, aprovação automática ou publicação é criado por este documento.
