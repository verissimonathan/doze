# Contribuir para o Doze

Abra uma issue descrevendo a experiência que quer melhorar, o comportamento esperado e um exemplo fictício. Para um bug, inclua versão, fuso e passos de reprodução. Relate vulnerabilidades pelo canal em [SECURITY.md](SECURITY.md).

Use Node 24 e Docker Compose v2. Em um checkout limpo, instale dependências e execute

```sh
npm ci
npm --prefix web ci
npm --prefix integrations ci
npm run check
npm test
npm --prefix web run build
npm --prefix integrations run check
npm --prefix integrations test
CHROMIUM=/caminho/para/chromium sh tests/acceptance.sh
CHROMIUM=/caminho/para/chromium sh tests/hosted.sh
```

Os dois últimos comandos precisam de Docker e de um checkout sem .env. O primeiro instala uma instância temporária nas portas de loopback 3717, 3718, 5717 e 8717, reinicia o runtime e remove os próprios volumes no fim. O segundo verifica o consentimento e a execução em segundo plano nas portas locais 3817 e 3818. Os testes usam exemplos sem custo. Não conecte provedores reais no CI.

Para contribuir com um agente, adicione uma entrada em [templates.ts](web/templates.ts) e o ícone correspondente em [Agents.tsx](web/Agents.tsx). Escolha uma função existente, descreva o resultado esperado e conceda o mínimo de leituras. Para propor uma nova função, inclua o contrato em TypeScript e Python, um exemplo local e uma avaliação com falha esperada. Evite nomes reais e conteúdo privado.

No PR, vincule a issue, descreva efeitos nos dados e permissões e cite os testes executados. Para mudanças visuais, anexe capturas de desktop e celular com dados fictícios. Contribuições seguem a [licença do projeto](LICENSE).
