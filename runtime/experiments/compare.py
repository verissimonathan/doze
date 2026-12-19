import json
from pathlib import Path
import tempfile
import os
from pydantic_ai import Agent
from pydantic_ai.models.function import FunctionModel
from pydantic_ai.messages import ModelResponse, TextPart
from main import Run, execute


def respond(messages, info):
    data = json.loads(messages[-1].parts[-1].content)
    score = data["score"]
    grade = "Sem nota" if score is None else f"{score}%"
    return ModelResponse(parts=[TextPart(f"Semana {data['week']} de 12 — {grade}")])


agent = Agent(FunctionModel(respond))
typescript = json.loads(Path("ts.json").read_text())
with tempfile.TemporaryDirectory() as folder:
    os.environ["RUNTIME_DB"] = folder + "/bench.sqlite"
    for index, score in enumerate([None, 0, 75]):
        context = dict(week=4, score=score)
        run = Run(id=str(index), kind="review", instructions="", context=context, provider="local")
        reference = execute(run.id, run=run)["text"].splitlines()[0]
        pydantic = agent.run_sync(json.dumps(context)).output
        expected = ["Sem nota", "0%", "75%"][index]
        assert reference == pydantic == typescript[index] == f"Semana 4 de 12 — {expected}"
        print(reference)
