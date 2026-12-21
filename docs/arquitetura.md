# Doze por dentro

O Doze mantém um plano que continua existindo quando a conversa acaba. A interface, um script e um assistente consultam a mesma instalação. Uma conta pode ter vários ciclos e seleciona um por vez. O servidor identifica a conta pela credencial apresentada. O modelo nunca escolhe o titular.

## Mapa de implantação

```mermaid
flowchart TB
  H[Pessoa] --> UI[React + Vite]
  UI -->|cookie HttpOnly| API
  Script -->|Bearer pessoal| API
  Client[Assistente remoto] -->|OAuth + PKCE| MCP
  Plugin[Claude Code ou CLI local] -->|stdio| MCP
  MCP[SDK MCP em Node] -->|API v1| API[Express + Zod]
  MCP -->|autorizações cifradas| DB
  API --> Core[Domínio TypeScript]
  Core --> DB[(PostgreSQL)]
  API -->|links de acesso| SMTP
  API -->|vínculo por titular| Composio
  API -.->|aviso HMAC opcional| Wake[Receptor HTTPS]
  Wake -.->|arquivo de sinalização| Worker
  Worker[Worker Node] <--> DB
  Worker -->|contexto filtrado| Runtime[FastAPI + Pydantic]
  Runtime --> Graph[LangGraph]
  Graph <-->|checkpoints| DB
  Graph -->|opcional| Model[OpenAI ou Anthropic]
  Runtime -.->|metadados opcionais| Langfuse
  Worker --> SMTP
  Worker --> Webhook
  Worker --> Composio
  Composio --> Gmail
  Composio --> Calendar[Google Calendar]
  Composio --> Instagram
  Executor[Executor isolado opcional] <--> DB
  Executor -->|stdin| Guest[Python ou Node sem rede]
  Guest -->|stdout limitado| Executor
```

No Compose, o navegador acessa o app em 3000 e o transporte MCP em 3100. O banco e o runtime ficam na rede interna. Para uma instalação pública use TLS na frente dos dois pontos de entrada. O arquivo [operação](operacao.md) explica a separação entre Vercel, Neon, worker, MCP e executor.

## Uma semana vista pelo código

Uma pessoa quer obter 12 conversas qualificadas. Escolhe Carreira, define a meta e planeja duas publicações e uma sessão de respostas por semana. A quantidade de conversas é um indicador de resultado. Publicar e responder são ações sob controle da pessoa.

1. Em [web/main.tsx](../web/main.tsx) a sessão envia createGoal e createTask. [Extensions](../web/Extensions.tsx) amplia o fluxo para séries em dias escolhidos, capacidade e evidência.
2. [server/index.ts](../server/index.ts) autentica a requisição e filtra ações por escopo. [db.edit](../server/db.ts) abre uma transação e bloqueia a linha da conta. [domain.action](../server/domain.ts) valida e altera o plano. A gravação e o evento da ação ficam na mesma transação.
3. Depois de confirmWeek as três ações formam o denominador. Uma quarta ação criada depois é extra. Cumprir duas das três dá 67% mesmo que a extra esteja concluída. Sem compromissos planejados a nota é nula. review salva a nota daquela ocasião. Reabrir uma tarefa altera a execução atual e preserva a nota registrada.
4. progress registra o indicador separadamente e mantém a última medição de cada dia local. Na conversa semanal, meeting guarda parceiro, obstáculo e próxima ação. retrospective documenta decisões para o ciclo seguinte. A semana 13 é uma pausa opcional fora dos 84 dias pontuados.
5. Um assistente chama get_week. O SDK valida o esquema, verifica o escopo e usa o token do usuário para obter a projeção da API. propose_week salva uma proposta. Quem aceita no navegador aciona resolveWeek. O banco aplica as mesmas regras para as tarefas propostas e as criadas à mão.

## Como dois agentes trabalham juntos

```mermaid
sequenceDiagram
  participant H as Pessoa
  participant A as API
  participant P as PostgreSQL
  participant W as Worker
  participant R as LangGraph
  H->>A: Executar analista para uma tarefa
  A->>P: Criar execução A na fila
  W->>P: Reservar contexto autorizado de A
  W->>R: Gerar com ID de A e contexto
  R->>P: Gravar checkpoint e interromper
  R-->>W: Texto, uso e estado waiting
  W->>P: Atualizar histórico e notificar
  H->>A: Aprovar a revisão atual
  A->>P: Enfileirar decisão de A
  W->>R: Retomar o mesmo ID
  R-->>W: approved
  W->>P: Registrar aprovação
  H->>A: Enviar resultado aprovado ao editor
  A->>P: Criar B com origem A e revisão
  W->>P: Revalidar origem e permissões de B
  W->>R: Texto aprovado de A e contexto próprio de B
  R-->>W: Novo texto para decisão humana
```

