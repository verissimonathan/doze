// Only the server-selected scopes, registered callback origin and a random
// hexadecimal nonce enter this page. No script or third-party assets.
export function consentPage(callback: string, nonce: string, scopes: string[]) {
  const choices = Object.entries({
    plan: ["Alterar planejamento", "Criar objetivos, compromissos e revisões."],
    draft: ["Criar rascunhos", "Enviar textos para a sua revisão."],
    execute: ["Executar agentes", "Pode gerar custos na conta do provedor."],
  }).filter(([scope]) => scopes.includes(scope));
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Conectar ao Doze</title>
<style nonce="${nonce}">
:root{color-scheme:light dark;--ink:#182f2b;--quiet:#536660;--panel:#fff;--bg:#f7f7f3;--edge:#dce3dc;--action:#124f41;--accent:#dd5526}
@media(prefers-color-scheme:dark){:root{--ink:#f1f7f4;--quiet:#bfd0c8;--panel:#162f29;--bg:#0e211c;--edge:#36584c;--action:#246f5c;--accent:#ff9367}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif}
main{max-width:500px;margin:clamp(16px,5vw,56px) auto;padding:0 16px}
header,h1{font-family:Georgia,serif;letter-spacing:-.04em}header{font-size:30px;font-weight:bold;display:flex;align-items:center;gap:9px;margin-bottom:20px}
i{display:inline-block;width:28px;height:28px;background:repeating-conic-gradient(var(--accent) 0deg 16deg,transparent 16deg 30deg);border-radius:50%;mask:radial-gradient(transparent 23%,#000 25%)}
article{background:var(--panel);border:1px solid var(--edge);border-radius:22px;padding:clamp(18px,4vw,30px)}
h1{font-size:32px;line-height:1.1;margin:0 0 10px}p{margin:0 0 18px;overflow-wrap:anywhere}small{display:block;color:var(--quiet);font-size:14px;margin-top:3px;font-weight:400}
label{display:block;font-weight:600}.choice{cursor:pointer;display:flex;align-items:center;gap:12px;border-top:1px solid var(--edge);padding:14px 0}
input[type=checkbox]{flex:none;width:20px;height:20px;accent-color:var(--action)}
input[type=password],button{font:inherit;width:100%;border:1px solid var(--edge);border-radius:10px;min-height:46px;padding:10px;margin:8px 0;background:var(--bg);color:var(--ink)}
button{cursor:pointer;font-weight:600}button:first-of-type{margin-top:20px;background:var(--action);color:white;border:none}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
</style></head>
<body><main><header><i aria-hidden="true"></i>Doze</header>
<article><h1>Conectar assistente</h1><p>Confira o destino antes de autorizar<br><strong>${new URL(callback).origin}</strong></p>
<p>O assistente poderá consultar metas, compromissos e execuções por até 7 dias. Para revogar o acesso, exclua o token no Doze.</p>
<form method=post action="/consent">
<input type=hidden name=nonce value="${nonce}">
${choices.map(([scope, [title, description]]) => `<label class="choice"><input type=checkbox name=allow value="${scope}"><span>${title}<small>${description}</small></span></label>`).join("")}
<label>Token exclusivo deste cliente<input type=password name=token autocomplete=off required aria-describedby="hint"></label>
<small id="hint">Crie um token em Configurações no Doze. Para alterar dados, use um token de escrita. Nunca envie o token pelo chat.</small>
<button type=submit>Autorizar</button>
<button type=submit name=decision value=deny formnovalidate>Cancelar</button>
</form></article></main></body></html>`;
}
