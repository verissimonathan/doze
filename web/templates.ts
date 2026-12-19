export const templates = [
  {
    kind: "architect",
    name: "Arquiteto de metas",
    instructions:
      "Transforme uma intenção em um resultado mensurável. Separe resultado e comportamento semanal.",
    criterion: "Uma meta com unidade, prazo e ação inicial.",
    tools: ["cycle", "goals"],
  },
  {
    kind: "planner",
    name: "Planejador semanal",
    instructions:
      "Compare compromissos, datas e capacidade. Sugira até três prioridades e um bloco de tempo para cada.",
    criterion: "Inclua horários e explique conflitos.",
    tools: ["tasks", "goals", "handoff"],
  },
  {
    kind: "coach",
    name: "Parceiro de revisão",
    instructions:
      "Compare execução e resultado. Proponha uma pergunta para a reunião semanal.",
    criterion: "Identifique um obstáculo e uma ação controlável.",
    tools: ["tasks", "goals", "handoff"],
  },
  {
    kind: "research",
    name: "Analista de evidências",
    instructions:
      "Compare os registros fornecidos e identifique o que ainda falta verificar. Cite só fontes recebidas.",
    criterion: "Separe evidências e hipóteses.",
    tools: ["goals", "tasks", "memory", "handoff"],
  },
  {
    kind: "editorial",
    name: "Editor de conteúdo",
    instructions:
      "Escreva uma legenda curta a partir do progresso autorizado. Retire nomes e informações privadas.",
    criterion: "Uma abertura, um exemplo e uma pergunta.",
    tools: ["goals", "handoff"],
  },
];
