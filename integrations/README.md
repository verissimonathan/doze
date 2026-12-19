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

Execute `npm start` com DOZE_URL apontando para a API da instalação. Padrão em 127.0.0.1, PORT 3100. Em contêiner use HOST=0.0.0.0 e rede privada. Configure DOZE_ALLOWED_HOSTS com os domínios aceitos separados por vírgula, sem portas. Encaminhe o domínio inteiro por proxy HTTPS preservando Host e Authorization. Desative logs de corpos, credenciais e parâmetros OAuth. Clientes HTTP Streamable usam /mcp com Authorization Bearer individual. Nunca configure token compartilhado no servidor.

Para OAuth, defina DOZE_ISSUER como origem HTTPS sem barra final e DOZE_REDIRECT_URIS com a lista exata de callbacks HTTPS dos clientes confiáveis separados por vírgulas. Configure no cliente a URL https://seu-dominio/mcp. Confira o destino no consentimento e insira o token exclusivo. Escopo padrão read. Para alterações solicite write e use token de escrita. A API aplica as permissões finais.

O piloto mantém cadastros e credenciais em memória em uma réplica. Reiniciar exige reconexão e novo registro do cliente. Códigos duram 60 segundos, acessos uma hora, renovação rotativa sete dias e registro 30 dias. Testes usam API simulada e cliente HTTP local. Valide cada cliente externo antes de disponibilizar.

## Instagram pelo servidor da aplicação

Defina ENABLE_PUBLISHING=true no app e COMPOSIO_API_KEY somente no worker. Vincule a conta Instagram profissional no projeto Composio usando o ID interno do usuário Doze como user_id. Use o ID da conexão e o identificador numérico da conta profissional. O adaptador confere a [titularidade da conexão](https://docs.composio.dev/reference/v3/api-reference/connected-accounts/getConnectedAccounts) e usa as [ferramentas Instagram](https://docs.composio.dev/toolkits/instagram) na versão 20261211_00 para criar e publicar o contêiner com a legenda aprovada e imagem JPEG pública HTTPS. Se a resposta for incerta, verifique o perfil antes de repetir. O teste composio.test.ts simula todas as chamadas e requer também a pasta server do repositório.
