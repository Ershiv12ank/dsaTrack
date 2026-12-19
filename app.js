const KEY="dsa-java-tracker-v1";
const GUEST_KEY="dsa-java-tracker-guest";
let currentUser=null,authSettings=null,guestMode=sessionStorage.getItem(GUEST_KEY)==="1";
let authMode="login",inviteToken=null,authMsg=null,authBusy=false;
let syncState="local",syncTimer=null,showMigrateBanner=false;

const userKey=()=>currentUser?`${KEY}:${currentUser.id}`:KEY;
let S={};
function loadLocal(){try{S=JSON.parse(localStorage.getItem(userKey())||"{}")}catch(e){S={}}}
loadLocal();

function updateSyncBadge(){
  const el=document.getElementById("sync-pill");
  if(!el)return;
  const map={
    synced:{cls:"synced",txt:"Synced"},
    saving:{cls:"saving",txt:"Saving…"},
    loading:{cls:"saving",txt:"Loading…"},
    error:{cls:"error",txt:"Sync error"},
    local:{cls:"",txt:"Local only"}
  };
  const m=map[syncState]||map.local;
  el.className=`sync-pill ${m.cls}`;
  el.textContent=m.txt;
}

function save(){
  try{localStorage.setItem(userKey(),JSON.stringify(S))}catch(e){}
  if(currentUser&&window.DSA_AUTH){
    syncState="saving";
    updateSyncBadge();
    clearTimeout(syncTimer);
    syncTimer=setTimeout(async()=>{
      try{
        await window.DSA_AUTH.saveProgress(S);
        syncState="synced";
      }catch(e){
        syncState="error";
      }
      updateSyncBadge();
    },500);
  }
}

async function loadUserProgress(user){
  currentUser=user;
  guestMode=false;
  sessionStorage.removeItem(GUEST_KEY);
  loadLocal();
  syncState="loading";
  render();
  try{
    const res=await window.DSA_AUTH.fetchProgress();
    const cloud=res&&res.progress&&typeof res.progress==="object"?res.progress:{};
    if(Object.keys(cloud).length>0){
      S=cloud;
      try{localStorage.setItem(userKey(),JSON.stringify(S))}catch(e){}
      showMigrateBanner=false;
    }else{
      let legacy={};
      try{legacy=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){}
      showMigrateBanner=Object.keys(legacy).length>0;
    }
    syncState="synced";
  }catch(e){
    syncState="error";
  }
  render();
}

