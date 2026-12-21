# Conectar o Doze ao ChatGPT ou Claude

Crie no Doze um token separado para cada conexão. Comece com leitura. Para desconectar um cliente, exclua o token dele no Doze. A próxima chamada será recusada. Nunca cole o token na conversa.

## Usar a instalação pública

Abra [Doze](https://doze-2027.vercel.app/) e crie o token em Configurações. No assistente, informe `https://doze-mcp-2027.vercel.app/mcp`. O servidor permite os retornos exatos `https://claude.ai/api/mcp/auth_callback` e `https://chatgpt.com/connector_platform_oauth_redirect`. Se o cliente informar outro retorno, o administrador precisará validar e cadastrar a URL completa. Confira o campo `iss` tanto na autorização quanto no cancelamento. Ele deve corresponder ao emissor anunciado na descoberta OAuth.

O assistente usa a própria sessão para conversar e chamar ferramentas. Uma execução solicitada por `run_agent` usa o provedor configurado no agente do Doze. Se escolher um modelo externo, a cobrança da API fica na conta da chave configurada.

## Preparar o servidor

Use Node 24 e PostgreSQL. Na pasta `integrations`, execute `npm ci`, `npm run check` e `npm test`. Em produção, configure estas variáveis no servidor.

| Variável | Valor |
| --- | --- |
| DOZE_URL | Origem da aplicação Doze com a API v1, por exemplo https://app.example.org |
| DOZE_ISSUER | Origem pública exclusiva do MCP, por exemplo https://mcp.example.org sem barra final |
| DOZE_ALLOWED_HOSTS | Host público sem porta, por exemplo mcp.example.org |
| DOZE_REDIRECT_URIS | Callbacks HTTPS exatos separados por vírgula |
| DATABASE_URL | Conexão PostgreSQL com permissão para criar a tabela doze_oauth |
| DOZE_OAUTH_KEY | Segredo próprio gerado com `openssl rand -hex 32`, igual em todas as réplicas |

Execute `npm start` atrás de um proxy HTTPS que preserve Host e Authorization e encaminhe todos os caminhos para a porta 3100. Omita corpos, parâmetros e credenciais dos logs. Sem emissor, o serviço aceita tokens pessoais diretamente. Reserve esse modo para redes privadas.

Na Vercel, use um projeto separado com raiz `integrations`, Node 24, sem preset de framework e com as variáveis acima. O arquivo `vercel.json` encaminha as rotas para `api/index.ts`. Prefira conexão PostgreSQL com pool e TLS. Verifique se `/.well-known/oauth-protected-resource/mcp` anuncia a URL pública correta.

## Autorizar um cliente

1. Adicione um conector MCP remoto com a URL https://mcp.example.org/mcp adaptada ao seu domínio. Escolha OAuth e registro dinâmico.
2. Cadastre somente o retorno exato do cliente em DOZE_REDIRECT_URIS e reinicie o serviço. Para [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), use `https://claude.ai/api/mcp/auth_callback`. Para [ChatGPT](https://developers.openai.com/apps-sdk/build/auth), confira o retorno gerado no cadastro, que pode incluir um identificador exclusivo. Nunca use curingas.
3. Confira o domínio de destino na página do Doze, marque as permissões desejadas e insira o token exclusivo. O cliente precisa solicitar os escopos opcionais para que apareçam. O token pessoal precisa permitir escrita para qualquer alteração.
4. Peça “Mostre minha semana e identifique conflitos sem alterar tarefas”. Teste uma proposta antes de autorizar mudanças diretas.

| Escopo | Exemplos |
| --- | --- |
| read, padrão | get_week, list_agents, get_run |
| plan | propose_week, create_goal, create_commitment, complete_commitment, review_week, save_annual, record_meeting, save_retrospective |
| draft | create_draft para revisão humana |
| execute | run_agent e pause_agent, inclusive reativação com possível custo |

Aprovações e publicações ficam no aplicativo. Clientes com suporte a recursos podem ler `doze://plan/week` e `doze://agents/list`. Os prompts são `plan_week`, `review_week` e `inspect_agents`. Para terminal e plugin local do Claude Code, consulte o [guia local](../integrations/README.md).

## Validação e diagnóstico

O código PKCE S256 expira em 60 segundos e o acesso em uma hora. A renovação é rotativa e a autorização dura até sete dias. O cliente pode chamar `/revoke` com seu token de acesso ou renovação para encerrar a autorização inteira. O registro dura 30 dias. Os registros são cifrados com AES-256-GCM. A troca da chave exige reconectar os clientes.

Em caso de 401, confira a validade do token pessoal e reconecte. Para 403, confira permissões, Host e origem. Se o registro falhar, compare o callback completo com a lista permitida. O teste de contrato usa o SDK, API simulada e PostgreSQL embarcado. A aceitação local adicional usa a API real e PostgreSQL 17, troca de instância e o transporte stdio. Valide ainda o domínio real em cada cliente antes de liberar o acesso.

## Do formulário ao worker

O teste [hosted.mjs](../tests/hosted.mjs) abre o consentimento no Chromium, cancela uma solicitação e autoriza a seguinte. O servidor exige que Origin corresponda ao emissor. A resposta HTML usa Referrer-Policy strict-origin para preservar a origem no POST sem incluir os parâmetros de autorização. A resposta de redirecionamento usa no-referrer. No primeiro ensaio, usar no-referrer já no formulário fez o Chromium enviar uma origem nula e a conexão terminou em 403. O teste do SDK enviava manualmente o cabeçalho e não detectava a diferença.

O cliente de ensaio troca o código por uma credencial, fecha o navegador, dispara um agente por MCP e consulta o resultado. A sessão do app aprova a execução. Em seguida o worker executa um segundo agente pela agenda sem que a interface esteja aberta. A montagem usa compose.cloud.yaml com um banco descartável e um processo Node que executa o mesmo handler da Vercel em modo EXTERNAL_WORKER. O retorno OAuth aponta para um endereço interceptado localmente pelo Playwright.
