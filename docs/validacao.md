# Registro da validação local

Na instalação Docker Compose, o app, o banco, o worker, o servidor MCP e o runtime estavam em execução. O banco e o runtime responderam aos respectivos health checks.

| Evidência | Resultado observado |
| --- | --- |
| tests/domain.test.ts | Cinco testes passaram. Recorrência, semana sem nota, extras, fuso, deduplicação, chave protegida, aceite e bloqueio de publicação duplicada |
| tests/browser.mjs | Chromium em 390 e 1440 px. Criou compromisso na interface, concluiu via MCP HTTP, recarregou e encontrou a opção de reabrir |
| tests/account.mjs | Cadastro, objetivo, proposta, aceite, novo login, rascunho e rejeição passaram |
| tests/smoke.mjs | Isolamento de contas, escopos, revogação, revisão, exportação e importação passaram |
| TEST_RESTART=1 | Reinício do runtime e do worker com a revisão pendente, retomada e aprovação da mesma execução |
| integrations/test.ts e composio.test.ts | OAuth com PKCE e escopo de leitura, revogação e titularidade simulada do Instagram passaram |
| runtime/test_main.py | Dois testes passaram, incluindo simulação de OpenAI e Anthropic e verificação de chave ausente no checkpoint |
| runtime/experiments | As três implementações retornaram semana 4 sem nota, 0% e 75% |
| runtime/card.py | Contêiner sem rede gerou SVG com texto escapado |

O primeiro teste de reinício perdeu o socket HTTP ocioso enquanto o processo de teste aguardava o Docker. O teste agora fecha a conexão a cada chamada. A execução seguinte passou. Nenhum envio externo foi necessário. Não houve publicação na cloud, autorização com contas reais de ChatGPT ou Claude, disparo SMTP real, consumo de modelos pagos ou postagem no Instagram.
