# Contrato da API do Doze

GET /api/state e POST /api/actions retornam o estado do ciclo selecionado. Envie JSON com action e os campos da operação. Use cookie de sessão ou Authorization Bearer. Datas seguem YYYY-MM-DD e horas HH:mm no fuso da conta. IDs são textos. Respostas de erro incluem error.

## Estado e ações

```ts
State = {user:{name,email,timezone},cycle:{id,name,start,vision},cycles:Cycle[],week:number,goals:Goal[],tasks:Task[],reviews:{week:number,text:string,score:number|null}[],agents:Agent[],runs:Run[],notifications:{id,text,read:boolean}[],tokens:{id,name,scope}[]}
Goal={id,title,area,unit,current:number,target:number}
Task={id,title,goalId:string,date,time,done:boolean,reminder:number,extra:boolean} // reminder em minutos, -1 desliga. goalId vazio é permitido
Agent={id,name,kind:'editorial'|'review',instructions,goalId,provider:'local'|'openai'|'anthropic',paused:boolean,time,day:number} // day -1 manual ou 0 domingo a 6 sábado
Run={id,agentId,text,status:'queued'|'waiting'|'approved'|'rejected'|'failed',createdAt}
POST /api/register {name,email,password,timezone,demo?:boolean}, /api/login {email,password} retornam o estado. /api/logout POST. GET /api/state 401 if anonymous. POST /api/tokens {name,scope:'read'|'write'} retorna {token}. POST /api/demo {} inicia uma sessão de demonstração.
Ações
createCycle {name,start,vision}, selectCycle {id}, createGoal {title,area,unit,current,target}, progress {id,current}, createTask {title,goalId,date,time,reminder,repeat?:boolean} repete semanalmente até o fim do ciclo, updateTask {id,title,goalId,date,time,reminder}, complete {id,done:boolean}, deleteTask {id}, review {week,text}, createAgent {name,kind,instructions,goalId,provider,apiKey?,time,day}, pauseAgent {id,paused}, runAgent {id}, decide {id,decision:'approve'|'reject'}, readNotifications {}, revokeToken {id}, settings {name,timezone}.
```

Consulte o estado para acompanhar execuções assíncronas. O primeiro ciclo começa na segunda-feira da semana atual. A revisão fixa a nota e adições posteriores entram como extras.

## Planejamento assistido e publicação

- proposeWeek recebe week e items com os campos de createTask, sem repetição. resolveWeek recebe id da proposta e accept booleano. confirmWeek recebe week e fixa o plano. O estado inclui proposals e confirmed.
- createDraft recebe agentId editorial ativo e text. Registra versão independente aguardando decisão da pessoa. A sessão web decide sobre o texto com decide.
- publish recebe id da execução editorial aprovada, account da conexão Composio, instagramId numérico como texto, image HTTPS, taskId opcional e at opcional no formato YYYY-MM-DDTHH:mm no fuso da conta. O estado retorna publication na execução com status scheduled, sending, published ou uncertain. Uma reserva por execução.
- GET /api/export e POST /api/import transferem JSON de planejamento com version 1 e plans. A importação limita o corpo a 4 MB, troca IDs e desliga lembretes.
- A sessão web controla importação, exportação, tokens e as ações decide, settings, revokeToken, selectCycle, createAgent, publish, confirmWeek e resolveWeek. Clientes write podem executar agentes configurados. Token read só consulta o estado.
- Erros usam 400 para entrada inválida, 401 para autenticação, 403 para permissão, 404 para item ausente e 409 para decisão ou publicação já registrada.

## Versão 1 e extensões

O servidor preserva os caminhos /api anteriores. O contrato de integração está em GET /api/v1/openapi.json. O mesmo corpo JSON vale para POST /api/v1/actions. Envie Content-Type application/json, inclusive em comandos com corpo vazio.

| Operação | Campos e regras |
| --- | --- |
| annual, cycleSettings, strategy | year como quatro dígitos e vision para o ano. vision e capacity em minutos para o ciclo. id e strategy para a meta |
| createTask | duration em minutos, days com domingo 0 até sábado 6, interval de 1 a 12 semanas, until inclusivo, requireEvidence booleano |
| complete, stopSeries | evidence obrigatório quando solicitado ao concluir. stopSeries recebe id da ocorrência inicial |
| meeting, retrospective | week, partner, obstacle, next para o encontro. wins, lessons, changes para a pausa |
| createAgent, updateAgent | kind aceita review, architect, planner, coach, research e editorial. tools pode conter cycle, tasks, goals, memory e handoff. model, criterion, memory, budget, rate e maxTokens configuram o pedido |
| runAgent | id do agente e taskId opcional para restringir a leitura a uma tarefa |
| editRun, decide, rateRun, handoff, publish | id da execução e revision da versão exibida, inicialmente 0. Enviar respectivamente text, decision, rating de 1 a 5, agentId ou a reserva de publicação |
| cancelRun, retryRun | id da execução. O histórico distingue cancelamento de falha |

Somente a sessão pessoal pode administrar agentes, editar, cancelar, retomar, avaliar, repassar e aprovar. O token de escrita pode disparar um agente já configurado. A memória cadastrada não aparece no estado de clientes Bearer. O texto produzido pode refletir informações que o agente leu.

POST /api/v1/access recebe email e kind igual a verify ou reset. POST /api/v1/redeem recebe kind, token e password em caso de reset. POST /api/v1/connections recebe toolkit. GET no mesmo caminho lista as contas ativas e automações. POST /api/v1/automate aceita taskId, channel, account, trigger e minutes. Use channel igual a agent, googlecalendar, gmail ou webhook. trigger aceita now, completed ou before. Para cancelar envie cancel com o ID da regra. Para preferências envie window com start, end e email booleano.

POST /api/v1/sandbox recebe run, language igual a python ou node e source idêntico ao texto aprovado. GET /api/v1/sandbox lista trabalhos. GET /api/v1/artifact?id=UUID retorna o texto de um trabalho pronto. Essas operações exigem sessão pessoal.
