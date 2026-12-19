import React, { useState, useEffect } from "react";
import {
  CalendarRange,
  Compass,
  Handshake,
  TimerReset,
  ShieldCheck,
  Workflow,
  Terminal,
  ArrowUpRight,
} from "lucide-react";
import "./extensions.css";
type Props = {
  state: any;
  submit: (action: string, data: any) => unknown;
  week?: number;
  section?: string;
};
type Row = Record<string, any>;
function Sheet({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <details className="dz-panel">
      <summary>
        {icon}
        {title}
      </summary>
      <div>{children}</div>
    </details>
  );
}
function Form({
  onSave,
  children,
  label = "Salvar",
}: {
  onSave: (data: Row) => unknown;
  children?: React.ReactNode;
  label?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const d: Row = Object.fromEntries(fields);
        for (const key of ["duration", "interval", "capacity", "reminder"])
          if (key in d) d[key] = Number(d[key]);
        if (fields.has("days")) d.days = fields.getAll("days").map(Number);
        if (d.requireEvidence) d.requireEvidence = true;
        onSave(d);
      }}
    >
      {children}
      <button className="primary">{label}</button>
    </form>
  );
}
const datePlus = (start: string, n: number) =>
  new Date(Date.parse(start) + n * 86400000).toISOString().slice(0, 10);
