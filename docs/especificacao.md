# Especificação funcional do piloto

| Fluxo | Regra observável | Verificação |
| --- | --- | --- |
| Entrada | Cadastro inicia ciclo na segunda-feira local. Demonstração cria uma conta isolada por 24 horas | Cadastro, login e demonstração |
| Planejamento | Cada ciclo cobre 84 dias desde o início escolhido. O objetivo tem área opcional, unidade, valor atual e alvo positivo | Recusar compromisso no dia 85 |
| Recorrência | Gerar ocorrências semanais independentes até o fim do ciclo | Doze ocorrências quando a primeira cai na semana 1 |
| Semana | Confirmar fixa compromissos existentes. Adições posteriores são extras. Aceitar uma proposta adiciona tarefas, descartar preserva o plano | Testar os dois estados antes e depois do aceite |
| Placar | Arredondar cem vezes concluídos planejados dividido pelo total planejado. Sem plano fica sem nota. O valor do indicador da meta é independente | Semana vazia, 0%, parcial e 100% |
| Revisão | Registrar texto e congelar a nota. Alterações posteriores de conclusão preservam o registro | Consultar a revisão após reabrir uma tarefa |
| Notificação | Revalidar conclusão e janela no fuso da conta. A caixa interna guarda os cem avisos mais recentes. SMTP para e-mail verificado na janela configurada, por padrão das 8h às 21h | Disparar duas verificações no mesmo minuto e conferir um único aviso |
| Agente | Manual ou semanal. Um agente pausado não inicia uma nova execução. A pausa não interrompe uma chamada já enviada | Agendar, pausar, retomar e aguardar decisão |
| Autorização | Um token de leitura consulta o estado. Escrita pode alterar planos e disparar custos de IA. Aprovação, publicação e administração exigem sessão | Recusar escrita com leitura, IDs de outra conta e token revogado |
| Portabilidade | Importar acrescenta ciclos com novos IDs e lembretes desligados. Não importa credenciais, agentes ou publicações | Exportar, importar e conferir os ciclos |
| Publicação | Rascunho editorial aprovado, confirmação adicional de destino, imagem e horário, verificação da conta pelo worker | Recusar duplicata e titular divergente. Concluir tarefa somente com ID externo |
| Acesso | Confirmação e redefinição por link de uso único, validade de 30 minutos | Reutilização falha e a senha antiga perde acesso |
| Blocos | Capacidade em minutos. Dias de 0 a 6, intervalo em semanas e data final inclusiva | Encerrar a série preserva o plano congelado e as tarefas concluídas |
| Evidência | Uma tática pode exigir um comprovante textual | Recusar conclusão vazia e manter a evidência ao repetir a mesma conclusão |
| Encontro | Um registro por semana com parceiro, obstáculo e próxima ação | Exportar e importar com a retrospectiva e a visão anual |
| Delegação | Agente da conta e acesso à tarefa. Repasse somente de versão aprovada | Revogar leitura ou editar origem antes da execução |
| Artefato | Código aprovado, conta autenticada, uma reserva por execução | Recusar alteração do código, duplicação e download por outra conta |

## Experiência

Hoje começa pelos compromissos e mostra o placar e os objetivos. Semana apresenta os sete dias e a confirmação. Ciclo permite alternar o plano ativo. Revisão registra decisões. Agentes concentra criação, agendamento e decisões. Configurações controla identidade, fuso, exportação e clientes. O visual usa DM Serif Display, DM Sans, verde escuro e laranja sobre fundo claro. A paisagem vetorial e as fontes acompanham a instalação.

## Próximas validações

Testar o produto durante um ciclo com pessoas, medir tempo até a primeira semana confirmada e observar a segunda revisão sem ajuda. Antes de abrir uma instalação compartilhada, valide custos, isolamento sob carga, retenção, fornecedores e restauração de backups. Edição visual de grafos e busca semântica permanecem possibilidades de evolução.
