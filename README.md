# Doze

Planeje um ciclo de 12 semanas, acompanhe seus compromissos e revise os resultados com ajuda de agentes. A mesma instalação atende o navegador, a API e clientes MCP.

## Compare as versões

| Versão | Acesso | Código |
| --- | --- | --- |
| Aplicação completa para instalar | Docker Compose, com PostgreSQL, MCP e LangGraph | [main](https://github.com/verissimonathan/doze/tree/main) |
| Piloto com Neon | [Criar conta ou entrar](https://doze-2027.vercel.app/) | [cloud/neon](https://github.com/verissimonathan/doze/tree/cloud/neon) |
| Interface original | [Demonstração na Vercel](https://doze-preview-2027.vercel.app/) | [preview/web](https://github.com/verissimonathan/doze/tree/preview/web) |
| Proposta de design | [Protótipo navegável](https://doze-design.vercel.app/) e [revisão das telas](https://doze-design.vercel.app/revisao.html) | [design/v2](https://github.com/verissimonathan/doze/tree/design/v2) |

No piloto com Neon, crie uma conta para manter seu plano entre sessões. A opção de demonstração expira em 24 horas. Os agentes usam textos locais e a verificação de agendamentos depende do acesso ao app. Para processamento contínuo, MCP e LangGraph, use a instalação Docker.

As duas prévias usam dados temporários. Na interface original, o planejamento fica na aba atual e é possível exportá-lo em Configurações. A proposta de design usa exemplos interativos. Ambas funcionam sem cadastro e sem chamadas a modelos externos. A instalação completa segue abaixo.

![Hoje no Doze, em uma conta de demonstração](docs/hoje.png)

## Rodar localmente

Requisitos de instalação: Docker com Compose v2, shell POSIX e OpenSSL. Na primeira instalação, na raiz do projeto, execute

```sh
sh setup.sh
docker compose up -d --build --wait
```

Abra [Doze](http://localhost:3000) e selecione **Explorar demonstração** para testar uma conta descartável com dados fictícios. Para guardar seu planejamento, escolha **Criar conta**. Na página Objetivos crie uma meta, abra Semana, adicione compromissos e confirme o plano. Em Agentes, escolha o provedor local para gerar uma revisão sem chave e sem cobrança. Esse modo preenche um texto com os dados da semana.

O script cria um arquivo .env com segredos aleatórios e recusa sobrescrever um arquivo existente. Guarde uma cópia protegida junto com os backups dos volumes pg e checkpoints. A exportação das Configurações serve para transferir o planejamento. Não inclui agentes, chaves ou histórico de execuções. Para interromper, execute `docker compose stop`. Para retomar, use `docker compose up -d`.

## Conectar um cliente

Crie um token por cliente em **Configurações → Novo token**. Comece com leitura. O MCP HTTP atende em `http://127.0.0.1:3100/mcp`. A API recebe Bearer e JSON. Com DOZE_TOKEN definido no ambiente, consulte sua conta com

```sh
curl -fsS -H "Authorization: Bearer $DOZE_TOKEN" http://127.0.0.1:3000/api/state
```

Consulte o [guia de integração](integrations/README.md) para CLI, plugin, stdio, OAuth e Composio. [Contrato HTTP](CONTRACT.md).

## Instalação remota e serviços opcionais

A configuração padrão só publica portas no loopback. Para um piloto remoto, use um proxy TLS para app e outro para MCP, configure SECURE_COOKIES=true, ALLOW_DEMO=false e feche ALLOW_SIGNUP após o cadastro privado. Configure o domínio, callbacks e permissões conforme o guia. Um assistente remoto precisa alcançar a instância. Não encaminhe as portas do banco ou do runtime. As sessões OAuth do piloto ficam em memória. Uma reinicialização do MCP exige reconexão.

- **Modelos** — escolha OpenAI ou Anthropic ao criar o agente. A chave própria e os dados de contexto são enviados ao provedor durante a execução. Há limite de mil tokens de saída por chamada e registro de uso. Monitore cobrança no provedor. Não há teto financeiro agregado.
- **Lembretes** — a caixa interna funciona sem configuração. SMTP_URL e SMTP_FROM habilitam e-mail. As mensagens são tentadas uma vez.
- **Instagram** — a integração começa desligada. Configure uma conta profissional vinculada ao usuário no Composio e siga o guia. Use mídia pública imutável. Faça a primeira publicação em conta de teste com autorização explícita.
- **Operação** — inspecione `docker compose ps`, `docker compose logs --tail=50 worker` e `GET /health` no app. A arquitetura atual atende um piloto privado. O piloto hospedado é mantido na branch cloud/neon.

## Desenvolvimento

Para os testes de host, use Node 24, npm e um Chromium local. Em uma instalação descartável, `node tests/account.mjs` cria uma conta persistente e valida login e aceite do plano. As suítes de navegador e integração criam contas de demonstração na instalação em execução.

```sh
npm ci
npm --prefix web ci
npm --prefix integrations ci
npm run check
npm test
npm --prefix web run build
npm --prefix integrations run check
npm --prefix integrations test
node tests/smoke.mjs
CHROMIUM=/caminho/para/chromium node tests/browser.mjs
```

Use `TEST_RESTART=1 node tests/smoke.mjs` apenas em instalação de teste, pois reinicia o worker e o runtime. O [guia do runtime](runtime/README.md) cobre os testes Python e o renderizador isolado. O [experimento comparativo](runtime/experiments/README.md) roda com modelos simulados.

## Documentos

- [Visão de negócio e plano de 12 semanas](PLANO.md)
- [Desenho de arquitetura e decisões técnicas](docs/arquitetura.md)
- [Especificação funcional e critérios de aceite](docs/especificacao.md)
- [Prévia no celular](docs/celular.png)
