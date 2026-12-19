# Doze • Plano de produto e arquitetura

## Visão de negócio

Quem quer executar um plano de 12 semanas precisa saber o que cabe hoje, o que foi cumprido e quando vale mudar a estratégia. A pessoa escolhe as áreas da vida, acompanha o efeito das táticas e delega trabalho mantendo a decisão final. O histórico permanece na instalação escolhida mesmo quando ela troca de assistente.

O primeiro público é quem já planeja por ciclos e usa um assistente para organizar a rotina. A primeira experiência para validar é a revisão semanal. Medir quantas pessoas chegam à segunda revisão, quantos rascunhos são aprovados e quantas ações externas precisaram de correção. A hipótese comercial é oferecer hospedagem, manutenção e backups gerenciados para quem prefere evitar a instalação. Preço e demanda ainda precisam de validação.

## Mapa da entrega

| Frente | Implementação | Evidência |
| --- | --- | --- |
| Interface e acesso | Tema, busca, orientação inicial, recuperação e confirmação de e-mail | [Interface](docs/interface.md) |
| Planejamento | Visão anual, táticas, recorrência, evidências, encontros e semana 13 | [Especificação](docs/especificacao.md) |
| Clientes | HTTP v1, OpenAPI, MCP, OAuth, plugin e terminal | [MCP](docs/mcp.md) |
| Agentes | Modelos, memória, limites, repasses e checkpoints | [Agentes](docs/agentes.md) |
| Integrações | Gatilhos, SMTP, webhooks e adaptadores Composio | [Operação](docs/operacao.md) |
| Execução isolada e comunidade | Python, Node, artefatos, testes e contribuição | [Validação](docs/validacao.md) |

## Estado da implementação

O piloto local implementa a interface responsiva, API, MCP, plugin, autenticação, lembretes, exportação, importação, agentes com aprovação e adaptador de publicação. Consulte [arquitetura](docs/arquitetura.md), [especificação](docs/especificacao.md) e [instalação](README.md). As seções de visão descrevem também o que se pretende avaliar ao longo das 12 semanas. O cronograma é um roteiro de validação com pessoas.

O experimento em [três runtimes](runtime/experiments/README.md) cobre a consistência do resumo semanal. A escolha inicial é LangGraph Python com validação por Pydantic. Conferir persistência e falhas nas alternativas, latência e custo com modelos reais antes de qualquer decisão de longo prazo.

**Pergunta do produto** — Quando abro o app, consigo decidir em poucos segundos o que fazer, o que delegar e o que precisa da minha aprovação?

## Decisões de produto

- Cada pessoa define suas áreas de vida e seus objetivos. Pode focar em uma área, combinar várias ou começar pelo objetivo e organizar depois. Nenhuma área predefinida é obrigatória.
- A interface visual e os clientes via MCP, API ou plugin são caminhos de execução. Conversas podem acontecer no assistente que a pessoa já usa. O produto mantém o plano confirmado, versões, evidências e resultados entre sessões.
- Um produto open source com duas formas de uso, cloud gerenciada e instalação própria. O piloto usa a licença MIT. O piloto em Vercel e Neon usa o modo local. A topologia com worker separado está no [guia de operação](docs/operacao.md).

## Distribuição e identidade

| Modalidade | Instância | Autorização |
| --- | --- | --- |
| Cloud | Serviço compartilhado com URL MCP estável | Cada pessoa autoriza o cliente para um espaço e um conjunto de ações |
| Self-hosted remoto | Domínio HTTPS de quem instalou | A própria instalação controla contas, autorizações e dados |
| Self-hosted local | Computador ou rede privada | Cliente local compatível ou conexão remota por túnel compatível |

O endereço seleciona a instalação. A autorização identifica a pessoa e o que o cliente pode fazer. O MCP remoto usa OAuth com acesso revogável por cliente. Não aceitar a identidade fornecida pelo modelo como prova de acesso. Plugins podem oferecer instruções e atalhos e devem permitir configurar a instância quando o cliente suportar.

A instalação própria usa Docker Compose, web, worker e PostgreSQL. Planejamento, execução e revisão devem funcionar sem conta na cloud do projeto, chave de IA ou Composio. Conectar um modelo externo pode enviar a ele os dados consultados. Explicar esse fluxo ao autorizar. Prever exportação e importação entre instalações, sem sincronização automática no piloto.

## Um ciclo real

Visão anual → objetivo de 12 semanas → tática recorrente → compromisso com data → evidência de execução → revisão semanal.

Exemplo hipotético. Quero gerar 12 conversas qualificadas sobre consultoria em IA. Vou publicar dois posts e responder aos interessados toda sexta. O placar mede compromissos cumpridos. Registro as conversas separadamente. Se cumprir os três compromissos sem gerar conversas por várias semanas, o produto deve me ajudar a rever a estratégia.

