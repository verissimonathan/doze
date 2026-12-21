import { Agents } from "./Agents";
import { Access, Planning, Connections } from "./Extensions";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Sun,
  Moon,
  Search,
  PanelsTopLeft,
  ListChecks,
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
    <svg viewBox="-22 -22 44 44" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <rect
          key={i}
          x="-2.7"
          y="-21"
          width="5.4"
          height="13"
          rx="2.7"
          fill={i < 4 ? "#d54f23" : "#ed7945"}
          transform={`rotate(${30 * i})`}
        />
      ))}
    </svg>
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
    [filter, F] = useState(0),
    [query, Q] = useState(""),
    [dark, D] = useState(() =>
      localStorage.theme
        ? localStorage.theme === "dark"
        : matchMedia("(prefers-color-scheme: dark)").matches,
    );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (!modal || !s) return;
    const dialog = document.querySelector<HTMLDialogElement>("dialog.overlay");
    dialog?.showModal();
    dialog?.querySelector<HTMLInputElement>("input,textarea")?.focus();
    return () => dialog?.close();
  }, [modal, !!s]);
  function open(name = "", row: Row = {}) {
    E("");
    M(name);
    I(row);
    Q("");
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
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        s &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        open("Buscar");
      }
      if (e.key === "Escape" && s) {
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
        if ("duration" in fields) {
          fields.duration = Number(fields.duration);
          fields.requireEvidence = Boolean(fields.requireEvidence);
        }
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
  if (/^#(verify|reset)=/.test(location.hash))
    return (
      <main>
        <Access state={s} />
      </main>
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
            <Access state={s} />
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
  const agenda = daily(today),
    pending = agenda.filter((t: Row) => !t.done).length;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: user.timezone,
    }).format(new Date()),
  );
  const themeButton = (
    <button
      aria-label="Modo escuro"
      aria-pressed={dark}
      onClick={() => {
        localStorage.theme = dark ? "light" : "dark";
        D(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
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
      {daily(d)
        .filter(
          (t: Row) =>
            page !== 0 || !filter || Boolean(t.done) === (filter === 2),
        )
        .map((t: Row) => (
          <div key={t.id} className={"task " + (t.done ? "done" : "")}>
            <button
              aria-label={(t.done ? "Reabrir " : "Concluir ") + t.title}
              className="check"
              onClick={() =>
                !t.done && t.requireEvidence
                  ? open("Registrar evidência", t)
                  : submit("complete", { id: t.id, done: !t.done })
              }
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
                  {t.duration ? " · " + t.duration + " min" : ""}
                  {t.evidence && <small>{t.evidence}</small>}
                  {t.extra ? " · Extra" : ""}
                </small>
              </span>
              <time>
                <Clock3 />
                {t.time}
              </time>
            </button>
            {s.agents.length > 0 && (
              <button
                title="Delegar"
                aria-label={"Delegar " + t.title}
                onClick={() => open("Delegar tarefa", t)}
              >
                <Bot size={17} />
              </button>
            )}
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
        <button
          className="mobile"
          aria-label="Fechar menu"
          onClick={() => N(false)}
        >
          <X />
        </button>
        {logo}
        <button
          className="find"
          onClick={() => {
            N(false);
            open("Buscar");
          }}
        >
          <Search />
          Buscar <kbd>⌘ K</kbd>
        </button>
        <nav>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <React.Fragment key={p}>
                {(i === 0 || i === 5) && (
                  <small className="category">
                    {i ? "Assistentes" : "Planejamento"}
                  </small>
                )}
                <button
                  aria-current={page === i ? "page" : undefined}
                  className={page === i ? "active" : ""}
                  key={p}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {p}
                  {i === 5 && waiting > 0 && <em>{waiting}</em>}
                </button>
              </React.Fragment>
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
          <div className="crumb">
            <PanelsTopLeft /> Meu espaço <ChevronRight />
            <b>{pages[page]}</b>
          </div>
          <div className="mobile">{logo}</div>
          <button
            className="mobile"
            aria-label="Buscar"
            onClick={() => open("Buscar")}
          >
            <Search />
          </button>
          {themeButton}
          <button
            className="bell"
            aria-label="Notificações"
            onClick={() => open("Notificações")}
          >
            <Bell />
            {notifications.some((n: Row) => !n.read) && <em />}
          </button>
          <div className="desktop">
            {page === 2
              ? newGoal
              : page === 3
                ? plus("Novo ciclo", () => open("Novo ciclo"))
                : plus("Novo compromisso", create)}
          </div>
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
            <h1>
              {hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"},{" "}
              {user.name.split(" ")[0]}.
            </h1>
            <p>
              {pending
                ? `Você tem ${pending} compromisso${pending === 1 ? "" : "s"} pela frente.`
                : agenda.length
                  ? "Você concluiu a agenda de hoje."
                  : "Sua agenda está livre hoje."}
            </p>
            <button onClick={() => go(3)}>
              Semana {w} de 12 <ChevronRight />
            </button>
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
                  <h2>Agenda de hoje</h2>
                  <button aria-label="Novo compromisso" onClick={create}>
                    <Plus />
                  </button>
                </div>
                <div className="tabs">
                  {["Todos", "Pendentes", "Concluídos"].map((label, j) => (
                    <button
                      key={label}
                      aria-pressed={filter === j}
                      onClick={() => F(j)}
                    >
                      {label}{" "}
                      {[agenda.length, pending, agenda.length - pending][j]}
                    </button>
                  ))}
                </div>
                {list(today)}
                {filter > 0 &&
                  agenda.length > 0 &&
                  !(filter === 1 ? pending : agenda.length - pending) && (
                    <p>Nenhum compromisso neste filtro.</p>
                  )}
              </article>
              {!goals.length && (
                <article>
                  <h2>Seu primeiro ciclo</h2>
                  <p>
                    Escolha um resultado para as próximas 12 semanas. Depois,
                    reserve tempo na semana para avançar.
                  </p>
                  {newGoal}
                  <button className="link" onClick={() => go(1)}>
                    <ListChecks />
                    Planejar semana
                  </button>
                </article>
              )}{" "}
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
              <Planning state={s} submit={submit} week={w} section="week" />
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
            <Planning state={s} submit={submit} week={w} section="cycle" />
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
            <Planning state={s} submit={submit} week={w} section="review" />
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
        {page === 5 && <Agents s={s} submit={submit} open={open} />}
        {page === 6 && (
          <section>
            <Access state={s} />
            <Connections state={s} submit={submit} />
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
      <footer>
        {[0, 1, 2, 5, 7].map((i) => {
          const Icon = icons[i] || Menu;
          return (
            <button
              key={i}
              aria-current={i === page ? "page" : undefined}
              onClick={() => (i === 7 ? N(true) : go(i))}
            >
              <Icon />
              {pages[i] || "Mais"}
            </button>
          );
        })}
      </footer>
      {modal && (
        <dialog
          className="overlay"
          aria-label={modal}
          onCancel={() => open()}
          onClick={(e) => {
            if (e.target === e.currentTarget) open();
          }}
        >
          <article>
            <div className="line">
              <h2>{modal}</h2>
              <button aria-label="Fechar" onClick={() => open()}>
                <X />
              </button>
            </div>
            {modal === "Buscar" && (
              <>
                <input
                  autoFocus
                  aria-label="Buscar"
                  placeholder="Telas, ações, objetivos e compromissos"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
                {[
                  ...pages.map((label, i) => ({ label, run: () => go(i) })),
                  { label: "Novo compromisso", run: create },
                  { label: "Novo objetivo", run: () => open("Novo objetivo") },
                  ...goals.map((g: Row) => ({
                    label: g.title,
                    run: () => open("Atualizar resultado", g),
                  })),
                  ...tasks.map((t: Row) => ({
                    label: t.title + " · " + format(t.date),
                    run: () => {
                      go(1);
                      W(
                        1 +
                          Math.floor(
                            (+date(t.date) - +date(cycle.start)) / 604800000,
                          ),
                      );
                    },
                  })),
                ]
                  .filter((a) =>
                    a.label.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((a, i) => (
                    <button className="result" key={i} onClick={a.run}>
                      {a.label}
                      <ChevronRight />
                    </button>
                  ))}
              </>
            )}
            {modal === "Delegar tarefa" && (
              <>
                <p>{item.title}</p>
                <small>
                  Apenas esta tarefa será incluída na leitura de compromissos.
                  As demais permissões continuam válidas. Modelos externos podem
                  gerar custos.
                </small>
                {s.agents
                  .filter(
                    (a: Row) =>
                      !a.paused &&
                      (!a.goalId || a.goalId === item.goalId) &&
                      (!a.tools || a.tools.includes("tasks")),
                  )
                  .map((a: Row) => (
                    <button
                      key={a.id}
                      onClick={() =>
                        submit("runAgent", { id: a.id, taskId: item.id })
                      }
                    >
                      <Bot />
                      {a.name} · {a.provider}
                    </button>
                  ))}
                <button className="link" onClick={() => go(5)}>
                  Configurar agentes
                </button>
              </>
            )}
            {modal === "Registrar evidência" &&
              form(
                "complete",
                "Concluir",
                <label>
                  Evidência
                  <textarea required name="evidence" />
                </label>,
                "actions",
                { id: item.id, done: true },
              )}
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
                    {field(
                      "duration",
                      "Duração em minutos",
                      "number",
                      item.duration ?? 30,
                      true,
                      { min: 1, max: 1440 },
                    )}
                    <label>
                      <input
                        type="checkbox"
                        name="requireEvidence"
                        defaultChecked={item.requireEvidence}
                      />
                      Exigir evidência ao concluir
                    </label>{" "}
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
                  {area("vision", "Visão do ciclo")}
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
                    { id: item.id, revision: item.revision ?? 0 },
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

            {warning}
          </article>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
