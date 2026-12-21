# Runtime interno

Configure RUNTIME_DATABASE_URL para checkpoints compartilhados no PostgreSQL e bloqueio por execução. Sem essa variável, use uma única instância com volume SQLite persistente em /data para UID 10001. Proteja os checkpoints, que contêm os textos gerados. Configure RUNTIME_TOKEN no núcleo e no runtime. Mantenha a porta 8000 na rede privada. GET /health responde sem autenticação.

POST /runs recebe Bearer e JSON com id global único, kind (review, editorial, planner, architect, coach ou research), instructions, context (cycle, week, score, goals, tasks), provider (local, openai ou anthropic) e apiKey para provedores externos. O núcleo deve limitar o contexto aos dados autorizados e enviar segredos apenas via apiKey. O modo local usa modelos de texto fixos e inclui as instruções literalmente. Os demais enviam instruções e contexto ao provedor. OPENAI_MODEL e ANTHROPIC_MODEL permitem escolher modelos compatíveis. usage informa tokens e estimativa de custo remoto conforme a [tarifa configurada](../docs/agentes.md).

O LangGraph interrompe a execução após gerar o texto. POST /runs/{id}/decision recebe decision igual a approve ou reject. Cabe ao núcleo verificar a autorização humana. A resposta inclui text, status e usage. Repetir o pedido original retorna o estado salvo. Conflitos retornam 409. Uma queda entre a resposta externa e o checkpoint pode causar nova cobrança na tentativa seguinte.

## Testes e card experimental

Execute nesta pasta com Docker e Python 3 no host.

```sh
docker build -t ano27-runtime-test .
docker run --rm --network none -v "$PWD:/app:ro" ano27-runtime-test python -m unittest -v
python3 card.py 'Semana 1' 'Três compromissos cumpridos' > card.svg
```

O utilitário independente usa um template fixo com texto escapado, limitado a três linhas de título e nove de corpo. O contêiner descartável recebe os textos pela entrada padrão, sem rede ou volumes. O host limita a espera a 12 segundos. Não há execução de código arbitrário nem integração do card com o app. Mantenha o socket Docker fora do runtime.