- **Hoje** mostra o próximo compromisso, a razão para fazê-lo e as aprovações pendentes. A ação principal muda conforme o estado da tarefa. O celular é o ponto de partida.
- **Semana** mostra a capacidade disponível, compromissos por dia e o placar. Ao confirmar a semana, salvo o plano original. Mudanças ficam visíveis. Extras aparecem à parte. Semana sem plano fica sem nota.
- **Ciclo** mostra a trajetória do indicador, as 12 semanas e as decisões tomadas nas revisões. A visão anual agrupa ciclos e deixa intervalos livres.
- **Agentes** reúne configurações, conexões, histórico, custo e botão de pausa. A delegação também pode começar dentro da tarefa.

## Arquitetura implementada

O núcleo TypeScript é consumido pela interface React, pela API HTTP e pelo servidor MCP. O worker usa o runtime Python privado. O diagrama de implantação e o fluxo de retomada estão no [desenho de arquitetura](docs/arquitetura.md).

### Contrato mínimo

| Intenção | Ferramenta MCP | Regra compartilhada com a API |
| --- | --- | --- |
| Definir objetivo | create_goal | Associar ao ciclo e à área escolhida, se houver |
| Entender a semana | get_week | Retornar apenas o plano autorizado e seu fuso |
| Sugerir mudanças | propose_week | Criar uma proposta sem alterar compromissos |
| Registrar execução | complete_commitment | Exigir evidência quando a tática pedir e ignorar repetição |
| Preparar conteúdo | create_draft | Associar versão e compromisso |
| Revisar semana | review_week | Calcular execução pelo plano confirmado e exibir evolução do resultado separadamente |
| Consultar delegação | get_run | Mostrar estado, artefatos e custo disponível |

Permitir confirmação de planos por canais com confirmação humana verificável. Quando o cliente não oferecer esse recurso, abrir a proposta no app. No piloto, aprovar publicações no app. Identificar usuário e espaço pelas permissões autenticadas. Registrar o cliente e o agente que atuaram em nome do usuário. Testar isolamento entre duas contas desde o primeiro fluxo.

### Regras e agentes

Uma regra tem gatilho, condição e ação. Exemplo de lembrete sem IA — se o compromisso ainda estiver aberto duas horas antes do prazo, enviar um e-mail. Respeitar fuso, horários silenciosos, preferências e cancelamento. Revalidar a condição antes do envio.

Um agente tem objetivo, contexto permitido, ferramentas, modelo, limite de custo, prazo, gatilho e critério de sucesso. Começar com um modelo de agente editorial configurável. Uma execução pode produzir vários artefatos. Manter o estado do compromisso independente da execução.

1. Segunda às 8h, o worker identifica um post pendente e reserva a execução para aquela ocorrência.
2. O agente lê o objetivo e referências autorizadas e entrega um rascunho. A execução aguarda revisão sem manter um processo ligado.
3. A pessoa confere mídia, legenda, conta e horário. A aprovação vale para essa versão exata. Editar invalida a aprovação.
4. Na hora marcada, verificar pausa, autorização e versão. Publicar via Composio. Se a resposta for incerta, consultar o destino antes de tentar novamente.
5. Guardar o identificador da publicação e concluir o compromisso de publicar. Em caso de falha, explicar o que falta e oferecer retomada.

O worker mantém chaves em cofre e chama modelos pelo servidor. Evitar segredos em prompts e logs. Para rodar código gerado, criar ambiente descartável com limites de memória, CPU e duração, sem rede por padrão, com entrada e saída de arquivos controladas. A sandbox devolve artefatos. A publicação continua sob controle do núcleo.

## Roteiro de validação em 12 semanas

| Semanas | Entrega | Como verificar |
| --- | --- | --- |
| 1–2 | Protótipo navegável de Hoje, Semana e revisão com dados pessoais | Planejar e simular uma semana no celular |
| 3–4 | Login, persistência, recorrência, placar e lembretes | Usar por uma semana e testar alteração de prazo, fuso e duplicidade |
| 5–6 | API e MCP com autorização por escopo | Concluir via MCP uma tarefa criada na web, conferir a nota na web e impedir acesso cruzado nas duas modalidades |
| 7–8 | Agente editorial com chave própria e execução agendada | Receber rascunho com app fechado, verificar custo e testar pausa |
| 9–10 | Composio, aprovação e publicação em conta de teste | Simular falha, edição e repetição antes de testar publicação autorizada |
| 11–12 | Sandbox para renderizar um card a partir de código e piloto com poucas pessoas | Validar limites, revisar erros e observar uma revisão semanal sem ajuda |

Em cada etapa, guardar uma decisão de arquitetura, um teste de falha e uma evidência de uso para o estudo de caso. Medir tempo até a primeira semana planejada, revisões concluídas, custo por entrega aprovada e ações duplicadas ou sem autorização. Meta de segurança para as duas últimas ocorrências indesejadas é zero.

## Referências para revalidar antes da integração

- [Placar do 12 Week Year](https://12weekyear.com/wp-content/uploads/2017/02/Facilitators-Guide-Process-Control-Measurement.pdf)
- [MCP no Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) e [MCP no ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
- [Cobrança OpenAI](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) e [cobrança Anthropic](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan)
- [Composio](https://docs.composio.dev/reference) e [Instagram](https://docs.composio.dev/toolkits/instagram)
