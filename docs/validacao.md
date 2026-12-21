# Validação da versão integrada

A suíte foi executada em um checkout limpo com Node 24, Docker Compose, PostgreSQL 17, Mailpit e Chromium. O fluxo reproduzível está em [CONTRIBUTING.md](../CONTRIBUTING.md). As capturas são da instalação de ensaio com dados fictícios.

| Evidência | Resultado observado |
| --- | --- |
| npm run check, build Vite e verificação do MCP | Tipos e compilação passaram |
| tests/*.test.ts | 13 testes de domínio, planejamento, escopos de contexto, automação, agentes e sinalização passaram |
| integrations/test.ts e composio.test.ts | 2 testes passaram. SDK MCP, OAuth com PKCE e armazenamento compartilhado, revogação e titularidade do Instagram |
| integrations/acceptance.mjs | O SDK leu a semana via stdio. Com a API e o PostgreSQL reais, uma segunda instância MCP trocou o código OAuth, concluiu um compromisso e recebeu 401 após revogação |
| runtime/test_main.py | 4 testes passaram com SQLite. Aprovação, orçamento, funções, OpenAI e Anthropic simulados |
| tests/account.mjs | Cadastro, objetivo, proposta, aceite, novo login e rejeição de rascunho |
| tests/smoke.mjs com TEST_RESTART=1 | Autorização, escopos, revogação, exportação e importação. Worker e LangGraph reiniciaram durante a revisão e retomaram a mesma execução no PostgreSQL |
| tests/browser.mjs | Em 1440 e 390 px, criação pela interface, conclusão via MCP e persistência após recarregar |
| tests/studio.mjs | Nos dois tamanhos, temas claro e escuro, escolha de modelo, execução, aprovação, bloco de tempo e painel de conexões |
| tests/hosted.mjs | Topologia cloud local, cancelamento e autorização no Chromium, execução via MCP, aprovação no app e agendamento com a interface fechada |
| tests/release.mjs | SMTP local, confirmação, link de uso único, senha e controle de sessão. Evidência, gatilho, repasse e decisão obsoleta. Artefato por conta, limites de CPU, saída, escrita e rede em contêineres Python e Node |
| Ensaio manual do backup | pg_dump e pg_restore em base temporária preservaram as contagens de 12 contas de teste, 19 checkpoints e um artefato |
| Vercel protegida | A primeira rota genérica devolveu 404 na API v1. Após adicionar a função específica, /api/health, /api/v1/health e /api/v1/openapi.json responderam 200 |

Os conectores de Gmail, Google Calendar, Instagram, webhooks e provedores de IA usaram chamadas simuladas. Mailpit recebeu os links em rede local. A suíte não prova entrega de e-mail público, faturamento, conexão com contas de ChatGPT ou Claude, entrega de telemetria ao Langfuse ou publicação real.

## Publicação de 21 de dezembro de 2026

Com GitHub Actions desativado no repositório, a suíte acima foi executada localmente a partir de um arquivo Git limpo. A aplicação pública usa Vercel, Neon, worker externo e LangGraph. O servidor MCP tem implantação e papel de banco separados. A conta do conector não tem acesso direto à tabela de contas.

- O cadastro, a conclusão de tarefa, o logout, o novo login e a persistência foram verificados no domínio público e no Neon. A tentativa de alterar uma tarefa de outra conta de ensaio retornou 404.
- No Chromium, em 390 e 1440 px, a tarefa criada na demonstração continuou concluída após recarregar.
- O cliente de ensaio cancelou e autorizou o OAuth no navegador. Interceptou o retorno localmente, trocou o código com PKCE, executou um agente local pelo MCP e confirmou a aprovação feita no app. Outro agente rodou uma vez pela agenda com a interface fechada.
- O receptor HTTPS recusou o aviso sem assinatura e aceitou o aviso assinado. O host compartilhado mantém a execução de código arbitrário desativada. O ensaio de sandbox ocorreu em Docker local.
- As contas de teste foram removidas. O ambiente público está sem SMTP, Composio e Langfuse configurados. O ensaio não usou uma assinatura pessoal de assistente nem chaves pagas.

## Validação com pessoas

Em um piloto consentido, observe se uma pessoa consegue escolher uma meta, confirmar a primeira semana e fazer a segunda revisão sem ajuda. Registre tempo até a primeira confirmação, proporção de revisões concluídas e custo estimado por rascunho aprovado. Investigue toda duplicidade, alteração sem autorização e falha de retomada. Não há resultados de uso longitudinal neste registro.