O repasse é explícito. A pessoa habilita Receber repasses no editor. O domínio rejeita autoenvio, agente pausado, revisão desatualizada e origem sem aprovação. Se A for editada antes da montagem do contexto de B, a revisão diverge e B falha. Uma edição cria uma versão humana que precisa de nova aprovação. Uma publicação já reservada bloqueia a edição. Uma resposta já enviada a um provedor externo não pode ser recolhida.

O grafo em [runtime/main.py](../runtime/main.py) tem dois nós, geração e revisão. interrupt libera o processo enquanto a pessoa decide. Command retoma pelo mesmo thread_id. O congelamento do pedido e a impressão digital impedem misturar solicitações diferentes sob um mesmo identificador. Uma queda depois da inferência e antes do checkpoint ainda pode repetir uma cobrança. Os exemplos de falha estão em [test_main.py](../runtime/test_main.py).

## O que significa memória

| Informação | Local | Quando entra na inferência |
| --- | --- | --- |
| Plano confirmado, metas, tarefas e evidências | accounts.space | Conforme a seleção de ferramentas e objetivo |
| Preferências escritas pela pessoa | memory de cada agente | Somente com a leitura de memória habilitada |
| Instruções e critério de sucesso | Configuração do agente | Na construção do pedido para aquele agente |
| Texto de outro agente | Execução aprovada referenciada por sourceId e sourceRevision | Repasse autorizado e revalidado |
| Pedido congelado | requests | Permite repetir a chamada após interrupção. Removido no tratamento da resposta |
| Posição no grafo, texto, uso e impressão digital | Checkpoints LangGraph | Retomada da mesma execução |
| Chave do modelo | Campo cifrado com DATA_KEY | Decifrada pelo worker para autenticar a chamada. Fica fora do prompt e do checkpoint |

[permitted](../server/agentContext.ts) é o ponto de leitura. Sem seleção explícita, os agentes legados leem ciclo, tarefas e metas. Com apenas a permissão de tarefas, o agente recebe as tarefas da semana e a nota filtrada. Delegar uma tarefa específica limita a lista àquela tarefa e retira a nota. O filtro de objetivo não remove dados do texto livre da visão, das instruções ou do repasse. Revise esses campos ao misturar contextos pessoais e profissionais.

A memória é explícita e editável. Não há busca vetorial, aprendizado automático com conversas nem leitura do histórico do ChatGPT. O modo local calcula respostas por regras. Um provedor conectado interpreta os textos. O titular consegue apagar uma preferência, mas saídas já gravadas podem conter trechos dela. Proteger backups e definir retenção para checkpoints, saídas e eventos antes de receber dados sensíveis.

## Decisões técnicas

| Decisão | Motivo | Custo e sinal de mudança |
| --- | --- | --- |
| Domínio único em TypeScript | A regra de semana confirmada vale para todos os clientes | O documento JSONB inteiro é lido por conta. Separar ciclos ao aumentar a contenção |
| JSONB com bloqueio por conta | Transações simples para ações que alteram vários registros relacionados | O volume de histórico aumenta o custo de leitura. Monitorar tamanho e tempo de bloqueio |
| LangGraph com Pydantic | O grafo mantém a pausa e a retomada. Pydantic valida o contrato Python e separa a chave | Exige operar Python além do Node. Comparar alternativas no [experimento](../runtime/experiments/README.md) |
| PostgreSQL compartilhado | Uma réplica pode retomar o trabalho de outra | Usar conexão direta para locks de sessão. SQLite permanece disponível no runtime avulso |
| Um worker ativo | Reserva simples e previsível para uma instalação pessoal | Uma chamada lenta atrasa a fila. Para escala, indexar próximas ocorrências e particionar os trabalhos |
| Aprovação humana e reserva antes da rede | Uma resposta ambígua não deve gerar duas postagens | Uma operação incerta precisa de reconciliação no destino |
| Executor separado | O app e o runtime não controlam Docker | Operar o executor em host dedicado. Contêineres compartilham o kernel e não equivalem a uma VM por cliente |

## Exercício para estudar

Crie os modelos Analista de evidências e Editor de conteúdo. Execute o primeiro, aprove e envie ao segundo. Compare os dois registros e altere a versão original antes do próximo repasse. Depois rode os testes de [permissões](../tests/agents.test.ts) e [integração](../tests/release.mjs). Para entender a fronteira entre o cliente e o servidor, acompanhe uma chamada de complete_commitment em [tools.ts](../integrations/tools.ts), passe pelo middleware da API e encontre a exigência de evidência no domínio.

Continue pelo [guia de agentes](agentes.md), [guia MCP](mcp.md), [contrato HTTP](../CONTRACT.md) e [registro da validação](validacao.md).
