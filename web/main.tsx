import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Sun,
  Sunrise,
  CalendarDays,
  Target,
  Orbit,
  BookOpenCheck,
  Bot,
  Settings,
  Plus,
  ChevronRight,
  ChevronLeft,
  Bell,
  Check,
  X,
  ArrowRight,
  Menu,
  Trash2,
  LogOut,
  Clock3,
  ArrowUpRight,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/dm-serif-display/latin-400.css";
import "./style.css";

const cloud = import.meta.env.VITE_CLOUD === "1";
const pages = [
  "Hoje",
  "Semana",
  "Objetivos",
  "Ciclo",
  "Revisão",
  "Agentes",
  "Configurações",
];
const icons = [Sun, CalendarDays, Target, Orbit, BookOpenCheck, Bot, Settings];
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const date = (s: string) => new Date(s + "T12:00:00Z");
const add = (s: string, n: number) =>
  new Date(+date(s) + 86400000 * n).toISOString().slice(0, 10);
const format = (
  s: string,
  opt: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  date(s)
    .toLocaleDateString("pt-BR", { ...opt, timeZone: "UTC" })
    .replaceAll(".", "");
const logo = (
  <strong className="logo">
    <Sunrise />
    Doze
  </strong>
);
async function api(path = "state", body?: any) {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (res.status === 401 && path === "state") return null;
  if (path === "logout" && res.ok) return null;
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Não foi possível salvar.");
  return data;
}
type Row = Record<string, any>;
function App() {
  const [s, set] = useState<any>(),
    [page, P] = useState(0),
    [modal, M] = useState(""),
    [item, I] = useState<Row>({}),
    [week, W] = useState(0),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [menu, N] = useState(false),
    [token, K] = useState(""),
    [provider, V] = useState("local");
  function open(name = "", row: Row = {}) {
    E("");
    M(name);
    I(row);
    V("local");
    K("");
  }
  function go(n: number) {
    N(false);
    P(n);
    open();
    W(0);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    let active = true;
    function refresh() {
      api()
        .then((data) => {
          if (active) set(data);
        })
        .catch((e) => {
          if (active) E(e.message);
        });
    }
    if (!busy && s === undefined) refresh();
    const t = setInterval(
      () => {
        if (!busy && s) refresh();
      },
      s?.runs.some(
        (r: Row) =>
          r.status === "queued" || r.publication?.status === "sending",
      )
        ? 3000
        : 60000,
    );
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        N(false);
        M("");
      }
    }
    document.addEventListener("keydown", escape);
    return () => {
      active = false;
      clearInterval(t);
      document.removeEventListener("keydown", escape);
    };
  }, [busy, s]);
  async function submit(action: string, data: Row = {}, path = "actions") {
    if (busy) return;
    B(true);
    E("");
    try {
      const result = await api(
        path,
        path === "actions" ? { ...data, action } : data,
      );
      if (path === "tokens") {
        K(result.token);
        set(await api());
      } else {
        set(result);
        open();
        if (
          path !== "actions" ||
          ["createCycle", "selectCycle"].includes(action)
        )
          go(0);
      }
    } catch (e: any) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  const form = (
    action: string,
    label: string,
    content: React.ReactNode,
    path = "actions",
    extra: Row = {},
  ) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fields: Row = Object.fromEntries(new FormData(e.currentTarget));
        for (const k of ["current", "target", "day", "reminder"])
          if (k in fields) fields[k] = Number(fields[k]);
        if (fields.repeat) fields.repeat = true;
        submit(action, { ...fields, ...extra }, path);
      }}
    >
      {content}
      <button disabled={busy} className="primary">
        {label}
        <ArrowRight />
      </button>
    </form>
  );
  const field = (
    name: string,
    label: string,
    type = "text",
    value: any = "",
    required = true,
    attrs: Row = {},
  ) => (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        {...attrs}
      />
    </label>
  );
  const area = (name: string, label: string, value = "", required = true) => (
    <label>
      {label}
      <textarea name={name} defaultValue={value} required={required} />
    </label>
  );
  const warning = error && <p role="alert">{error}</p>;
  if (s === undefined)
    return (
      <center>
        {logo}
        {warning}
        {error && <button onClick={() => location.reload()}>Recarregar</button>}
      </center>
    );
  if (!s) {
    const reg = modal === "register";
    return (
      <main className="auth">
        <section>
          <article className="hero">
            {logo}
            <h1>
              12 semanas.
              <br />
              Um dia de cada vez.
            </h1>
            <p>
              Transforme seus objetivos em compromissos diários e acompanhe seu
              progresso.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => submit("", {}, "demo")}
            >
              Explorar demonstração <ArrowUpRight />
            </button>
          </article>
          <article>
            {cloud && (
              <small>
                Crie uma conta para salvar seus planos. A demonstração expira em
                24 horas.
              </small>
            )}
            <h2>{reg ? "Crie sua conta" : "Entrar no Doze"}</h2>
            {form(
              "",
              reg ? "Criar conta" : "Entrar",
              <>
                {reg && field("name", "Nome")}
                {field("email", "E-mail", "email")}
                {field("password", "Senha", "password", "", true, {
                  minLength: reg ? 8 : 1,
                })}
              </>,
              reg ? "register" : "login",
              reg ? { timezone: tz } : {},
            )}
            {warning}
            <button
              className="link"
              onClick={() => open(reg ? "" : "register")}
            >
              {reg ? "Já tenho uma conta" : "Criar conta"}
            </button>
          </article>
        </section>
      </main>
    );
  }
  const { user, cycle, goals, tasks, runs, agents, reviews, notifications } = s;
  const today = new Date().toLocaleDateString("sv-SE", {
      timeZone: user.timezone,
    }),
    w = week || s.week;
  const start = add(cycle.start, (w - 1) * 7),
    end = add(start, 6),
    last = add(cycle.start, 83);
  const dates = Array.from({ length: 7 }, (_, i) => add(start, i));
  const daily = (d: string) =>
    tasks
      .filter((t: Row) => t.date === d)
      .sort((a: Row, b: Row) => a.time.localeCompare(b.time));
  const planned = dates.flatMap(daily).filter((t) => !t.extra),
    done = planned.filter((t) => t.done).length;
  const review = reviews.find((r: Row) => r.week === w);
  const score = review
    ? review.score
    : planned.length
      ? Math.round((done / planned.length) * 100)
      : null;
  const waiting = runs.filter((r: Row) => r.status === "waiting").length;
  const goal = (id: string) => goals.find((g: Row) => g.id === id);
  const create = () =>
    open("Novo compromisso", {
      date:
        page === 1
          ? start
          : today < cycle.start
            ? cycle.start
            : today > last
              ? last
              : today,
    });
  const goalSelect = (
    <label>
      Objetivo
      <select name="goalId" defaultValue={item.goalId || ""}>
        <option value="">Sem objetivo</option>
        {goals.map((g: Row) => (
          <option key={g.id} value={g.id}>
            {g.title}
          </option>
        ))}
      </select>
    </label>
  );
  const plus = (label: string, fn: () => void) => (
    <button className="primary" onClick={fn}>
      <Plus />
      {label}
    </button>
  );
  const picker = (
    <div className="line">
      <button
        aria-label="Semana anterior"
        disabled={w <= 1}
        onClick={() => W(w - 1)}
      >
        <ChevronLeft />
      </button>
      <b>
        Semana {w} · {format(start)} – {format(end)}
      </b>
      <button
        aria-label="Próxima semana"
        disabled={w >= 12}
        onClick={() => W(w + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
  const list = (d: string) => (
    <>
      {daily(d).map((t: Row) => (
        <div key={t.id} className={"task " + (t.done ? "done" : "")}>
          <button
            aria-label={(t.done ? "Reabrir " : "Concluir ") + t.title}
            className="check"
            onClick={() => submit("complete", { id: t.id, done: !t.done })}
          >
            {t.done && <Check />}
          </button>
          <button
            className="taskbody"
            disabled={!t.extra && (s.confirmed?.includes(w) || !!review)}
            onClick={() => open("Editar compromisso", t)}
          >
            <span>
              <b>{t.title}</b>
              <small>
                {goal(t.goalId)?.title || "Pessoal"}
                {t.extra ? " · Extra" : ""}
              </small>
            </span>
            <time>
              <Clock3 />
              {t.time}
            </time>
          </button>
        </div>
      ))}
      {!daily(d).length && (
        <button
          className="link"
          onClick={() => open("Novo compromisso", { date: d })}
        >
          <Plus />
          Adicionar compromisso
        </button>
      )}
    </>
  );
  const objectives = goals.map((g: Row, i: number) => (
    <button
      className="objective"
      key={g.id}
      onClick={() => open("Atualizar resultado", g)}
    >
      <small>
        {g.area || "Objetivo"}
        <ArrowUpRight />
      </small>
      <b>{g.title}</b>
      <progress
        style={{ color: ["#df693e", "#468372", "#be933d"][i % 3] }}
        max={g.target}
        value={g.current}
      />
      <small>
        {g.current} de {g.target} {g.unit}
      </small>
    </button>
  ));
  const scoreCard = (
    <article>
      <h2>Execução semanal</h2>
      <div className="meter">
        <div
          style={{
            background:
              "conic-gradient(#27745e " + (score || 0) + "%,#eeeae0 0)",
          }}
        >
          <strong>{score == null ? "—" : score + "%"}</strong>
        </div>
        <span>
          <b>Semana {w} de 12</b>
          <small>
            {score == null
              ? "Sem plano"
              : review
                ? "Nota da revisão"
                : done + " de " + planned.length + " concluídos"}
          </small>
        </span>
      </div>
      <button
        className="link"
        onClick={() => {
          go(4);
          W(w);
        }}
      >
        Revisar semana <ArrowRight />
      </button>
    </article>
  );
  const newGoal = plus("Novo objetivo", () => open("Novo objetivo"));
  return (
    <>
      <aside className={menu ? "show" : ""}>
        {logo}
        <nav>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                className={page === i ? "active" : ""}
                key={p}
                onClick={() => go(i)}
              >
                <Icon />
                {p}
                {i === 5 && waiting > 0 && <em>{waiting}</em>}
              </button>
            );
          })}
        </nav>
        <button className="profile" onClick={() => go(6)}>
          <i>{user.name[0]}</i>
          {user.name.split(" ")[0]}
          <ChevronRight />
        </button>
      </aside>
      {menu && <div className="shade" onClick={() => N(false)} />}
      <main>
        <header>
          <button className="mobile" aria-label="Menu" onClick={() => N(true)}>
            <Menu />
          </button>
          <b>{pages[page]}</b>
          <button
            className="bell"
            aria-label="Notificações"
            onClick={() => open("Notificações")}
          >
            <Bell />
            {notifications.some((n: Row) => !n.read) && <em />}
          </button>
          {plus("Novo compromisso", create)}
        </header>
        {page === 0 ? (
          <article className="hero">
            <small>
              {format(today, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </small>
            <h1>Olá, {user.name.split(" ")[0]}.</h1>
            <button onClick={() => go(3)}>
              Semana {w} de 12 <ChevronRight />
            </button>
            <div className="segments">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className={i < w ? "filled" : ""} />
              ))}
            </div>
          </article>
        ) : (
          <h1>{pages[page]}</h1>
        )}
        {!modal && warning}
        {page === 0 && (
          <div className="grid">
            <section>
              <article>
                <div className="line">
                  <h2>Compromissos de hoje</h2>
                  <button aria-label="Adicionar" onClick={create}>
                    <Plus />
                  </button>
                </div>
                {list(today)}
              </article>
              {waiting > 0 && (
                <button className="notice" onClick={() => go(5)}>
                  <Bot />
                  {waiting} para revisar em Agentes <ArrowRight />
                </button>
              )}
            </section>
            <section>
              {scoreCard}
              <article>
                <div className="line">
                  <h2>Objetivos</h2>
                  <button aria-label="Ver objetivos" onClick={() => go(2)}>
                    <ArrowUpRight />
                  </button>
                </div>
                {objectives.length ? objectives : newGoal}
              </article>
            </section>
          </div>
        )}
        {page === 1 && (
          <div className="grid">
            <section>
              {picker}
              {dates.map((d) => (
                <article key={d}>
                  <div className="line">
                    <h3>
                      {format(d, {
                        weekday: "long",
                        day: "numeric",
                        month: "short",
                      })}
                    </h3>
                    <button
                      aria-label="Adicionar neste dia"
                      onClick={() => open("Novo compromisso", { date: d })}
                    >
                      <Plus />
                    </button>
                  </div>
                  {list(d)}
                </article>
              ))}
            </section>
            <section>
              {scoreCard}
              {!s.confirmed?.includes(w) && !review && planned.length > 0 && (
                <article>
                  <h2>Plano da semana</h2>
                  <p>
                    Ao confirmar, os compromissos atuais ficam fixos. Novas
                    tarefas entram como extras.
                  </p>
                  <button
                    className="primary"
                    onClick={() => submit("confirmWeek", { week: w })}
                  >
                    Confirmar plano
                  </button>
                </article>
              )}
              {s.proposals
                ?.filter((proposal: Row) => proposal.week === w)
                .map((proposal: Row) => (
                  <article key={proposal.id}>
                    <h2>Sugestão do assistente</h2>
                    {proposal.items.map((item: Row, i: number) => (
                      <p key={i}>
                        {format(item.date)} · {item.time} · {item.title}
                      </p>
                    ))}
                    <div className="line">
                      <button
                        className="primary"
                        onClick={() =>
                          submit("resolveWeek", {
                            id: proposal.id,
                            accept: true,
                          })
                        }
                      >
                        Adicionar
                      </button>
                      <button
                        onClick={() =>
                          submit("resolveWeek", {
                            id: proposal.id,
                            accept: false,
                          })
                        }
                      >
                        Descartar
                      </button>
                    </div>
                  </article>
                ))}
            </section>
          </div>
        )}
        {page === 2 && (
          <section>
            {newGoal}
            <article>
              {objectives.length
                ? objectives
                : "Adicione um objetivo mensurável para este ciclo."}
            </article>
          </section>
        )}
        {page === 3 && (
          <section>
            <article className="hero">
              <small>
                {format(cycle.start)} – {format(last)}
              </small>
              <h1>{cycle.name}</h1>
            </article>
            <article>
              <h2>Visão</h2>
              <p>{cycle.vision || "Sem visão registrada."}</p>
              <div className="weeks">
                {Array.from({ length: 12 }, (_, i) => (
                  <button
                    key={i}
                    className={i + 1 === w ? "active" : ""}
                    onClick={() => {
                      go(1);
                      W(i + 1);
                    }}
                  >
                    Semana {i + 1}
                    <small>{format(add(cycle.start, i * 7))}</small>
                  </button>
                ))}
              </div>
            </article>
            <article>
              <h2>Revisões</h2>
              {reviews.length ? (
                reviews.map((r: Row) => (
                  <p key={r.week}>
                    Semana {r.week} ·{" "}
                    {r.score == null ? "Sem nota" : r.score + "%"}
                    <br />
                    {r.text}
                  </p>
                ))
              ) : (
                <p>Nenhuma revisão registrada.</p>
              )}
            </article>
            <article>
              <h2>Meus ciclos</h2>
              {s.cycles.map((c: Row) => (
                <button
                  className="link"
                  key={c.id}
                  onClick={() => submit("selectCycle", { id: c.id })}
                >
                  {c.name}
                  {cycle.id === c.id && <Check />}
                </button>
              ))}
              {plus("Novo ciclo", () => open("Novo ciclo"))}
            </article>
          </section>
        )}
        {page === 4 && (
          <section>
            {picker}
            <div className="grid">
              <article key={w}>
                <h2>Reflexão semanal</h2>
                <p>
                  Ao revisar, a nota fica registrada. Novos compromissos entram
                  como extras.
                </p>
                {review ? (
                  <p>{review.text}</p>
                ) : (
                  form(
                    "review",
                    "Salvar revisão",
                    area("text", "O que funcionou e o que você vai ajustar?"),
                    "actions",
                    { week: w },
                  )
                )}
              </article>
              <article>
                <h2>{score == null ? "Sem nota" : score + "% de execução"}</h2>
                <p>
                  {done} de {planned.length} compromissos concluídos
                </p>
                {objectives}
              </article>
            </div>
          </section>
        )}
        {page === 5 && (
          <section>
            {cloud && (
              <p>
                Neste piloto, os agentes usam modelos de texto locais.
                Agendamentos e lembretes são verificados enquanto o app está
                aberto.
              </p>
            )}
            {plus("Novo agente", () => open("Novo agente"))}
            {agents.map((a: Row) => (
              <article key={a.id}>
                <h2>{a.name}</h2>
                <p>{a.instructions}</p>
                <small>
                  {a.provider} ·{" "}
                  {a.day === -1
                    ? "Manual"
                    : ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][a.day] +
                      " " +
                      a.time}
                </small>
                <div className="line">
                  <button
                    className="primary"
                    disabled={a.paused || busy}
                    onClick={() => submit("runAgent", { id: a.id })}
                  >
                    Executar
                  </button>
                  <button
                    onClick={() =>
                      submit("pauseAgent", { id: a.id, paused: !a.paused })
                    }
                  >
                    {a.paused ? "Retomar" : "Pausar"}
                  </button>
                </div>
              </article>
            ))}
            <h2>Histórico</h2>
            {!runs.length && "Execute um agente para preparar um rascunho."}
            {runs.map((r: Row) => (
              <article key={r.id}>
                <small>
                  {agents.find((a: Row) => a.id === r.agentId)?.name} ·{" "}
                  {
                    (
                      {
                        queued: "Na fila",
                        waiting: "Aguardando revisão",
                        approved: "Aprovado",
                        failed: "Falhou",
                        rejected: "Rejeitado",
                      } as Row
                    )[r.status]
                  }
                </small>
                <p>{r.text}</p>
                {r.publication ? (
                  <div>
                    <b>
                      {r.publication.status === "published"
                        ? "Publicado no Instagram"
                        : r.publication.status === "scheduled"
                          ? "Na fila de publicação " + (r.publication.at || "")
                          : r.publication.status === "sending"
                            ? "Enviando ao Instagram"
                            : "Envio incerto. Confira o Instagram antes de qualquer nova ação."}
                    </b>
                    <small>
                      Conta {r.publication.account} · Instagram{" "}
                      {r.publication.instagramId}
                    </small>
                    <small>{r.publication.image}</small>
                    {r.publication.externalId && (
                      <small>Publicação {r.publication.externalId}</small>
                    )}
                  </div>
                ) : (
                  s.publishing === true &&
                  r.status === "approved" &&
                  agents.some(
                    (a: Row) => a.id === r.agentId && a.kind === "editorial",
                  ) && (
                    <button
                      className="primary"
                      onClick={() => open("Publicar no Instagram", r)}
                    >
                      Publicar no Instagram
                    </button>
                  )
                )}
                {r.status === "waiting" && (
                  <div className="line">
                    <button
                      className="primary"
                      onClick={() =>
                        submit("decide", { id: r.id, decision: "approve" })
                      }
                    >
                      Aprovar
                    </button>
                    <button
                      onClick={() =>
                        submit("decide", { id: r.id, decision: "reject" })
                      }
                    >
                      Rejeitar
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
        {page === 6 && (
          <section>
            <article>
              <h2>{user.email}</h2>
              {form(
                "settings",
                "Salvar",
                <>
                  {field("name", "Nome", "text", user.name)}
                  {field("timezone", "Fuso horário", "text", user.timezone)}
                </>,
              )}
            </article>
            <article>
              <h2>Meus dados</h2>
              <p>
                Leve seus ciclos, objetivos, compromissos e revisões para outra
                instalação. A importação cria cópias com lembretes desligados.
              </p>
              <a href="/api/export" download>
                Exportar planejamento
              </a>
              <label>
                Importar planejamento
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.currentTarget.files?.[0];
                    if (!file) return;
                    try {
                      await api("import", JSON.parse(await file.text()));
                      set(await api());
                      go(3);
                    } catch {
                      E("Confira o arquivo de planejamento.");
                    }
                  }}
                />
              </label>
            </article>
            <article>
              <h2>Acesso à API</h2>
              {s.tokens.map((t: Row) => (
                <div className="line" key={t.id}>
                  {t.name} · {t.scope}
                  <button onClick={() => submit("revokeToken", { id: t.id })}>
                    Revogar
                  </button>
                </div>
              ))}
              {plus("Novo token", () => open("Novo token"))}
            </article>
            <button onClick={() => submit("", {}, "logout")}>
              <LogOut />
              Sair
            </button>
          </section>
        )}
      </main>
      {modal && (
        <div className="overlay">
          <article role="dialog" aria-label={modal}>
            <div className="line">
              <h2>{modal}</h2>
              <button aria-label="Fechar" onClick={() => open()}>
                <X />
              </button>
            </div>
            {modal.includes("compromisso") && (
              <>
                {form(
                  item.id ? "updateTask" : "createTask",
                  "Salvar compromisso",
                  <>
                    {field("title", "Compromisso", "text", item.title)}
                    {goalSelect}
                    <div className="line">
                      {field("date", "Data", "date", item.date, true, {
                        min: cycle.start,
                        max: last,
                      })}
                      {field("time", "Hora", "time", item.time || "09:00")}
                    </div>
                    {field(
                      "reminder",
                      "Lembrete em minutos antes (−1 desativa)",
                      "number",
                      item.reminder ?? 15,
                      true,
                      { min: -1 },
                    )}
                    {!item.id && (
                      <label>
                        <input type="checkbox" name="repeat" /> Repetir toda
                        semana até o fim do ciclo
                      </label>
                    )}
                  </>,
                  "actions",
                  item.id ? { id: item.id } : {},
                )}
                {item.id && (
                  <button
                    className="link"
                    onClick={() =>
                      confirm("Excluir este compromisso?") &&
                      submit("deleteTask", { id: item.id })
                    }
                  >
                    <Trash2 />
                    Excluir
                  </button>
                )}
              </>
            )}
            {modal === "Novo objetivo" &&
              form(
                "createGoal",
                "Criar objetivo",
                <>
                  {field("title", "Objetivo")}
                  {field("area", "Área da vida (opcional)", "text", "", false)}
                  {field("unit", "Unidade de medida")}
                  <div className="line">
                    {field("current", "Atual", "number", 0, true, {
                      step: "any",
                    })}
                    {field("target", "Meta", "number", "", true, {
                      step: "any",
                      min: 0,
                    })}
                  </div>
                </>,
              )}
            {modal === "Atualizar resultado" &&
              form(
                "progress",
                "Atualizar",
                field(
                  "current",
                  item.title + " · " + item.unit,
                  "number",
                  item.current,
                  true,
                  { step: "any" },
                ),
                "actions",
                { id: item.id },
              )}
            {modal === "Novo ciclo" &&
              form(
                "createCycle",
                "Iniciar ciclo",
                <>
                  {field("name", "Nome")}
                  {field("start", "Início", "date", add(last, 1))}
                  {area("vision", "Visão anual")}
                </>,
              )}
            {modal === "Publicar no Instagram" && (
              <>
                <small>Legenda aprovada</small>
                <p>{item.text}</p>
                {runs.some((r: Row) => r.id === item.id && r.publication) ? (
                  <p>Envio já registrado. Consulte o histórico.</p>
                ) : (
                  form(
                    "publish",
                    "Confirmar publicação",
                    <>
                      <small>Usuário Composio · {s.accountId}</small>
                      {field("account", "ID da conta conectada")}
                      {field(
                        "at",
                        "Agendar no seu fuso (vazio para enviar agora)",
                        "datetime-local",
                        "",
                        false,
                      )}
                      {field("instagramId", "ID do Instagram")}
                      {field(
                        "image",
                        "URL pública da imagem (HTTPS)",
                        "url",
                        "",
                        true,
                        { pattern: "https://.+" },
                      )}
                      <label>
                        Compromisso a concluir
                        <select name="taskId">
                          <option value="">Nenhum</option>
                          {tasks
                            .filter((t: Row) => !t.done)
                            .map((t: Row) => (
                              <option key={t.id} value={t.id}>
                                {format(t.date)} · {t.title}
                              </option>
                            ))}
                        </select>
                      </label>
                      <small>
                        Confira a conta e a imagem. Ao confirmar, a publicação
                        será enviada ao Instagram.
                      </small>
                    </>,
                    "actions",
                    { id: item.id },
                  )
                )}
              </>
            )}
            {modal === "Novo token" &&
              (token ? (
                <p>
                  Copie agora e guarde em segurança.
                  <br />
                  <code>{token}</code>
                </p>
              ) : (
                form(
                  "",
                  "Gerar token",
                  <>
                    {field("name", "Nome do cliente")}
                    <label>
                      Permissão
                      <select name="scope">
                        <option value="read">Leitura</option>
                        <option value="write">Escrita</option>
                      </select>
                    </label>
                  </>,
                  "tokens",
                )
              ))}
            {modal === "Notificações" &&
              (notifications.length ? (
                <>
                  {notifications.map((n: Row) => (
                    <p key={n.id}>{n.text}</p>
                  ))}
                  <button
                    className="primary"
                    onClick={() => submit("readNotifications")}
                  >
                    Marcar como lidas
                  </button>
                </>
              ) : (
                <p>Sem notificações.</p>
              ))}
            {modal === "Novo agente" &&
              form(
                "createAgent",
                "Criar agente",
                <>
                  {field("name", "Nome")}
                  <label>
                    Função
                    <select name="kind">
                      <option value="editorial">Editorial</option>
                      <option value="review">Revisão</option>
                    </select>
                  </label>
                  {goalSelect}
                  {area("instructions", "Instruções")}
                  <label>
                    Provedor
                    <select name="provider" onChange={(e) => V(e.target.value)}>
                      <option value="local">Local</option>
                      {!cloud && <option value="openai">OpenAI</option>}
                      {!cloud && <option value="anthropic">Anthropic</option>}
                    </select>
                  </label>
                  {provider !== "local" && (
                    <>
                      <small>
                        O provedor receberá dados do plano e poderá cobrar pelo
                        uso.
                      </small>
                      {field("apiKey", "Chave de API", "password")}
                    </>
                  )}
                  <div className="line">
                    <label>
                      Agenda
                      <select name="day">
                        {[
                          "Manual",
                          "Domingo",
                          "Segunda",
                          "Terça",
                          "Quarta",
                          "Quinta",
                          "Sexta",
                          "Sábado",
                        ].map((d, i) => (
                          <option key={d} value={i - 1}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </label>
                    {field("time", "Hora", "time", "08:00")}
                  </div>
                </>,
              )}
            {warning}
          </article>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
