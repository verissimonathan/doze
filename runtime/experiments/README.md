# Revisão semanal em três implementações

A partir de runtime/, execute

```sh
docker build -f experiments/Dockerfile -t ano27-experiment .
docker run --rm --network none ano27-experiment
```

A primeira etapa executa o grafo TypeScript no Node 22 e salva os resultados. A segunda compara a primeira linha da revisão do runtime Python com esses resultados, uma resposta de FunctionModel no Pydantic AI e uma expectativa explícita. As três entradas usam a semana 4 e distinguem ausência de plano, zero de execução e 75% de execução. Nenhuma chave é necessária.

| Opção | O que foi exercitado | Consequência para o piloto |
| --- | --- | --- |
| LangGraph Python | Fluxo local com checkpoint SQLite e interrupção | Reutiliza as validações da API e permite retomar decisões |
| LangGraph TypeScript | Nó puro com estado tipado | Pode compartilhar tipos com o núcleo se o fluxo migrar para Node |
| Pydantic AI | Agente com modelo determinístico que lê a mensagem | Permite testar uma troca com o modelo sem acesso externo |

Manter o runtime Python no piloto porque a retomada já tem cobertura de testes nessa implementação. O recorte avalia a consistência do resumo. Não mede desempenho, custo, qualidade de modelos reais ou persistência nas duas variantes.

Resultado observado em Docker com a etapa de comparação sem rede — as três implementações produziram as mesmas linhas nos três casos (Sem nota, 0%, 75%).
