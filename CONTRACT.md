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
