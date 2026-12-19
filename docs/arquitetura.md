# Arquitetura do Doze

## Implantação

```mermaid
flowchart TB
  Pessoa --> UI[React e Vite]
  UI -->|sessão HttpOnly| API
  Scripts -->|token pessoal| API
  Assistente -->|MCP HTTP ou stdio| MCP
  Plugin --> MCP
  subgraph Instância
    MCP[Node 24 e SDK MCP] -->|escopo do usuário| API[Express e Zod]
    API --> Core[Regras de planejamento]
    Core --> PG[(PostgreSQL 17)]
    Worker[Agendador Node] <--> PG
    Worker -->|Bearer interno| Runtime[FastAPI e Pydantic]
    Runtime --> Graph[LangGraph]
    Graph <--> Checkpoint[(SQLite em volume)]
  end
  Graph -->|opcional| IA[OpenAI ou Anthropic]
  Worker --> SMTP
  Worker -->|aprovação registrada| Composio --> Instagram
  Dev[Operador local] --> Card[Docker efêmero sem rede] --> SVG
```

A aplicação entrega os arquivos estáticos da UI e a API na mesma origem. O serviço MCP pode ser outro processo HTTP ou um adaptador local iniciado pelo cliente. O plugin contém instruções e configuração de stdio. A API aplica o escopo também quando recebe chamadas diretas.

## Uma execução com aprovação

```mermaid
sequenceDiagram
  participant H as Pessoa
  participant A as API
  participant P as PostgreSQL
  participant W as Worker
  participant R as LangGraph
  H->>A: Executar agente
  A->>P: Reservar run.id em queued
  W->>P: Congelar contexto da semana
  W->>R: Gerar texto com run.id
  R->>R: Checkpoint e interrupt
  R-->>W: waiting, texto e uso
  W->>P: Salvar e notificar
  H->>A: Aprovar esta versão
  A->>P: Enfileirar decisão
  W->>R: Retomar o mesmo run.id
  R-->>W: approved
  W->>P: Registrar resultado
  H->>A: Confirmar mídia, destino e horário
  A->>P: Reservar publicação única
  W->>P: Conferir pausa e marcar envio
  W->>W: Validar titularidade e chamar Composio
  W->>P: Registrar ID externo ou resultado incerto
```

## Decisões e limites

- Cada conta possui um documento JSONB com ciclos e um ciclo selecionado. A API serializa alterações com bloqueio da linha e restringe buscas pelo titular autenticado. As tabelas de credenciais e eventos ficam separadas. Para crescer, dividir por ciclo e substituir a varredura de contas por fila indexada por data.
- Um worker ativo adquire um bloqueio consultivo global. O processamento sequencial preserva simplicidade, mas uma chamada lenta pode atrasar outros lembretes. O agendador verifica o dia local e deduplica ocorrências. Não repõe dias anteriores.
- Uma réplica Python com checkpoint SQLite permite instalação independente de serviços externos. Para várias réplicas, migrar o checkpoint e a coordenação para armazenamento compartilhado. Uma queda após a inferência e antes do checkpoint ainda pode repetir cobrança.
- A fila persiste no banco. Falha de provedor registra falha na interface. Um envio interrompido em sending ou uncertain exige reconciliação manual com o perfil. O sistema evita reenvio automático. A URL de imagem pode mudar de conteúdo na origem. Usar objetos imutáveis.
- Credenciais de modelo são cifradas com AES-GCM usando a chave da instalação. O runtime recebe a chave só durante a chamada e grava o texto gerado. O provedor recebe a visão do ciclo e dados da semana filtrados pelo objetivo. Proteger backups, rede e volumes. A remoção de contas de demonstração no Postgres não expurga os checkpoints independentes.
- O renderizador experimental usa um contêiner sem rede, usuário sem privilégios e limites de recursos. O código do template é fixo. O serviço web não tem acesso ao socket Docker.
