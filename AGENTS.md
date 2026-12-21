# Trabalhar no Doze

Leia README.md e docs/arquitetura.md para entender as fronteiras. A referência de planejamento fica em server/domain.ts. Evite duplicar a regra de pontuação em clientes. Para estender uma operação, revise a autorização em server/index.ts, o contrato em server/openapi.ts e CONTRACT.md, a projeção de estado, a portabilidade e os testes de duas contas. Atualize integrations/tools.ts apenas se o cliente externo puder exercer a ação.

A UI chama a API na mesma origem. web/main.tsx contém navegação e formulários, web/Extensions.tsx reúne planejamento, acesso e conexões, web/Agents.tsx configura agentes e web/templates.ts mantém os exemplos. Use tokens e padrões de docs/interface.md.

O worker chama runtime/main.py. O filtro de contexto está em server/agentContext.ts. Uma nova permissão precisa de testes para permissão ausente, revogação e repasse. Uma nova ação com efeito externo precisa de aprovação, reserva durável e tratamento de resposta ambígua. Mantenha chaves fora de prompts, logs, checkpoints, fixtures e evidências.

Confira CONTRIBUTING.md para os comandos. Use banco descartável para os testes de reinício, sandbox e restauração. Não publique dados pessoais ou segredos. Diferencie o modo local da Vercel e a instalação com worker na documentação.
