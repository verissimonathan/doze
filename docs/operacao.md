# Operar uma instalação

## Escolher a topologia

| Modalidade | Serviços | Uso |
| --- | --- | --- |
| Compose | App, banco, worker, runtime e MCP | Instalação própria completa. Funciona sem provedor de IA |
| Vercel e Neon | App e PostgreSQL | Fallback local na leitura da conta e nas alterações. Sem execução contínua |
| Vercel e Neon com host privado | App público, worker, runtime e MCP em compose.cloud.yaml | Execução contínua, provedores e OAuth |
| Laboratório | Processo separado no host autorizado | Contêiner descartável por solicitação |

A instalação local está no [README](../README.md). O primeiro início cria o esquema com uma trava transacional. Instalações existentes precisam manter DATA_KEY e RUNTIME_TOKEN. Gere DOZE_OAUTH_KEY com `openssl rand -hex 32` se o arquivo for anterior à versão com OAuth. Guarde as chaves em um cofre e confirme a política de acesso aos backups.

## Ativar o servidor de tarefas na cloud

1. Publique a raiz do repositório na Vercel com DATABASE_URL da conexão agrupada e TLS. Defina PUBLIC_URL com a origem HTTPS final, DATA_KEY com 32 bytes aleatórios em hexadecimal e SECURE_COOKIES=true. O mesmo segredo DATA_KEY será necessário no worker. Preserve o valor ao atualizar.
2. Em um host privado com Docker, configure DATABASE_URL e DATABASE_URL_UNPOOLED para o mesmo banco. A segunda URL deve conectar diretamente ao PostgreSQL. O worker e o runtime usam locks de sessão. Coloque nesse host RUNTIME_TOKEN, DATA_KEY e as variáveis do [MCP](mcp.md). PUBLIC_URL aponta para a aplicação. DOZE_ISSUER aponta para o domínio HTTPS do MCP.
3. Execute `docker compose -f compose.cloud.yaml config --quiet` e `docker compose -f compose.cloud.yaml up -d --build --wait`. Publique apenas o MCP pelo proxy TLS do host. Uma alternativa é o projeto Vercel separado descrito no guia MCP. Nesse caso inicie apenas runtime e worker no host.
4. Ative EXTERNAL_WORKER=true na aplicação e republique. Verifique a saúde de /api/v1/health e o estado do worker. Crie uma execução local com o app fechado. Reabra e confirme a transição para revisão. Ativar a opção sem um worker conectado deixa execuções na fila.
5. Confira carga e custo. A consulta periódica do worker mantém o banco ativo e pode consumir a franquia Neon mesmo sem usuários. O intervalo padrão no arquivo cloud é de 15 segundos. Planeje capacidade e alertas antes de ativar um serviço permanente.

A configuração de contingência com EXTERNAL_WORKER ausente usa o modo local da Vercel. Antes de mudar de modo, conclua decisões em andamento e pare o worker. Os checkpoints externos e as revisões locais têm ciclos de vida distintos. Preserve a versão do servidor até esvaziar a fila.

## Correio e conexões externas

