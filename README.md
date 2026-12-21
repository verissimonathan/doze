# Doze

Planeje doze semanas, acompanhe a execução e delegue trabalho a agentes com revisão humana. O mesmo plano pode ser usado no navegador, pela API, no terminal e por assistentes compatíveis com MCP. Projeto aberto sob [licença MIT](LICENSE).

![Hoje no Doze com dados de demonstração](docs/hoje.png)

## Primeiros passos

Use Docker com Compose v2, OpenSSL e um shell POSIX. Em um checkout novo, execute na raiz do repositório

```sh
sh setup.sh
docker compose up -d --build --wait
```

Entre em [localhost:3000](http://localhost:3000). **Explorar demonstração** cria uma conta descartável por 24 horas. Para guardar seu plano, escolha **Criar conta**.

1. Em Ciclo, registre sua visão anual e quantos minutos pode reservar por semana. Em Objetivos, escolha livremente a área, a unidade e o alvo.
2. Em Semana, adicione blocos recorrentes, defina lembretes e confirme a semana. Conclua uma tarefa e registre o valor atual do resultado. Compare ambos na revisão.
3. Em Agentes, escolha um modelo. Confira as ferramentas permitidas e use o provedor local para experimentar sem chave ou cobrança. O modo local compõe respostas por regras. Para geração com um modelo externo, configure uma chave própria.
4. Execute o agente, revise o texto e envie a versão aprovada a outro agente que aceite repasses. Em Configurações, crie uma automação ou um token de acesso.

O script recusa sobrescrever .env. Guarde seus segredos e faça backup do PostgreSQL. Use `docker compose stop` para parar e `docker compose up -d` para retomar. Para atualizar uma instalação anterior, leia [operação e migração](docs/operacao.md) antes de trocar os checkpoints.

## Escolher a instalação

| Opção | Onde acessar | O que esperar |
| --- | --- | --- |
| Instalação própria | [Guia de operação](docs/operacao.md) | App, PostgreSQL, LangGraph, worker e MCP. Sandbox e provedores são opcionais |
| Aplicação pública | [Doze com Neon](https://doze-2027.vercel.app/) | Dados por conta, agentes com worker contínuo e [MCP remoto](docs/mcp.md). Sandbox de código desativada |
| Estudo de interface | [Protótipo](https://doze-design.vercel.app/) e [revisão](https://doze-design.vercel.app/revisao.html) | Exemplos interativos da proposta visual |
| Primeira demonstração | [Versão original](https://doze-preview-2027.vercel.app/) | Dados temporários na aba |

Veja também a [versão móvel](docs/celular.png) e o [estúdio de agentes](docs/studio.png).

## Conectar um assistente

Em Configurações crie um token exclusivo de leitura e defina DOZE_TOKEN no ambiente. Nunca cole uma credencial na conversa. Para conferir a conta local, execute

```sh
curl -fsS -H "Authorization: Bearer $DOZE_TOKEN" http://127.0.0.1:3000/api/v1/state
```

O MCP HTTP local atende em `http://127.0.0.1:3100/mcp`. O conector remoto exige um endereço HTTPS acessível ao cliente, autenticação e consentimento. Você pode pedir ao seu assistente que consulte a semana e sugira um plano. A execução de um agente do servidor com chave própria usa a conta de API do provedor e pode gerar cobrança separada.

## Guia de leitura

- [Visão de produto e plano](PLANO.md) e [regras de negócio](docs/especificacao.md)
- [Estudo de arquitetura, decisões e memória](docs/arquitetura.md)
- [Modelos de agentes, limites e repasses](docs/agentes.md)
- [MCP remoto e OAuth](docs/mcp.md), [plugin e CLI](integrations/README.md) e [API HTTP](CONTRACT.md)
- [Interface](docs/interface.md), [operação e sandbox](docs/operacao.md) e [validação](docs/validacao.md)
- [Contribuir](CONTRIBUTING.md), [segurança](SECURITY.md) e [orientação para agentes de código](AGENTS.md)
