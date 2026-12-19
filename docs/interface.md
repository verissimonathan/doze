# Interface do Doze

A marca usa doze raios e a ilustração do protótipo em SVG local. DM Serif Display identifica títulos e DM Sans atende à navegação, aos números e aos formulários. A interface segue o tema do sistema até a primeira escolha manual. O botão de lua ou sol guarda a preferência neste navegador.

## Uso

- Em Hoje, filtre a agenda por situação. Quem ainda não tem objetivos encontra um guia para definir o primeiro resultado e planejar a semana.
- Use Ctrl+K ou ⌘K para buscar telas, criar compromissos ou objetivos, atualizar resultados e localizar a semana de um compromisso. Esc fecha a janela.
- Em telas de até 920 px, a barra inferior oferece Hoje, Semana, Objetivos e Agentes. Mais abre a navegação completa.
- Ao criar um compromisso, informe a duração e escolha se a conclusão exige evidência. A agenda exibe a evidência registrada.

## Manutenção

As cores ficam nas variáveis de estilo em web/style.css. Use --ink para texto, --mut para informação secundária, --line para divisórias, --panel para cartões e --solid para botões com texto branco. O diálogo nativo mantém o foco no formulário. Respeite prefers-reduced-motion nas transições.

Ao revisar o layout, teste a navegação e os diálogos nas larguras de 320, 390, 980 e 1440 px, com teclado e nos dois temas. Confira nomes longos, agenda vazia, pendências e revisão concluída.
