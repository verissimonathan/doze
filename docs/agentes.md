# Agentes e revisão

Em Agentes, escolha Novo agente e uma função. Goal Architect estrutura metas, Weekly Planner organiza prioridades, Accountability Coach propõe uma pergunta, Research organiza evidências fornecidas e Content prepara texto editorial. Research não navega na internet. O modelo local usa regras fixas. A versão hospedada local verifica a agenda ao atualizar o app. O worker executa os agendamentos semanais mesmo com o app fechado.

Selecione as leituras permitidas. A semana acompanha toda execução. O filtro de meta se aplica às tarefas e aos indicadores. Visão do ciclo, memória manual e texto recebido são independentes desse filtro. A memória fica no espaço da conta e pode ser apagada em Configurar agente. Só o modelo remoto interpreta memória livre. Alterações não removem textos já gerados nem dados enviados ao provedor. Evite dados sensíveis. A exportação portátil exclui agentes.

Para usar chave própria, configure DATA_KEY e escolha OpenAI ou Anthropic. O modelo precisa aceitar chat/completions ou messages, respectivamente. Informe o maior preço entre entrada e saída em dólares por milhão de tokens. Antes de consultar o provedor, o runtime estima um token por byte do prompt, mais 256 de margem e o teto de saída. A execução é bloqueada acima do limite individual. O histórico usa o consumo retornado multiplicado pela tarifa. Essa estimativa depende da tarifa informada e não garante o valor da fatura.

Aprovar ou rejeitar retoma a execução interrompida. A edição cria uma revisão humana com nova decisão obrigatória, preservando o original no histórico. Uma publicação já registrada impede a edição. Avalie a versão de 1 a 5. Para repassar, habilite Receber repasses no destino e envie o texto aprovado. Só esse texto acompanha a execução de destino. Confira se o conteúdo pode ser enviado ao provedor indicado.

Pausar suspende o processamento futuro. Cancelar descarta o resultado, mas uma chamada já iniciada pode ser cobrada. Tentar novamente cria outra execução com a configuração atual e pode gerar nova cobrança. Uma falha ao registrar a decisão permite reenviar a mesma decisão ao checkpoint original.

## Operação

Use RUNTIME_DATABASE_URL com conexão PostgreSQL direta para os bloqueios por sessão. O runtime instala as tabelas do LangGraph com permissão de criação. Proteja o banco e seus backups, inclusive os textos dos checkpoints e o contexto temporário na tabela requests. A chave do provedor fica cifrada no cadastro e fora dos checkpoints. A remoção da conta não expurga automaticamente as tabelas internas do LangGraph.

WORKER_INTERVAL_MS controla a consulta da fila (padrão 3000, mínimo 500). Para telemetria opcional, configure LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY e LANGFUSE_HOST no runtime. O padrão é https://cloud.langfuse.com. São enviados identificador, estado, horário e metadados de uso, sem prompt, chave do modelo ou resposta. A entrega é por melhor esforço.
