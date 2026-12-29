import config from "./firebase-config.js";
const el=id=>document.getElementById(id);
const status=el("cloudStatus"),panel=el("cloudPanel");
let api,account,unsubscribe;
function error(e){status.textContent="Online režim: "+(e.code||e.message||"chyba");}
function showAccount(a){account=a;el("createWorld").disabled=!!a;el("joinWorld").disabled=!!a;el("chatPanel").hidden=!a;if(!a)return;status.textContent="Připojený účet · "+(a.role==="rabbit"?"Zajíček":"Veveruška");unsubscribe?.();unsubscribe=api.listen(a.worldId,items=>{const list=el("chatHistory");list.replaceChildren();for(const m of items){const p=document.createElement("p");p.textContent=(m.sender===api.uid?"Já: ":"Partner: ")+m.text;list.append(p)}list.scrollTop=list.scrollHeight},error)}
async function action(fn){for(const b of panel.querySelectorAll("button"))b.disabled=true;try{await fn()}catch(e){error(e)}finally{for(const b of panel.querySelectorAll("button"))b.disabled=false;el("createWorld").disabled=!!account;el("joinWorld").disabled=!!account}}
if(!config){status.textContent="Online režim čeká na konfiguraci Firebase."}else{try{const {connect}=await import("./cloud.js");api=await connect(config);panel.hidden=false;status.textContent="Přihlášeno anonymně.";showAccount(await api.account());const token=new URLSearchParams(location.hash.slice(1)).get("invite");if(token)el("inviteInput").value=token;
el("createWorld").onclick=()=>action(async()=>{const link=await api.create(el("role").value);el("inviteLink").value=link;el("inviteLink").hidden=false;showAccount(await api.account())});
el("joinWorld").onclick=()=>action(async()=>{let token=el("inviteInput").value.trim();if(token.includes("#"))token=new URLSearchParams(new URL(token).hash.slice(1)).get("invite");await api.join(token);history.replaceState(null,"",location.pathname+location.search);showAccount(await api.account())});
el("chatForm").onsubmit=async e=>{e.preventDefault();const input=el("chatInput"),button=el("sendChat");if(!account||button.disabled)return;button.disabled=true;try{await api.send(account.worldId,input.value);input.value=""}catch(e){error(e)}finally{button.disabled=false}};
}catch(e){error(e)}}
window.addEventListener("pagehide",()=>unsubscribe?.());