const id=(w,n)=>w+"-"+n,get=(w,n)=>S[id(w,n)]||{};
const code=s=>s==="Independent"?"I":s==="With help"?"H":s==="Retry"?"R":"";
let view="dash",wk=1,F={q:"",s:"all",l:"all",w:"all"},open=new Set();
const fmt=d=>new Date(d+"T00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function wstats(W){let i=0,h=0,r=0;W.probs.forEach(p=>{const c=code(get(W.w,p.n).s);if(c==="I")i++;if(c==="H")h++;if(c==="R")r++});return{i,h,r,done:i+h,tot:W.probs.length}}
function all(){return WEEKS.flatMap(W=>W.probs.map(p=>({...p,w:W.w,st:get(W.w,p.n)})))}
function retryDue(st){if(st.s!=="Retry"||!st.la)return null;const d=new Date(st.la);d.setDate(d.getDate()+2);return d}

function userCardHtml(){
  if(currentUser){
    const label=currentUser.user_metadata?.full_name||currentUser.email||"Signed in";
    const sub=currentUser.user_metadata?.full_name&&currentUser.email?currentUser.email:"Cloud sync";
    const badgeMap={synced:"Synced",saving:"Saving…",loading:"Loading…",error:"Sync error",local:"Local only"};
    const clsMap={synced:"synced",saving:"saving",loading:"saving",error:"error",local:""};
    return `<div class="user-card">
      <div class="u-name" title="${esc(label)}">${esc(label)}</div>
      <div class="u-sub"><span title="${esc(sub)}">${esc(sub)}</span><span id="sync-pill" class="sync-pill ${clsMap[syncState]||""}">${badgeMap[syncState]||"Synced"}</span></div>
      <button class="u-btn" id="logout-btn">Sign out</button>
    </div>`;
  }
  if(guestMode){
    return `<div class="user-card">
      <div class="u-name">Guest (local only)</div>
      <div class="u-sub"><span>Saved in this browser</span><span id="sync-pill" class="sync-pill">Local</span></div>
      <button class="u-btn" id="signin-btn">Sign in to sync</button>
    </div>`;
  }
  return `<div class="user-card">
    <div class="u-name">Not signed in</div>
    <div class="u-sub"><span>Sign in for cloud sync</span></div>
  </div>`;
}

function sideHtml(){let h='<div class="logo"><i>&lt;/&gt;</i>DSA Java Tracker</div>';
h+=userCardHtml();
if(!currentUser&&!guestMode){
  h+='<div class="sec">Account</div><button class="nav on" id="signin-btn"><div class="t"><b>Sign in / Sign up</b><small>Sync across devices</small></div></button>';
  h+='<button class="nav" id="th"><div class="t"><b>Toggle theme</b></div></button>';
  return h;
}
h+=nb("dash","Dashboard","Overall progress")+nb("all","All problems","Filter &amp; final sweep");
h+='<div class="sec">Weeks</div>';
WEEKS.forEach(W=>{const s=wstats(W),name=W.title.replace(/^Week \d+ /,"").replace(/ in Java.*/,"");
h+=`<button class="nav ${view==="week"&&wk===W.w?"on":""}" data-v="week" data-w="${W.w}"><div class="t"><b>W${W.w} · ${esc(name)}</b><small>${s.done}/${s.tot} solved</small></div><span class="pc">${Math.round(s.done/s.tot*100)}%</span></button>`});
h+='<div class="sec">Data</div><button class="nav" id="exp"><div class="t"><b>Export backup</b></div></button><button class="nav" id="imp"><div class="t"><b>Import backup</b></div></button><button class="nav" id="th"><div class="t"><b>Toggle theme</b></div></button><button class="nav" id="rst"><div class="t"><b>Reset all</b></div></button>';
return h}
const nb=(v,t,s)=>`<button class="nav ${view===v?"on":""}" data-v="${v}"><div class="t"><b>${t}</b><small>${s}</small></div></button>`;
function barH(i,h,r,t){return`<div class="bar"><span style="width:${i/t*100}%;background:var(--ok)"></span><span style="width:${h/t*100}%;background:var(--help)"></span><span style="width:${r/t*100}%;background:var(--retry)"></span></div>`}

function migrateBannerHtml(){
  if(!currentUser||!showMigrateBanner)return "";
  return `<div class="banner"><div><b>Local progress found</b> — import your previous browser progress into your cloud account?</div><div style="display:flex;gap:8px"><button class="btn-primary" id="migrate-yes" style="padding:7px 12px">Import to cloud</button><button class="b" id="migrate-no">Dismiss</button></div></div>`;
}

function authView(){
  const allowSignup=!authSettings||!authSettings.disable_signup;
  const ext=authSettings&&authSettings.external?Object.entries(authSettings.external).filter(([,v])=>v).map(([k])=>k):[];
  const names={google:"Google",github:"GitHub",gitlab:"GitLab",bitbucket:"Bitbucket"};
  const msgHtml=authMsg?`<div class="auth-msg ${authMsg.type}">${esc(authMsg.text)}</div>`:"";

  if(authMode==="invite"){
    return `<div class="auth-wrap"><div class="card auth-card">
      <h1>Accept invitation</h1>
      <p class="sub" style="margin-bottom:16px">Choose a password to activate your DSA Java Tracker account.</p>
      ${msgHtml}
      <form class="auth-form" id="auth-form">
        <div><label>Password</label><input type="password" id="auth-pass" required minlength="6" placeholder="At least 6 characters"></div>
        <button class="btn-primary" type="submit" ${authBusy?"disabled":""}>${authBusy?"Creating account…":"Activate account"}</button>
      </form>
    </div></div>`;
  }

  if(authMode==="forgot"){
    return `<div class="auth-wrap"><div class="card auth-card">
      <h1>Reset password</h1>
      <p class="sub" style="margin-bottom:16px">Enter your email and we will send a password reset link.</p>
      ${msgHtml}
      <form class="auth-form" id="auth-form">
        <div><label>Email</label><input type="email" id="auth-email" required placeholder="you@example.com"></div>
        <button class="btn-primary" type="submit" ${authBusy?"disabled":""}>${authBusy?"Sending…":"Send reset link"}</button>
      </form>
      <div class="auth-links"><button class="link-btn" data-authmode="login">Back to sign in</button></div>
    </div></div>`;
  }

  return `<div class="auth-wrap"><div class="card auth-card">
    <h1>DSA Java Tracker</h1>
    <p class="sub" style="margin-bottom:0">Sign in so your progress, notes, and retry schedule sync across devices.</p>
    <div class="auth-tabs">
      <button type="button" class="${authMode==="login"?"on":""}" data-authmode="login">Sign in</button>
      ${allowSignup?`<button type="button" class="${authMode==="signup"?"on":""}" data-authmode="signup">Create account</button>`:""}
    </div>
    ${msgHtml}
    <form class="auth-form" id="auth-form">
      ${authMode==="signup"?`<div><label>Name</label><input type="text" id="auth-name" placeholder="Your name"></div>`:""}
      <div><label>Email</label><input type="email" id="auth-email" required placeholder="you@example.com"></div>
      <div><label>Password</label><input type="password" id="auth-pass" required minlength="6" placeholder="••••••••"></div>
      <button class="btn-primary" type="submit" ${authBusy?"disabled":""}>${authBusy?"Please wait…":authMode==="signup"?"Create account":"Sign in"}</button>
    </form>
    ${ext.length?`<div class="auth-oauth">${ext.map(p=>`<button type="button" data-oauth="${esc(p)}">Continue with ${esc(names[p]||p)}</button>`).join("")}</div>`:""}
    <div class="auth-links">
      <button class="link-btn" data-authmode="forgot">Forgot password?</button>
      <button class="link-btn" id="guest-btn">Continue locally without sync</button>
    </div>
  </div></div>`;
}

function dash(){const A=all(),T=A.length,I=A.filter(p=>p.st.s==="Independent").length,H=A.filter(p=>p.st.s==="With help").length,R=A.filter(p=>p.st.s==="Retry").length,D=I+H,P=T-D-R;
const lvl=l=>{const a=A.filter(p=>p.lvl===l),d=a.filter(p=>["Independent","With help"].includes(p.st.s)).length;return[d,a.length]};
const [ed,et]=lvl("Easy"),[md,mt]=lvl("Medium");
const mins=A.reduce((a,p)=>a+(+p.st.m||0),0);
const due=A.filter(p=>{const d=retryDue(p.st);return d&&d<=new Date()});
let h=`${migrateBannerHtml()}<h1>Your DSA journey</h1><p class="sub">${T} LeetCode problems in Java across ${WEEKS.length} weeks (${WEEKS.map(x=>x.w).join(", ")}). Solve in any order, and use the final sweep to clear what is left.</p>
<div class="card hero" style="margin-bottom:14px"><div class="ring" style="--p:${D/T*100}"><b>${Math.round(D/T*100)}%</b></div><div style="flex:1;min-width:220px"><div style="font-size:22px;font-weight:800">${D} of ${T} solved</div><div style="opacity:.85;margin:2px 0 12px">${I} independent · ${H} with help · ${R} to retry · ${P} pending</div>${barH(I,H,R,T)}</div></div>
<div class="grid g4" style="margin-bottom:14px">
<div class="card stat"><div class="v" style="color:var(--ok)">${I}</div><div class="l">Independent solves</div></div>
<div class="card stat"><div class="v">${P+R}</div><div class="l">Left in the final sweep</div></div>
<div class="card stat"><div class="v">${ed}/${et} · ${md}/${mt}</div><div class="l">Easy · Medium solved</div></div>
<div class="card stat"><div class="v">${Math.floor(mins/60)}h ${mins%60}m</div><div class="l">Logged practice time</div></div></div>
<div class="grid g2"><div class="card"><h3>Weeks (goal: 24 independent each)</h3>`;
WEEKS.forEach(W=>{const s=wstats(W);h+=`<div class="wk" data-v="week" data-w="${W.w}"><span class="n">Week ${W.w}</span>${barH(s.i,s.h,s.r,s.tot)}<span class="r">${s.i}/${W.goal} indep.</span></div>`});
h+=`</div><div class="card"><h3>All ${T} problems</h3><div class="heat">`;
A.forEach(p=>h+=`<div class="${code(p.st.s)}" title="W${p.w} · ${esc(p.name)}" data-v="week" data-w="${p.w}"></div>`);
h+=`</div><div class="leg"><span><i style="background:var(--ok)"></i>Independent</span><span><i style="background:var(--help)"></i>With help</span><span><i style="background:var(--retry)"></i>Retry</span><span><i style="background:var(--panel2);border:1px solid var(--bd)"></i>Pending</span></div>`;
if(due.length)h+=`<h3 style="margin-top:18px">Retry due now</h3>`+due.slice(0,6).map(p=>`<div style="font-size:13.5px;margin:4px 0">• ${esc(p.name)} <span class="badge">W${p.w}</span></div>`).join("");
h+=`</div></div>`;return h}
function rowH(w,p){const st=get(w,p.n),c=code(st.s),o=open.has(id(w,p.n)),due=retryDue(st),isDue=due&&due<=new Date();
const sel=["Pending","Independent","With help","Retry"].map(x=>`<option ${st.s===x||(!st.s&&x==="Pending")?"selected":""}>${x}</option>`).join("");
return`<div class="row s${c} ${o?"open":""}" data-k="${id(w,p.n)}"><div class="top"><span class="num">${p.n}</span><div>${p.url?`<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>`:esc(p.name)}<small>W${w} · ${esc(p.focus)}${isDue?' <span class="badge">Retry due</span>':due?` · retry after ${due.toLocaleDateString("en-GB",{day:"numeric",month:"short"})}`:""}</small></div><span class="lv ${p.lvl}">${p.lvl}</span><select class="st ${c}" data-f="s">${sel}</select><button class="x" data-t="1" title="Details">${o?"▴":"▾"}</button></div>
<div class="det"><div><label>Actual time (min) · target ${p.lvl==="Easy"?15:30}</label><input type="number" min="0" data-f="m" value="${esc(st.m)}"></div><div><label>Last attempt</label><input type="date" data-f="la" value="${esc(st.la)}"></div><div><label>Time complexity</label><input data-f="t" placeholder="O(n)" value="${esc(st.t)}"></div><div><label>Space complexity</label><input data-f="sp" placeholder="O(1)" value="${esc(st.sp)}"></div><div class="full"><label>Notes</label><textarea rows="2" data-f="n" placeholder="Pattern, mistakes, brute force idea…">${esc(st.n)}</textarea></div></div></div>`}
function weekV(){const W=WEEKS.find(x=>x.w===wk),s=wstats(W);
let h=`${migrateBannerHtml()}<h1>${esc(W.title.split(" in Java")[0])}</h1><p class="sub">${esc(W.title.split("in Java, ")[1])}</p>
<div class="grid g4" style="margin-bottom:6px"><div class="card stat"><div class="v">${s.done}/${s.tot}</div><div class="l">Solved</div></div><div class="card stat"><div class="v" style="color:var(--ok)">${s.i}/${W.goal}</div><div class="l">Independent (weekly goal)</div></div><div class="card stat"><div class="v" style="color:var(--retry)">${s.r}</div><div class="l">To retry</div></div><div class="card stat"><div class="v">${Math.max(0,W.goal-s.i)}</div><div class="l">Still needed for goal</div></div></div>`;
const days=[...new Set(W.probs.map(p=>p.date))];
days.forEach(d=>{const ps=W.probs.filter(p=>p.date===d),dn=ps.filter(p=>["Independent","With help"].includes(get(W.w,p.n).s)).length;
h+=`<div class="day"><h2>${fmt(d)}</h2><span>${esc(ps[0].focus)}</span><span class="dc">${dn}/${ps.length}</span></div>`+ps.map(p=>rowH(W.w,p)).join("")});
h+=`<div class="card rules" style="margin-top:24px"><h3>Practice rules</h3><ul style="padding-left:18px;margin:0">${W.rules.map(r=>`<li>${esc(r)}</li>`).join("")}</ul></div>`;return h}
function allV(){const A=all().filter(p=>(F.w==="all"||p.w==+F.w)&&(F.l==="all"||p.lvl===F.l)&&(F.s==="all"||(F.s==="Pending"?!p.st.s||p.st.s==="Pending":F.s==="Unsolved"?(!p.st.s||["Pending","Retry"].includes(p.st.s)):p.st.s===F.s))&&(!F.q||p.name.toLowerCase().includes(F.q.toLowerCase())));
const o=(a,b)=>a.map(x=>`<option value="${x}" ${F[b]==x?"selected":""}>${x==="all"?"All":x}</option>`).join("");
let h=`${migrateBannerHtml()}<h1>All problems</h1><p class="sub">Use “Unsolved” for your final sweep across every week.</p><div class="tools"><input id="q" placeholder="Search problem…" value="${esc(F.q)}" style="flex:1;min-width:180px">
<select data-F="s">${["all","Unsolved","Pending","Independent","With help","Retry"].map(x=>`<option ${F.s===x?"selected":""} value="${x}">${x==="all"?"Any status":x}</option>`).join("")}</select>
<select data-F="l">${o(["all","Easy","Medium"],"l")}</select><select data-F="w"><option value="all">All weeks</option>${WEEKS.map(W=>`<option value="${W.w}" ${F.w==W.w?"selected":""}>Week ${W.w}</option>`).join("")}</select></div><p class="sub" style="margin:-6px 0 12px">${A.length} problems</p>`;
return h+(A.length?A.map(p=>rowH(p.w,p)).join(""):'<div class="empty">Nothing here. Great work, or loosen the filters.</div>')}
function render(keepScroll){
  const y=scrollY;
  side.innerHTML=sideHtml();
  if(!currentUser&&!guestMode){
    main.innerHTML=authView();
  }else{
    main.innerHTML=view==="dash"?dash():view==="week"?weekV():allV();
  }
  if(keepScroll)scrollTo(0,y);
}
const side=document.getElementById("side"),main=document.getElementById("main");
document.addEventListener("click",async e=>{
  const am=e.target.closest("[data-authmode]");if(am){authMode=am.dataset.authmode;authMsg=null;render();return}
  const oa=e.target.closest("[data-oauth]");if(oa&&window.DSA_AUTH){window.DSA_AUTH.oauthLogin(oa.dataset.oauth);return}
  if(e.target.closest("#guest-btn")){guestMode=true;sessionStorage.setItem(GUEST_KEY,"1");loadLocal();syncState="local";render();return}
  if(e.target.closest("#signin-btn")){guestMode=false;sessionStorage.removeItem(GUEST_KEY);authMode="login";authMsg=null;render();return}
  if(e.target.closest("#logout-btn")){if(window.DSA_AUTH){try{await window.DSA_AUTH.logout()}catch(err){}}currentUser=null;guestMode=false;sessionStorage.removeItem(GUEST_KEY);S={};syncState="local";showMigrateBanner=false;render();return}
  if(e.target.closest("#migrate-yes")){try{const legacy=JSON.parse(localStorage.getItem(KEY)||"{}");S={...legacy,...S};showMigrateBanner=false;save();render()}catch(err){}return}
  if(e.target.closest("#migrate-no")){showMigrateBanner=false;render();return}

  const v=e.target.closest("[data-v]");if(v){view=v.dataset.v;if(v.dataset.w)wk=+v.dataset.w;render();scrollTo(0,0);return}
  const t=e.target.closest("[data-t]");if(t){const k=t.closest(".row").dataset.k;open.has(k)?open.delete(k):open.add(k);render(true);return}
  if(e.target.closest("#th")){const r=document.documentElement,dk=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;r.dataset.theme=dk?"light":"dark";return}
  if(e.target.closest("#exp")){const a=document.createElement("a");a.href="data:application/json,"+encodeURIComponent(JSON.stringify(S));a.download="dsa-tracker-backup.json";a.click();return}
  if(e.target.closest("#imp")){const i=document.createElement("input");i.type="file";i.accept=".json";i.onchange=()=>i.files[0].text().then(x=>{try{S=JSON.parse(x);save();render()}catch(err){alert("Invalid backup JSON file.")}});i.click();return}
  if(e.target.closest("#rst")){const b=e.target.closest("#rst");if(b.dataset.c){S={};save();render()}else{b.querySelector("b").textContent="Click again to confirm";b.dataset.c=1;setTimeout(()=>{b.dataset.c="";b.querySelector&&(b.querySelector("b").textContent="Reset all")},3000)}}
});

document.addEventListener("submit",async e=>{
  if(e.target.id!=="auth-form"||!window.DSA_AUTH)return;
  e.preventDefault();
  authBusy=true;authMsg=null;render();
  try{
    const email=document.getElementById("auth-email")?.value?.trim();
    const pass=document.getElementById("auth-pass")?.value;
    const name=document.getElementById("auth-name")?.value?.trim();
    if(authMode==="invite"){
      const u=await window.DSA_AUTH.acceptInvite(inviteToken,pass);
      inviteToken=null;authMode="login";authBusy=false;
      await loadUserProgress(u);
      return;
    }
    if(authMode==="forgot"){
      await window.DSA_AUTH.recoverPassword(email);
      authMsg={type:"ok",text:"Password reset email sent. Check your inbox."};
    }else if(authMode==="signup"){
      const u=await window.DSA_AUTH.signup(email,pass,name);
      if(u&&u.confirmed_at){
        authBusy=false;
        await loadUserProgress(u);
        return;
      }
      authMsg={type:"ok",text:"Account created! Check your email to confirm, then sign in."};
      authMode="login";
    }else{
      const u=await window.DSA_AUTH.login(email,pass);
      authBusy=false;
      await loadUserProgress(u);
      return;
    }
  }catch(err){
    authMsg={type:"err",text:err?.message||"Authentication failed. Make sure Netlify Identity is enabled on the site."};
  }
  authBusy=false;
  render();
});

document.addEventListener("change",e=>{const el=e.target,f=el.dataset.f,F2=el.dataset.F;
if(F2){F[F2]=el.value;render();return}
if(!f)return;const k=el.closest(".row").dataset.k;S[k]=S[k]||{};S[k][f]=el.value;save();
if(f==="s"&&!el.dataset.keep){const [w,n]=k.split("-");if(el.value==="Retry"&&!S[k].la)S[k].la=new Date().toISOString().slice(0,10);if(["Independent","With help"].includes(el.value)&&!S[k].la)S[k].la=new Date().toISOString().slice(0,10);save()}
render(true)});
document.addEventListener("input",e=>{if(e.target.id==="q"){F.q=e.target.value;const p=e.target.selectionStart;render();const q=document.getElementById("q");q.focus();q.setSelectionRange(p,p)}
else if(e.target.dataset.f==="n"){const k=e.target.closest(".row").dataset.k;S[k]=S[k]||{};S[k].n=e.target.value;save()}});

async function boot(){
  render();
  if(!window.DSA_AUTH)return;
  const {user,settings,callbackResult,callbackError}=await window.DSA_AUTH.init();
  authSettings=settings;
  if(callbackError){
    authMsg={type:"err",text:callbackError};
  }else if(callbackResult?.type==="invite"&&callbackResult.token){
    authMode="invite";
    inviteToken=callbackResult.token;
  }else if(callbackResult?.type==="recovery"){
    authMsg={type:"ok",text:"Recovery verified. You are signed in."};
  }
  const activeUser=callbackResult?.user||user;
  if(activeUser){
    await loadUserProgress(activeUser);
  }else{
    render();
  }
}
boot();