export function Planning({ state: s, week: w = 1, section, submit }: Props) {
  const [year, Y] = useState(s.cycle.start.slice(0, 4));
  const begin = datePlus(s.cycle.start, (w - 1) * 7);
  const tasks = s.tasks.filter(
    (t: Row) => t.date >= begin && t.date < datePlus(begin, 7),
  );
  const total = tasks.reduce((n: number, t: Row) => n + (t.duration || 0), 0);
  const meeting = s.meetings?.find((m: Row) => m.week === w);
  if (section === "cycle")
    return (
      <div key={s.cycle.id}>
        <Sheet title="Visão anual e estratégia" icon={<Compass />}>
          <label>
            Ano
            <input
              type="number"
              min="1000"
              max="9999"
              value={year}
              onChange={(e) => Y(e.target.value)}
            />
          </label>
          <Form
            key={year}
            onSave={(d) => submit("annual", { ...d, year })}
            label="Guardar visão anual"
          >
            <label>
              O que quero construir em {year}?
              <textarea name="vision" defaultValue={s.annual?.[year]} />
            </label>
          </Form>
          {s.cycles
            .filter(
              (c: Row) =>
                c.start.startsWith(year) ||
                datePlus(c.start, 83).startsWith(year),
            )
            .map((c: Row) => (
              <button
                key={c.id}
                onClick={() => submit("selectCycle", { id: c.id })}
              >
                {c.name} · {c.start} → {datePlus(c.start, 83)} <ArrowUpRight />
              </button>
            ))}
          <Form
            onSave={(d) => submit("cycleSettings", d)}
            label="Atualizar ciclo"
          >
            <label>
              Visão destas 12 semanas
              <textarea name="vision" defaultValue={s.cycle.vision} />
            </label>
            <label>
              Capacidade semanal em minutos
              <input
                type="number"
                name="capacity"
                required
                min="1"
                max="10080"
                defaultValue={s.capacity}
              />
            </label>
          </Form>
          {s.goals.map((g: Row) => (
            <Form
              key={g.id}
              onSave={(d) => submit("strategy", { ...d, id: g.id })}
              label="Salvar estratégia"
            >
              <strong>{g.title}</strong>
              <small>
                {g.history
                  ?.map((h: Row) => h.date + " · " + h.current + " " + g.unit)
                  .join(" → ") || "Ainda sem medições registradas"}
              </small>
              <label>
                Como vou chegar lá?
                <textarea name="strategy" defaultValue={g.strategy} />
              </label>
            </Form>
          ))}
        </Sheet>
        <Sheet title="Semana 13 · Retrospectiva" icon={<TimerReset />}>
          <p>
            Faça uma pausa de {datePlus(s.cycle.start, 84)} a{" "}
            {datePlus(s.cycle.start, 90)} para decidir o que levar ao próximo
            ciclo.
          </p>
          <Form
            onSave={(d) => submit("retrospective", d)}
            label="Guardar retrospectiva"
          >
            {[
              ["wins", "Conquistas"],
              ["lessons", "Aprendizados"],
              ["changes", "O que mudar no próximo ciclo?"],
            ].map(([k, l]) => (
              <label key={k}>
                {l}
                <textarea name={k} defaultValue={s.retro?.[k]} />
              </label>
            ))}
          </Form>
        </Sheet>
      </div>
    );
  if (section === "review")
    return (
      <Sheet title="Encontro semanal de acompanhamento" icon={<Handshake />}>
        <div className="dz-bars">
          {Array.from({ length: 12 }, (_, i) => {
            const score = s.reviews.find((r: Row) => r.week === i + 1)?.score;
            return (
              <div key={i}>
                <small>{score == null ? "—" : score + "%"}</small>
                <i style={{ height: (score || 1) * 0.65 }} />S{i + 1}
              </div>
            );
          })}
        </div>
        <Form
          key={s.cycle.id + w}
          onSave={(d) => submit("meeting", { ...d, week: w })}
          label="Registrar encontro"
        >
          <label>
            Parceiro ou grupo
            <input name="partner" required defaultValue={meeting?.partner} />
          </label>
          <label>
            O que me impediu de avançar?
            <textarea name="obstacle" defaultValue={meeting?.obstacle} />
          </label>
          <label>
            Qual compromisso assumo agora?
            <textarea name="next" defaultValue={meeting?.next} />
          </label>
        </Form>
      </Sheet>
    );
  return (
    <Sheet
      title={"Blocos de tempo · " + total + " de " + s.capacity + " min"}
      icon={<CalendarRange />}
    >
      {total > s.capacity && (
        <p role="alert">
          Você reservou {total - s.capacity} min além da sua capacidade semanal.
        </p>
      )}
      {s.goals.map((g: Row) => {
        const list = tasks.filter((t: Row) => t.goalId === g.id && !t.extra);
        return (
          <p key={g.id}>
            <strong>{g.title}</strong> ·{" "}
            {list.filter((t: Row) => t.done).length}/{list.length} ações ·
            resultado {g.current}/{g.target} {g.unit}
          </p>
        );
      })}
      {tasks
        .filter((t: Row) => t.series)
        .map((t: Row) => (
          <button
            key={t.id}
            onClick={() => {
              if (
                confirm(
                  "Interromper esta série a partir desta data? Compromissos concluídos e planos confirmados serão mantidos.",
                )
              )
                submit("stopSeries", { id: t.id });
            }}
          >
            Encerrar série · {t.title} · {t.date}
          </button>
        ))}
      <Form
        key={s.cycle.id + w}
        onSave={(d) => submit("createTask", d)}
        label="Reservar tempo"
      >
        <label>
          Tática
          <input name="title" required maxLength={140} />
        </label>
        <label>
          Objetivo
          <select name="goalId">
            <option value="">Sem vínculo</option>
            {s.goals.map((g: Row) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>
        <div className="dz-pair">
          <label>
            Início
            <input
              type="date"
              name="date"
              required
              min={s.cycle.start}
              max={datePlus(s.cycle.start, 83)}
              defaultValue={begin}
            />
          </label>
          <label>
            Até
            <input
              type="date"
              name="until"
              required
              defaultValue={datePlus(s.cycle.start, 83)}
              max={datePlus(s.cycle.start, 83)}
            />
          </label>
          <label>
            Hora
            <input name="time" type="time" required defaultValue="09:00" />
          </label>
          <label>
            Duração em minutos
            <input
              name="duration"
              type="number"
              min="1"
              max="1440"
              required
              defaultValue="45"
            />
          </label>
        </div>
        <fieldset>
          <legend>Repetir nos dias marcados</legend>
          <div className="dz-days">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d, i) => (
              <label key={d}>
                <input name="days" type="checkbox" value={i} />
                {d}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Intervalo em semanas
          <input
            name="interval"
            type="number"
            min="1"
            max="12"
            required
            defaultValue="1"
          />
        </label>
        <label>
          Avisar antes, em minutos (−1 desativa)
          <input
            type="number"
            name="reminder"
            min="-1"
            max="10080"
            defaultValue="15"
          />
        </label>
        <label className="dz-check">
          <input name="requireEvidence" type="checkbox" />
          Pedir evidência ao concluir
        </label>
      </Form>
    </Sheet>
  );
}
async function request(path: string, data?: Row) {
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Falha na solicitação");
  return body;
}
export function Access({ state: s }: { state: any }) {
  const [msg, M] = useState("");
  const match = location.hash.match(/^#(reset|verify)=([\w-]{43})$/);
  if (match)
    return (
      <section className="dz-panel">
        <Form
          label={match[1] === "reset" ? "Redefinir senha" : "Confirmar e-mail"}
          onSave={async (d) => {
            try {
              await request("redeem", {
                ...d,
                kind: match[1],
                token: match[2],
              });
              location.replace("/");
            } catch (e: any) {
              M(e.message);
            }
          }}
        >
          {match[1] === "reset" && (
            <label>
              Nova senha
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
          )}
        </Form>
        <p role="status">{msg}</p>
      </section>
    );
  if (s?.verified)
    return (
      <p>
        <ShieldCheck size={16} /> E-mail confirmado
      </p>
    );
  if (s && !s.canMail)
    return (
      <small>Confirmação e recuperação por e-mail dependem de SMTP.</small>
    );
  return (
    <Sheet
      title={s ? "Confirmar meu e-mail" : "Esqueci minha senha"}
      icon={<ShieldCheck />}
    >
      <Form
        label="Enviar link"
        onSave={async (d) => {
          try {
            await request("access", {
              email: s?.user.email || d.email,
              kind: s ? "verify" : "reset",
            });
            M(
              "Se a conta estiver disponível, o link chegará por e-mail e valerá por 30 minutos.",
            );
          } catch (e: any) {
            M(e.message);
          }
        }}
      >
        {s ? (
          <p>{s.user.email}</p>
        ) : (
          <label>
            E-mail
            <input name="email" type="email" required />
          </label>
        )}
      </Form>
      <span role="status">{msg}</span>
    </Sheet>
  );
}
export function Connections({ state: s }: Props) {
  const [info, I] = useState<Row>({}),
    [msg, M] = useState(""),
    [jobs, J] = useState<Row>({}),
    [channel, C] = useState("agent"),
    [run, R] = useState("");
  const approved = s.runs.filter((r: Row) => r.status === "approved");
  const source = approved.find((r: Row) => r.id === run)?.text || "";
  async function load() {
    await Promise.all([
      request("connections").then(I),
      request("sandbox").then(J),
    ]).catch((e) => M(e.message));
  }
  useEffect(() => {
    load();
  }, [s.accountId]);
  async function save(path: string, data: Row) {
    M("");
    try {
      const reply = await request(path, data);
      if (reply.url) {
        location.assign(reply.url);
        return;
      }
      await load();
      M("Alterações salvas.");
    } catch (e: any) {
      M(e.message);
    }
  }
  return (
    <>
      <Sheet title="Conexões e automações" icon={<Workflow />}>
        <button onClick={load}>Atualizar conexões</button>
        {info.enabled?.map((t: string) => (
          <button key={t} onClick={() => save("connections", { toolkit: t })}>
            Conectar {t === "googlecalendar" ? "Google Calendar" : t}{" "}
            <ArrowUpRight />
          </button>
        ))}
        {!info.enabled?.length && (
          <small>
            Para conectar Instagram, Gmail ou Google Calendar, configure o
            Composio no servidor.
          </small>
        )}
        {info.accounts?.map((a: Row) => (
          <small key={a.id}>
            {a.slug} · {a.id}
          </small>
        ))}
        {info.inline ? (
          <p>Automações em segundo plano exigem o worker.</p>
        ) : (
          info.rules && (
            <>
              <Form
                label="Salvar horários"
                onSave={(d) =>
                  save("automate", { window: { ...d, email: !!d.email } })
                }
              >
                <label className="dz-check">
                  <input
                    type="checkbox"
                    name="email"
                    defaultChecked={info.window?.email !== false}
                  />
                  Lembretes por e-mail quando SMTP estiver ativo
                </label>
                <div className="dz-pair">
                  <label>
                    Receber a partir de
                    <input
                      type="time"
                      name="start"
                      defaultValue={info.window?.start || "08:00"}
                      required
                    />
                  </label>
                  <label>
                    Até
                    <input
                      type="time"
                      name="end"
                      defaultValue={info.window?.end || "21:00"}
                      required
                    />
                  </label>
                </div>
              </Form>
              {s.tasks.length > 0 && (
                <Form
                  label="Autorizar uma execução"
                  onSave={(d) =>
                    save("automate", { ...d, minutes: Number(d.minutes) })
                  }
                >
                  <label>
                    Compromisso
                    <select name="taskId">
                      {s.tasks.map((t: Row) => (
                        <option key={t.id} value={t.id}>
                          {t.date} · {t.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Quando
                    <select name="trigger">
                      <option value="completed">Ao concluir</option>
                      <option value="before">
                        Antes do horário, se pendente
                      </option>
                      <option value="now">Agora</option>
                    </select>
                  </label>
                  <label>
                    Antecedência em minutos
                    <input
                      type="number"
                      name="minutes"
                      defaultValue={30}
                      min={0}
                      max={10080}
                    />
                  </label>
                  <label>
                    Ação
                    <select
                      name="channel"
                      value={channel}
                      onChange={(e) => C(e.target.value)}
                    >
                      <option value="agent">Executar agente no ciclo</option>
                      {info.webhook && (
                        <option value="webhook">
                          Enviar ao webhook da instalação
                        </option>
                      )}
                      {info.accounts?.some((a: Row) => a.slug === "gmail") && (
                        <option value="gmail">
                          Enviar pelo Gmail para meu e-mail
                        </option>
                      )}
                      {info.accounts?.some(
                        (a: Row) => a.slug === "googlecalendar",
                      ) && (
                        <option value="googlecalendar">
                          Criar evento no Google Calendar
                        </option>
                      )}
                    </select>
                  </label>
                  {channel !== "webhook" && (
                    <label>
                      Destino
                      <select name="account" required key={channel}>
                        <option value="">Escolha</option>
                        {(channel === "agent"
                          ? s.agents
                          : info.accounts?.filter(
                              (a: Row) => a.slug === channel,
                            )
                        )?.map((a: Row) => (
                          <option key={a.id} value={a.id}>
                            {a.name || a.id}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <small>
                    O destino externo receberá o título, a data e o horário. O
                    agente usará as permissões que você configurou.
                  </small>
                </Form>
              )}
              {info.rules
                .filter((r: Row) => r.plan === s.cycle.id)
                .map((r: Row) => (
                  <div key={r.id}>
                    {s.tasks.find((t: Row) => t.id === r.taskId)?.title} ·{" "}
                    {r.channel} ·{" "}
                    {
                      (
                        {
                          sent: "Enviado",
                          pending: "Agendado",
                          sending: "Enviando",
                          cancelled: "Cancelado",
                          uncertain: "Confira o destino",
                        } as Row
                      )[r.status]
                    }{" "}
                    {r.status === "pending" && (
                      <button
                        onClick={() => save("automate", { cancel: r.id })}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                ))}
            </>
          )
        )}
      </Sheet>
      <Sheet title="Laboratório de artefatos" icon={<Terminal />}>
        {jobs.enabled ? (
          <Form
            label="Executar código aprovado"
            onSave={(d) => save("sandbox", { ...d, source })}
          >
            <label>
              Execução aprovada
              <select
                name="run"
                value={run}
                required
                onChange={(e) => R(e.target.value)}
              >
                <option value="">Selecione o código</option>
                {approved.map((r: Row) => (
                  <option key={r.id} value={r.id}>
                    {r.text.slice(0, 50)}
                  </option>
                ))}
              </select>
            </label>
            <pre>{source}</pre>
            <label>
              Ambiente sem rede
              <select name="language">
                <option value="python">Python</option>
                <option value="node">Node.js</option>
              </select>
            </label>
            <small>
              Confira o código antes de executar. A saída de texto terá até 64
              KiB.
            </small>
          </Form>
        ) : (
          <small>
            Ative o executor isolado nesta instalação para gerar artefatos de
            código aprovado.
          </small>
        )}
        <button onClick={load}>Atualizar artefatos</button>
        {jobs.items?.map((j: Row) => (
          <div key={j.id}>
            {j.language} · {new Date(j.created).toLocaleString("pt-BR")} ·{" "}
            {j.status === "ready" ? (
              <a href={"/api/artifact?id=" + j.id}>Baixar saída</a>
            ) : (
              j.status
            )}
          </div>
        ))}
      </Sheet>
      <p role="status">{msg}</p>
    </>
  );
}