- SMTP_URL, SMTP_FROM e PUBLIC_URL habilitam os links de conta. Um link vale 30 minutos, é entregue no fragmento da URL e exige confirmação pelo usuário. Trocar a senha invalida sessões e tokens pessoais. O worker envia lembretes SMTP somente para endereços confirmados, dentro da janela local. Avisos internos continuam disponíveis.
- Configure COMPOSIO_API_KEY no app e no worker. Adicione COMPOSIO_INSTAGRAM_CONFIG, COMPOSIO_GMAIL_CONFIG e COMPOSIO_GOOGLECALENDAR_CONFIG no app para os conectores usados. Cada valor é o ID de configuração de autenticação da ferramenta. A pessoa clica em Conectar nas configurações e conclui a [autorização do Composio](https://next.docs.composio.dev/reference/api-reference/connected-accounts/postConnectedAccountsLink). Atualizar conexões consulta as contas ativas que correspondem ao ID do titular.
- A ação do [Gmail](https://docs.composio.dev/toolkits/gmail) envia o resumo para o próprio endereço confirmado. A do [Google Calendar](https://docs.composio.dev/toolkits/googlecalendar) cria um evento com data, hora, fuso e duração. Selecione as versões disponíveis no projeto com COMPOSIO_GMAIL_VERSION e COMPOSIO_GOOGLECALENDAR_VERSION. Confira os contratos com contas de teste antes de ativar efeitos reais.
- Instagram requer ENABLE_PUBLISHING=true e um worker com Composio. Leia o [fluxo de publicação](../integrations/README.md). Confirme a versão do texto, a conta profissional, a imagem e o horário. Guarde o ID externo. Em caso de envio incerto, procure a publicação no destino antes de repetir.
- WEBHOOK_URL é um destino HTTPS definido pelo operador. WEBHOOK_SECRET precisa ter ao menos 32 caracteres. Configure ambos no app e no worker. Compare X-Doze-Signature com o HMAC-SHA256 hexadecimal do corpo bruto usando a chave compartilhada e deduplique pelo cabeçalho Idempotency-Key. O corpo contém o ID da conta, os dados da ocorrência e a situação. Comunique o destino aos usuários antes de habilitar a integração.

Cada automação vale para uma ocorrência e exige confirmação na interface. O worker revalida horário e conclusão, cancela o envio quando título, duração, data, hora ou fuso mudam e reserva antes de acessar a rede. Entregas sem confirmação ficam incertas. Os testes de conectores interceptam a rede. A configuração de produção é uma etapa separada.

## Sandbox

Para experimentar em uma instalação local confiável, use Docker em uma máquina dedicada, preferencialmente sem privilégios de root. Não conecte o socket do Docker ao servidor web. Execute na raiz com Node 24 e o nome padrão do projeto Compose.

```sh
npm ci
docker compose -f compose.yaml -f compose.sandbox.yaml up -d --build --wait
docker pull node:24-alpine
node --env-file=.env --input-type=module -e 'process.env.DATABASE_URL="postgres://doze:"+process.env.POSTGRES_PASSWORD+"@127.0.0.1:"+(process.env.SANDBOX_DB_PORT||55432)+"/doze";await import("./server/db.ts").then(m=>m.init());const {consume}=await import("./server/sandbox.ts");while(true){if(!await consume())await new Promise(r=>setTimeout(r,5000))}'
```

O arquivo adicional publica o banco apenas em loopback. Em outro host use uma conexão privada com DATABASE_URL e execute `node server/sandbox.ts`. Pré-carregue as imagens indicadas por PYTHON_IMAGE e NODE_IMAGE. Os padrões são doze-runtime e node:24-alpine. Para operação contínua fixe imagens por digest e monitore o executor.

Crie um rascunho editorial com o código abaixo, aprove e abra Configurações → Laboratório de artefatos. Confirme Python e atualize a lista para baixar o SVG como texto. Inspecione o arquivo antes de usar. A saída é conteúdo não confiável.

```python
print('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200"><rect width="600" height="200" fill="#103a31"/><text x="40" y="110" fill="white" font-size="40">Semana 1 · 3 de 4</text></svg>')
```

O executor aceita apenas o texto da execução aprovada, uma vez por ID. Cada conta pode solicitar até 12 trabalhos por hora. Limites de 10 segundos de parede, 160 MiB, meia CPU, 24 processos, 8 MiB temporários e 64 KiB de saída. O código roda sem rede, sem volumes do host e com raiz somente leitura. O processo que controla o Docker é privilegiado. Para clientes não confiáveis adote isolamento de máquina por trabalho e avaliação de segurança antes de expor o serviço.

## Atualização e recuperação

Faça um dump antes de atualizar e restaure em uma base vazia de ensaio. Um backup só do planejamento não inclui credenciais, decisões ou checkpoints.

```sh
umask 077
docker compose exec -T db pg_dump -U doze -Fc doze > doze.dump
docker compose exec -T db createdb -U doze doze_ensaio
docker compose exec -T db pg_restore -U doze -d doze_ensaio --exit-on-error < doze.dump
docker compose exec -T db psql -U doze -d doze_ensaio -c 'select count(*) from accounts'
```

Mantenha o dump fora do Git. Preserve também o volume SQLite em instalações antigas. A mudança para PostgreSQL não transfere checkpoints SQLite anteriores. Conclua revisões antigas na versão anterior antes de mudar. Para reverter o app use o commit anterior com a mesma chave e valide a compatibilidade dos dados. Nunca restaure um dump sobre produção sem avaliar gravações posteriores.

## Reduzir consultas ao Neon em períodos ociosos

Por padrão o worker consulta o banco a cada intervalo. A instalação pública usa o modo opcional de sinalização. A API confirma a transação e envia um POST vazio para `WAKE_URL`. O serviço em `server/wake.ts` aceita somente `/wake` com timestamp de até um minuto e HMAC válido. O único dado gravado no volume é o instante do aviso. O serviço não recebe tokens de usuários, dados do plano ou credenciais do banco.

Para instalar em um único host com proxy HTTPS e Docker, gere um segredo dedicado de 32 bytes aleatórios em hexadecimal. Configure o mesmo `WAKE_SECRET` na aplicação e no ambiente do receptor. Guarde o valor fora do Git. Em Swarm, monte um segredo e passe seu caminho em `WAKE_SECRET_FILE`. Ajuste o dono do volume para o usuário node da imagem.

```sh
docker volume create doze-cloud-signals
docker build -t doze-wake -f server/Dockerfile.wake server
docker run --rm -u root -v doze-cloud-signals:/signals doze-wake chown node:node /signals
docker run -d --restart unless-stopped --name doze-wake --read-only \
  -e WAKE_SECRET -v doze-cloud-signals:/signals -p 127.0.0.1:8088:8080 doze-wake
docker compose -f compose.cloud.yaml -f compose.wake.yaml up -d --build --wait runtime worker
```

Encaminhe somente POST /wake pelo proxy para a porta local 8088. Use uma URL HTTPS completa com esse caminho em WAKE_URL na aplicação. Mantenha os relógios sincronizados. Uma chamada sem assinatura deve receber 403. Uma chamada válida recebe 204. O worker lê a data de modificação do arquivo a cada segundo. Ao acordar, obtém o lock no banco e recalcula o próximo horário considerando os fusos das contas. O banco continua sendo a fonte da fila. Se o aviso se perder, a verificação periódica pode atrasar até uma hora. Para voltar à consulta frequente, recrie o worker sem o segundo arquivo Compose e remova WAKE_URL da aplicação.
