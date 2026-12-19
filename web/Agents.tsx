import { templates } from "./templates";
import {
  Compass,
  CalendarRange,
  MessagesSquare,
  Search,
  Feather,
  Plus,
  Play,
  Pause,
} from "lucide-react";
import { useEffect, useState } from "react";
type Row = Record<string, any>;
const roles: Record<string, string> = {
  architect: "Goal Architect",
  planner: "Weekly Planner",
  coach: "Accountability Coach",
  research: "Research",
  editorial: "Content",
  review: "Revisão semanal",
};
const days = ["Manual", "Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const labels: Row = {
  queued: "Na fila",
  waiting: "Aguardando revisão",
  approved: "Aprovado",
  failed: "Falhou",
  cancelled: "Cancelado",
  rejected: "Rejeitado",
};

function Builder({ a = {}, goals, submit, cloud }: Row) {
  const [provider, setProvider] = useState(a.provider ?? "local");
  return (
    <details open={!a.id && !!a.kind}>
      <summary>
        {!a.id && <Plus size={17} />}
        {a.id ? "Configurar agente" : "Novo agente"}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f),
            data: Row = Object.fromEntries(d);
          data.tools = d.getAll("tools");
          for (const k of ["day", "budget", "maxTokens", "rate"])
            if (k in data) data[k] = Number(data[k]);
          submit(a.id ? "updateAgent" : "createAgent", { ...data, id: a.id });
          const secret = f.elements.namedItem("apiKey") as HTMLInputElement;
          if (secret) secret.value = "";
        }}
      >
        <label>
          Nome
          <input name="name" required defaultValue={a.name} />
        </label>
        <label>
          Função
          <select name="kind" defaultValue={a.kind}>
            {Object.entries(roles)
              .filter(([k]) => !a.id || k === a.kind)
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        <label>
          Objetivo e instruções
          <textarea name="instructions" defaultValue={a.instructions} />
        </label>
        <label>
          Critério de sucesso
          <input name="criterion" defaultValue={a.criterion} />
        </label>
        <label>
          Restringir metas e tarefas
          <select name="goalId" defaultValue={a.goalId}>
            <option value="">Todas as metas</option>
            {goals.map((g: Row) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>
        <b>Ferramentas de leitura</b>
        <div className="line">
          {Object.entries({
            cycle: "Visão do ciclo",
            goals: "Metas",
            tasks: "Tarefas e nota",
            memory: "Memória",
            handoff: "Receber repasses",
          }).map(([k, v]) => (
            <label key={k}>
              <input
                style={{ width: "auto" }}
                type="checkbox"
                name="tools"
                value={k}
                defaultChecked={(
                  a.tools ?? ["cycle", "goals", "tasks"]
                ).includes(k)}
              />
              {v}
            </label>
          ))}
        </div>
        <label>
          Memória privada deste agente
          <textarea name="memory" defaultValue={a.memory} />
        </label>
        <small>
          Evite segredos. O provedor remoto recebe os dados autorizados e pode
          incluí-los na resposta.
        </small>
        <div className="line">
          <label>
            Agenda
            <select name="day" defaultValue={a.day ?? -1}>
              {days.map((d, i) => (
                <option key={d} value={i - 1}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label>
            Hora
            <input
              type="time"
              name="time"
              required
              defaultValue={a.time ?? "08:00"}
            />
          </label>
        </div>
        <label>
          Provedor
          <select
            name="provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="local">Local · modelos de texto</option>
            {!cloud && (
              <>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
              </>
            )}
          </select>
        </label>
        {provider !== "local" && (
          <div key={provider}>
            <label>
              Modelo
              <input
                name="model"
                placeholder="Padrão do servidor"
                defaultValue={provider === a.provider ? a.model : ""}
              />
            </label>
            <label>
              Chave de API{" "}
              {a.provider === provider && "(vazio conserva a atual)"}
              <input
                type="password"
                name="apiKey"
                autoComplete="off"
                required={a.provider !== provider}
              />
            </label>
            <label>
              Tarifa máxima em US$ por milhão de tokens
              <input
                type="number"
                step="any"
                required
                name="rate"
                defaultValue={a.rate ?? 10}
              />
            </label>
            <label>
              Limite estimado por execução em US$
              <input
                type="number"
                step="any"
                required
                name="budget"
                defaultValue={a.budget ?? 1}
              />
            </label>
            <label>
              Tokens de saída
              <input
                type="number"
                min={64}
                max={4096}
                required
                name="maxTokens"
                defaultValue={a.maxTokens ?? 1000}
              />
            </label>
            <small>
              Confira a tarifa de entrada e saída do modelo e use a maior. A
              cobrança real depende do provedor.
            </small>
          </div>
        )}
        <button className="primary">
          {a.id ? "Salvar alterações" : "Criar agente"}
        </button>
      </form>
    </details>
  );
}
export function Agents({ s, submit, open }: Row) {
  const agents: Row[] = s.agents;
  const [selected, choose] = useState(-1);
  useEffect(() => choose(-1), [agents.length, s.cycle.id]);
  const icons = [Compass, CalendarRange, MessagesSquare, Search, Feather];
  return (
    <section className="studio">
      <div>
        <h2>Comece com um modelo</h2>
        <p>Escolha uma função e revise os dados que o agente poderá ler.</p>
      </div>
      <div className="recipes">
        {templates.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t.kind}
              aria-pressed={selected === i}
              onClick={() => choose(i)}
            >
              <Icon />
              <strong>{t.name}</strong>
              <small>{t.criterion}</small>
            </button>
          );
        })}
      </div>
      {s.inline && (
        <p>Modelos locais. Agendamentos são verificados com o app aberto.</p>
      )}
      <article>
        <Builder
          cloud={s.inline}
          a={templates[selected]}
          goals={s.goals}
          submit={submit}
          key={s.cycle.id + "-" + agents.length + "-" + selected}
        />
      </article>
      {agents.map((a) => (
        <article key={a.id}>
          <h2>{a.name}</h2>
          <small>
            {roles[a.kind]} · {a.model || a.provider} · {days[a.day + 1]}{" "}
            {a.day >= 0 && a.time}
          </small>
          <p>{a.instructions}</p>
          <div className="line">
            <button
              className="primary"
              disabled={a.paused}
              onClick={() => submit("runAgent", { id: a.id })}
            >
              <Play size={16} /> Executar
            </button>
            <button
              onClick={() =>
                submit("pauseAgent", { id: a.id, paused: !a.paused })
              }
            >
              {a.paused ? <Play size={16} /> : <Pause size={16} />}{" "}
              {a.paused ? "Retomar" : "Pausar"}
            </button>
          </div>
          <Builder cloud={s.inline} a={a} goals={s.goals} submit={submit} />
        </article>
      ))}
      <h2>Histórico</h2>
      {!s.runs.length && "Execute um agente para preparar um rascunho."}
      {s.runs.map((r: Row) => {
        const a = agents.find((x) => x.id === r.agentId),
          send = (action: string, data: Row = {}) =>
            submit(action, { id: r.id, revision: r.revision ?? 0, ...data });
        const targets = agents.filter(
          (x) => x.id !== a?.id && !x.paused && x.tools?.includes("handoff"),
        );
        return (
          <article key={r.id + "-" + r.revision}>
            <small>
              {a?.name} · {labels[r.status]} ·{" "}
              {new Date(r.createdAt).toLocaleString("pt-BR")}
            </small>
            {r.taskId && (
              <p>
                Compromisso ·{" "}
                {s.tasks.find((t: Row) => t.id === r.taskId)?.title ||
                  "Removido"}
              </p>
            )}
            {r.sourceId && (
              <small>
                Repasse de{" "}
                {
                  agents.find(
                    (x) =>
                      x.id ===
                      s.runs.find((v: Row) => v.id === r.sourceId)?.agentId,
                  )?.name
                }
              </small>
            )}
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {r.text}
            </p>
            {r.usage && (
              <small>
                {r.usage.model || r.usage.provider} · {r.usage.tokens} tokens ·
                ≈ US$ {(r.usage.estimatedUSD ?? 0).toFixed(6)}
              </small>
            )}
            {r.versions?.map((v: Row, i: number) => (
              <details key={i}>
                <summary>
                  Versão {i + 1} · {labels[v.status]}
                </summary>
                {v.text}
              </details>
            ))}
            {!r.publication &&
              ["waiting", "approved", "rejected"].includes(r.status) && (
                <details>
                  <summary>Editar e revisar novamente</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      send("editRun", {
                        text: new FormData(e.currentTarget).get("text"),
                      });
                    }}
                  >
                    <textarea
                      aria-label="Rascunho"
                      name="text"
                      required
                      defaultValue={r.text}
                    />
                    <button>Salvar e invalidar decisão</button>
                  </form>
                </details>
              )}
            <div className="line">
              {r.status === "waiting" && (
                <>
                  <button
                    className="primary"
                    onClick={() => send("decide", { decision: "approve" })}
                  >
                    Aprovar
                  </button>
                  <button
                    onClick={() => send("decide", { decision: "reject" })}
                  >
                    Rejeitar
                  </button>
                </>
              )}
              {["queued", "waiting"].includes(r.status) && !r.decision && (
                <button onClick={() => send("cancelRun")}>Cancelar</button>
              )}
              {["failed", "cancelled"].includes(r.status) && (
                <button onClick={() => send("retryRun")}>
                  {r.decision ? "Retomar decisão" : "Tentar novamente"}
                </button>
              )}
              {["approved", "rejected"].includes(r.status) && (
                <label>
                  Avaliar resultado
                  <select
                    value={r.rating ?? ""}
                    onChange={(e) =>
                      send("rateRun", { rating: Number(e.target.value) })
                    }
                  >
                    <option disabled value="">
                      Nota
                    </option>
                    {[1, 2, 3, 4, 5].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              {r.status === "approved" &&
                targets.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => send("handoff", { agentId: x.id })}
                  >
                    Enviar texto para {x.name} ({x.provider})
                  </button>
                ))}
              {r.publication ? (
                <small>
                  Instagram {r.publication.instagramId} ·{" "}
                  {
                    (
                      {
                        scheduled: "Agendado",
                        sending: "Enviando",
                        published: "Publicado",
                        uncertain: "Envio incerto, confira no Instagram",
                      } as Row
                    )[r.publication.status]
                  }{" "}
                  {r.publication.at} {r.publication.externalId}
                </small>
              ) : (
                s.publishing &&
                a?.kind === "editorial" &&
                r.status === "approved" && (
                  <button onClick={() => open("Publicar no Instagram", r)}>
                    Publicar no Instagram
                  </button>
                )
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
