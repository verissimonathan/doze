import { Annotation, StateGraph, START, END } from "@langchain/langgraph"

const State = Annotation.Root({
  week: Annotation<number>(),
  score: Annotation<number | null>(),
  text: Annotation<string>(),
})
const graph = new StateGraph(State)
  .addNode("review", ({week, score}) => ({
    text: `Semana ${week} de 12 — ${score === null ? "Sem nota" : score + "%"}`,
  }))
  .addEdge(START, "review")
  .addEdge("review", END)
  .compile()

const results: string[] = []
for (const score of [null, 0, 75]) {
  results.push((await graph.invoke({week: 4, score})).text)
}
console.log(JSON.stringify(results))
