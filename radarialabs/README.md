# Radar IA Labs

Laboratório experimental e isolado do Radar de IAs (`rbrandel/radar.ia`).

## Objetivo
Experimentar a coleta de candidatos, análises independentes de ChatGPT e Claude, consolidação de divergências e curadoria humana **antes** de qualquer integração à publicação.

## Estrutura
- `config/settings.example.json`: parâmetros não sensíveis.
- `schemas/candidate.schema.json`: formato de entrada.
- `data/candidates.example.json`: amostra fictícia explicitamente marcada.
- `prompts/`: instruções para análises independentes.
- `scripts/validate_candidates.py`: validação offline com biblioteca padrão Python.
- `docs/workflow.md`: etapas e pontos de aprovação.
- `docs/security.md`: limites operacionais.

## Uso local
```bash
python3 radarialabs/scripts/validate_candidates.py radarialabs/data/candidates.example.json
```

## Regras de isolamento
1. Não importar nem sobrescrever `data.json`, `noticias.json` ou arquivos do site.
2. Nenhum script deste laboratório publica conteúdo automaticamente.
3. Não colocar tokens ou credenciais no Git.
4. Toda notícia precisa de data e fonte primária verificáveis antes de publicação.
5. Não executar automações do Radar em produção a partir da branch experimental.

## Próximas etapas
Criar adaptador para candidatos reais; armazenar análises estruturadas; comparar divergências; montar painel privado de curadoria; integrar publicação mediante autorização explícita.
