# Doze via MCP e terminal

Na pasta integrations, use Node 24 e execute `npm ci`, `npm run check` e `npm test`. Crie um token exclusivo por cliente no app. A revogação no app bloqueia as próximas chamadas.

## Local

```bash
export DOZE_URL=http://localhost:3000
export DOZE_ENTRY="$PWD/main.ts"
read -rs DOZE_TOKEN
export DOZE_TOKEN
node main.ts list
node main.ts get_week '{"week":1}'
claude --plugin-dir "$PWD/plugin"
```

Clientes stdio podem iniciar `node /caminho/absoluto/integrations/main.ts stdio` com DOZE_URL e DOZE_TOKEN no ambiente. O plugin local requer DOZE_ENTRY absoluto. Use list para ver os esquemas JSON. propose_week salva uma proposta que a pessoa pode adicionar ou descartar na tela Semana. Revisões e tarefas são gravadas na API. O conector não aprova publicações.

## Servidor compartilhado ou privado

Veja o [guia MCP](../docs/mcp.md) para configurar OAuth persistente, permissões por cliente, ChatGPT, Claude e Vercel.

## Instagram pelo servidor da aplicação

Defina ENABLE_PUBLISHING=true no app e COMPOSIO_API_KEY no app e no worker. Vincule a conta Instagram profissional no projeto Composio usando o ID interno do usuário Doze como user_id. Use o ID da conexão e o identificador numérico da conta profissional. O adaptador confere a [titularidade da conexão](https://docs.composio.dev/reference/v3/api-reference/connected-accounts/getConnectedAccounts) e usa as [ferramentas Instagram](https://docs.composio.dev/toolkits/instagram) na versão 20261211_00 para criar e publicar o contêiner com a legenda aprovada e imagem JPEG pública HTTPS. Se a resposta for incerta, verifique o perfil antes de repetir. O teste composio.test.ts simula todas as chamadas e requer também a pasta server do repositório.
