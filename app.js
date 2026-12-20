const LV={E:"Easy",M:"Medium",H:"Hard"};
const RP=RM.probs.map(p=>({i:p.i,name:p.n,url:p.u,lvl:LV[p.l],star:p.s,wk:p.w,focus:""}));
RM.topics.forEach(T=>T.pats.forEach(P=>P.pr.forEach(i=>{RP[i].focus=T.name+" · "+P.name;RP[i].topic=T.n})));
const SL=u=>((u||"").match(/leetcode\.com\/problems\/([^/]+)/)||[])[1];
const WKM={};WEEKS.forEach(W=>W.probs.forEach(p=>{const s=SL(p.url);if(s)WKM[s]=[W.w+"-"+p.n,W.w]}));
RP.forEach(p=>{const m=WKM[SL(p.url)];if(m){p.lk=m[0];p.inw=m[1]}});
const kr=i=>RP[i].lk||"r-"+i;
const DONE=["Independent","With help"];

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
let view="dash",wk=1,tp=1,F={q:"",s:"all",l:"all",w:"all"},open=new Set();
const fmt=d=>new Date(d+"T00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function wstats(W){let i=0,h=0,r=0;W.probs.forEach(p=>{const c=code(get(W.w,p.n).s);if(c==="I")i++;if(c==="H")h++;if(c==="R")r++});return{i,h,r,done:i+h,tot:W.probs.length}}
function allR(){return RP.map(p=>({...p,w:"r",st:S[kr(p.i)]||{}}))}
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
h+=nb("dash","Dashboard","Overall progress")+nb("learn","Learning","Roadmap notes &amp; patterns")+nb("all","All problems","Filter &amp; final sweep");
h+='<div class="sec">Weekly plan</div>';
WEEKS.forEach(W=>{const s=wstats(W),name=W.title.replace(/^Week \d+ /,"").replace(/ in Java.*/,"");
h+=`<button class="nav ${view==="week"&&wk===W.w?"on":""}" data-v="week" data-w="${W.w}"><div class="t"><b>W${W.w} · ${esc(name)}</b><small>${s.done}/${s.tot} solved</small></div><span class="pc">${Math.round(s.done/s.tot*100)}%</span></button>`});
h+='<div class="sec">Roadmap topics</div>'+nb("rem","Remaining questions","Not in your weekly plan");
RM.topics.forEach(T=>{const ids=T.pats.flatMap(p=>p.pr),d=ids.filter(i=>DONE.includes((S[kr(i)]||{}).s)).length;
h+=`<button class="nav ${view==="topic"&&tp===T.n?"on":""}" data-v="topic" data-tp="${T.n}"><div class="t"><b>${String(T.n).padStart(2,"0")} · ${esc(T.name)}</b><small>${d}/${ids.length} solved</small></div><span class="pc">${Math.round(d/ids.length*100)}%</span></button>`});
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
h+=`</div></div>`+rmDash();return h}

function rowH(w,p){const K=w==="r"?kr(p.i):id(w,p.n),st=w==="r"?(S[K]||{}):get(w,p.n),c=code(st.s),o=open.has(K),due=retryDue(st),isDue=due&&due<=new Date();
const sel=["Pending","Independent","With help","Retry"].map(x=>`<option ${st.s===x||(!st.s&&x==="Pending")?"selected":""}>${x}</option>`).join("");
return`<div class="row s${c} ${o?"open":""}" data-k="${K}"><div class="top"><span class="num">${w==="r"?p.i+1:p.n}</span><div>${p.url?`<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>`:esc(p.name)}<small>${w==="r"?"":"W"+w+" · "}${esc(p.focus)}${p.star?' · <span class="star">★ 147 sheet</span>':""}${p.inw&&w==="r"?" · also in Week "+p.inw:""}${isDue?' <span class="badge">Retry due</span>':due?` · retry after ${due.toLocaleDateString("en-GB",{day:"numeric",month:"short"})}`:""}</small></div><span class="lv ${p.lvl}">${p.lvl}</span><select class="st ${c}" data-f="s">${sel}</select><button class="x" data-t="1" title="Details">${o?"▴":"▾"}</button></div>
<div class="det"><div><label>Actual time (min) · target ${p.lvl==="Easy"?15:p.lvl==="Hard"?45:30}</label><input type="number" min="0" data-f="m" value="${esc(st.m)}"></div><div><label>Last attempt</label><input type="date" data-f="la" value="${esc(st.la)}"></div><div><label>Time complexity</label><input data-f="t" placeholder="O(n)" value="${esc(st.t)}"></div><div><label>Space complexity</label><input data-f="sp" placeholder="O(1)" value="${esc(st.sp)}"></div><div class="full"><label>Notes</label><textarea rows="2" data-f="n" placeholder="Pattern, mistakes, brute force idea…">${esc(st.n)}</textarea></div></div></div>`}

function weekV(){const W=WEEKS.find(x=>x.w===wk),s=wstats(W);
let h=`${migrateBannerHtml()}<h1>${esc(W.title.split(" in Java")[0])}</h1><p class="sub">${esc(W.title.split("in Java, ")[1])}</p>
<div class="grid g4" style="margin-bottom:6px"><div class="card stat"><div class="v">${s.done}/${s.tot}</div><div class="l">Solved</div></div><div class="card stat"><div class="v" style="color:var(--ok)">${s.i}/${W.goal}</div><div class="l">Independent (weekly goal)</div></div><div class="card stat"><div class="v" style="color:var(--retry)">${s.r}</div><div class="l">To retry</div></div><div class="card stat"><div class="v">${Math.max(0,W.goal-s.i)}</div><div class="l">Still needed for goal</div></div></div>`;
const days=[...new Set(W.probs.map(p=>p.date))];
days.forEach(d=>{const ps=W.probs.filter(p=>p.date===d),dn=ps.filter(p=>["Independent","With help"].includes(get(W.w,p.n).s)).length;
h+=`<div class="day"><h2>${fmt(d)}</h2><span>${esc(ps[0].focus)}</span><span class="dc">${dn}/${ps.length}</span></div>`+ps.map(p=>rowH(W.w,p)).join("")});
h+=`<div class="card rules" style="margin-top:24px"><h3>Practice rules</h3><ul style="padding-left:18px;margin:0">${W.rules.map(r=>`<li>${esc(r)}</li>`).join("")}</ul></div>`;return h}

function allV(){const tk=F.t||"all",lim=F.lim||150;
const A=[...all(),...allR()].filter(p=>{const r=p.w==="r";
if(tk==="weekly"&&r)return false;if(tk==="rm"&&!r)return false;if(tk==="s147"&&!(r&&p.star))return false;if(/^w\d$/.test(tk)&&!(r&&p.star&&p.wk==+tk[1]))return false;
return(F.w==="all"||p.w==+F.w)&&(F.l==="all"||p.lvl===F.l)&&(F.s==="all"||(F.s==="Pending"?!p.st.s||p.st.s==="Pending":F.s==="Unsolved"?(!p.st.s||["Pending","Retry"].includes(p.st.s)):p.st.s===F.s))&&(!F.q||p.name.toLowerCase().includes(F.q.toLowerCase()))});
const so=(a,k)=>a.map(([v,l])=>`<option value="${v}" ${F[k]==v?"selected":""}>${l}</option>`).join("");
const tr=[["all","All tracks"],["weekly","Weekly plan (390)"],["rm","Roadmap (868)"],["s147","Roadmap 147 sheet"],...[1,2,3,4,5,6,7].map(n=>["w"+n,"147 sheet · Week "+n])];
let h=`${migrateBannerHtml()}<h1>All problems</h1><p class="sub">Use “Unsolved” for your final sweep across every week and topic.</p><div class="tools"><input id="q" placeholder="Search problem…" value="${esc(F.q)}" style="flex:1;min-width:180px">
<select data-F="t">${so(tr,"t")}</select><select data-F="s">${so([["all","Any status"],["Unsolved","Unsolved"],["Pending","Pending"],["Independent","Independent"],["With help","With help"],["Retry","Retry"]],"s")}</select>
<select data-F="l">${so([["all","All levels"],["Easy","Easy"],["Medium","Medium"],["Hard","Hard"]],"l")}</select><select data-F="w"><option value="all">All weeks</option>${WEEKS.map(W=>`<option value="${W.w}" ${F.w==W.w?"selected":""}>Week ${W.w}</option>`).join("")}</select></div><p class="sub" style="margin:-6px 0 12px">${A.length} problems</p>`;
h+=A.length?A.slice(0,lim).map(p=>rowH(p.w,p)).join(""):'<div class="empty">Nothing here. Great work, or loosen the filters.</div>';
if(A.length>lim)h+=`<p style="text-align:center"><button class="b" id="more">Show more (${A.length-lim} left)</button></p>`;return h}

const prog=ids=>ids.filter(i=>DONE.includes((S[kr(i)]||{}).s)).length;

function learnV(){const tot=RM.topics.reduce((a,T)=>a+T.pats.reduce((b,P)=>b+P.lessons.length,0),0);
let h=`${migrateBannerHtml()}<h1>Learning</h1><p class="sub">${RM.topics.length} topics · ${RM.topics.reduce((a,T)=>a+T.pats.length,0)} patterns · ${tot} lessons · ${RP.length} problems. Notes are condensed summaries of the roadmap at <a href="https://oneby7.com/dsa" target="_blank" rel="noopener" style="color:var(--ac)">oneby7.com/dsa</a>; open a lesson link for the full version.</p>
<div class="grid g2"><div class="card"><h3>Pattern cheat sheet: cue → technique</h3><table class="tbl">${RM.cheat.map(c=>`<tr><td>${esc(c[0])}</td><td>${esc(c[1])}</td></tr>`).join("")}</table></div>
<div class="grid" style="align-content:start"><div class="card"><h3>A daily routine that works (one hour)</h3><ul style="margin:0;padding-left:18px">${RM.routine.hour.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><h3 style="margin-top:14px">Every Sunday</h3><ul style="margin:0;padding-left:18px">${RM.routine.sunday.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>
<div class="card"><h3>Interview checklist</h3><ul style="margin:0;padding-left:18px">${RM.routine.check.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div></div>
<h2 class="sec2">The 147 sheet: 7-week plan</h2><div class="grid g4">`;
for(let n=1;n<=7;n++){const ps=RP.filter(p=>p.star&&p.wk===n),d=ps.filter(p=>DONE.includes((S[kr(p.i)]||{}).s)).length;
h+=`<div class="card tcard" data-v="all" data-ft="w${n}"><b>Week ${n}</b><small>Topics ${RM.weeks[n]}</small><div class="bar"><span style="width:${d/ps.length*100}%;background:var(--ok)"></span></div><small style="margin:8px 0 0">${d}/${ps.length} solved</small></div>`}
h+=`</div><h2 class="sec2">Topics, in dependency order</h2><div class="grid g4">`;
RM.topics.forEach(T=>{const ids=T.pats.flatMap(p=>p.pr),d=prog(ids);
h+=`<div class="card tcard" data-v="topic" data-tp="${T.n}"><b>${String(T.n).padStart(2,"0")} · ${esc(T.name)}</b><small>${T.pats.length} patterns · ${T.pats.reduce((a,P)=>a+P.lessons.length,0)} lessons · ${ids.length} problems</small><div class="bar"><span style="width:${d/ids.length*100}%;background:var(--ok)"></span></div><small style="margin:8px 0 0">${d}/${ids.length} solved</small></div>`});
return h+"</div>"}

function topicV(){const T=RM.topics.find(x=>x.n===tp),ids=T.pats.flatMap(p=>p.pr),d=prog(ids),pv=RM.topics.find(x=>x.n===tp-1),nx=RM.topics.find(x=>x.n===tp+1);
let h=`${migrateBannerHtml()}<h1>${String(T.n).padStart(2,"0")} · ${esc(T.name)}</h1><p class="sub"><span class="chip">${esc(T.tag.toLowerCase())}</span><span class="chip">${T.c[3]} easy · ${T.c[4]} medium · ${T.c[5]} hard</span>${esc(T.sum)}</p>
<div class="grid g4" style="margin-bottom:14px"><div class="card stat"><div class="v">${d}/${ids.length}</div><div class="l">Solved</div></div><div class="card stat"><div class="v">${ids.filter(i=>(S[kr(i)]||{}).s==="Independent").length}</div><div class="l">Independent</div></div><div class="card stat"><div class="v">${T.pats.length}</div><div class="l">Patterns</div></div><div class="card stat"><div class="v">${ids.filter(i=>RP[i].star).length}</div><div class="l">In the 147 sheet</div></div></div>
<div class="grid g2"><div class="card"><h3>Core idea</h3>${esc(T.core)}</div><div class="card"><h3>Common mistakes</h3>${esc(T.mist)}</div></div>
<div class="card" style="margin-top:14px"><h3>Java template · ${esc(T.file||"")}</h3><pre class="code">${esc(T.code)}</pre></div>`;
T.pats.forEach(P=>{h+=`<div class="pat"><h2>${esc(P.name)} <span class="chip">${prog(P.pr)}/${P.pr.length}</span></h2><p class="cue"><b>Use when</b> ${esc(P.cue)}</p>`;
P.lessons.forEach(L=>{h+=`<details class="les"><summary>${esc(L.t)}${L.u?`<a href="${esc(L.u)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Full lesson ↗</a>`:""}</summary><ul>${L.b.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>`});
h+=P.pr.map(i=>rowH("r",RP[i])).join("")+"</div>"});
return h+`<div class="pn">${pv?`<button class="b" data-v="topic" data-tp="${pv.n}">← ${esc(pv.name)}</button>`:"<span></span>"}${nx?`<button class="b" data-v="topic" data-tp="${nx.n}">${esc(nx.name)} →</button>`:""}</div>`}

function rmDash(){const A=allR(),D=A.filter(p=>DONE.includes(p.st.s)).length,I=A.filter(p=>p.st.s==="Independent").length,S1=A.filter(p=>p.star),D1=S1.filter(p=>DONE.includes(p.st.s)).length;
let h=`<h2 class="sec2" style="margin-top:34px">Roadmap track · ${A.length} problems</h2><p class="sub" style="margin-top:-4px">${D} solved · ${I} independent · 147 sheet ${D1}/147</p><div class="grid g2"><div class="card"><h3>By topic</h3>`;
RM.topics.forEach(T=>{const ids=T.pats.flatMap(p=>p.pr),d=prog(ids);h+=`<div class="wk" style="grid-template-columns:150px 1fr 60px" data-v="topic" data-tp="${T.n}"><span class="n" style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(T.name)}</span><div class="bar"><span style="width:${d/ids.length*100}%;background:var(--ok)"></span></div><span class="r">${d}/${ids.length}</span></div>`});
h+=`</div><div class="card"><h3>147 sheet by week</h3>`;
for(let n=1;n<=7;n++){const ps=S1.filter(p=>p.wk===n),d=ps.filter(p=>DONE.includes(p.st.s)).length;h+=`<div class="wk" style="grid-template-columns:70px 1fr 60px" data-v="all" data-ft="w${n}"><span class="n">Week ${n}</span><div class="bar"><span style="width:${d/ps.length*100}%;background:var(--ok)"></span></div><span class="r">${d}/${ps.length}</span></div>`}
return h+`</div></div>`}

function remV(){const mode=F.rm||"topic",sel=F.rt||"all",lim=F.rlim||60,ord={Easy:0,Medium:1,Hard:2};
const st=p=>S[kr(p.i)]||{},pool=RP.filter(p=>!p.lk),open2=pool.filter(p=>!DONE.includes(st(p).s)),base=(F.ro==="all"?pool:open2).filter(p=>sel==="all"||p.topic===+sel);
const wx=WEEKS.reduce((a,W)=>a+W.probs.length,0),cov=RP.filter(p=>p.lk).length,s147=pool.filter(p=>p.star);
const so=(a,k,d)=>a.map(([v,l])=>`<option value="${v}" ${(F[k]||d)==v?"selected":""}>${l}</option>`).join("");
let h=`${migrateBannerHtml()}<h1>Remaining questions</h1><p class="sub">Roadmap problems that are not in your weekly plan. I matched your ${wx} weekly problems to the roadmap by LeetCode link: ${cov} are on the roadmap, ${wx-cov} are extras outside it. Solved ones drop out of “Unsolved only”.</p>
<div class="grid g4" style="margin-bottom:14px"><div class="card stat"><div class="v">${cov}</div><div class="l">Weekly problems that are also on the roadmap</div></div><div class="card stat"><div class="v">${pool.length}</div><div class="l">Roadmap problems left after the weekly plan</div></div><div class="card stat"><div class="v" style="color:var(--retry)">${open2.length}</div><div class="l">Still unsolved</div></div><div class="card stat"><div class="v">${s147.length}</div><div class="l">147-sheet problems left</div></div></div>
<div class="card" style="margin-bottom:14px"><h3>Weekly plan versus roadmap, by topic (click a row to open it)</h3><table class="tbl"><tr style="color:var(--mu);font-size:12px"><td>Topic</td><td>Roadmap</td><td>Covered</td><td>Remaining</td><td>Unsolved</td></tr>`;
RM.topics.forEach(T=>{const ids=T.pats.flatMap(p=>p.pr),c=ids.filter(i=>RP[i].lk).length,r=ids.length-c,u=ids.filter(i=>!RP[i].lk&&!DONE.includes((S[kr(i)]||{}).s)).length;
h+=`<tr data-v="rem" data-rt="${T.n}" style="cursor:pointer"><td>${String(T.n).padStart(2,"0")} · ${esc(T.name)}</td><td style="color:var(--tx)">${ids.length}</td><td style="color:var(--ok)">${c}</td><td style="color:var(--tx)">${r}</td><td>${u}</td></tr>`});
h+=`</table></div><div class="tools"><select data-F="rm">${so([["topic","By topic"],["mixed","Mixed sets of 10"]],"rm","topic")}</select><select data-F="rt"><option value="all">All topics</option>${RM.topics.map(T=>`<option value="${T.n}" ${sel==T.n?"selected":""}>${String(T.n).padStart(2,"0")} · ${esc(T.name)}</option>`).join("")}</select><select data-F="ro">${so([["uns","Unsolved only"],["all","All remaining"]],"ro","uns")}</select></div><p class="sub" style="margin:-6px 0 12px">${base.length} problems</p>`;
let shown=0;
if(mode==="topic"){RM.topics.forEach(T=>{const ps=base.filter(p=>p.topic===T.n);if(!ps.length||shown>=lim)return;
h+=`<div class="day"><h2>${String(T.n).padStart(2,"0")} · ${esc(T.name)}</h2><span>${ps.length} left</span></div>`;
ps.forEach(p=>{if(shown<lim){h+=rowH("r",p);shown++}})})}
else{const q=RM.topics.map(T=>base.filter(p=>p.topic===T.n).sort((a,b)=>b.star-a.star||ord[a.lvl]-ord[b.lvl]||a.i-b.i)).filter(a=>a.length),mix=[];
while(q.some(a=>a.length))q.forEach(a=>{if(a.length)mix.push(a.shift())});
for(let k=0;k*10<mix.length&&shown<lim;k++){const set=mix.slice(k*10,k*10+10),n=l=>set.filter(p=>p.lvl===l).length;
h+=`<div class="day"><h2>Mixed set ${k+1}</h2><span>${n("Easy")} easy · ${n("Medium")} medium · ${n("Hard")} hard</span></div>`+set.map(p=>rowH("r",p)).join("");shown+=set.length}}
if(shown<base.length)h+=`<p style="text-align:center"><button class="b" id="more2">Show more (${base.length-shown} left)</button></p>`;
if(!base.length)h+='<div class="empty">Nothing left here. Great work!</div>';return h}

function render(keepScroll){
  const y=scrollY;
  side.innerHTML=sideHtml();
  if(!currentUser&&!guestMode){
    main.innerHTML=authView();
  }else{
    main.innerHTML=view==="dash"?dash():view==="week"?weekV():view==="learn"?learnV():view==="topic"?topicV():view==="rem"?remV():allV();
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

  const v=e.target.closest("[data-v]");if(v){view=v.dataset.v;if(v.dataset.w)wk=+v.dataset.w;if(v.dataset.tp)tp=+v.dataset.tp;if(v.dataset.rt){F.rt=v.dataset.rt;F.rlim=60}if(v.dataset.ft){F.t=v.dataset.ft;F.s="all";F.l="all";F.w="all";F.q="";F.lim=150}render();scrollTo(0,0);return}
  if(e.target.id==="more"){F.lim=(F.lim||150)+150;render(true);return}
  if(e.target.id==="more2"){F.rlim=(F.rlim||60)+60;render(true);return}
  const t=e.target.closest("[data-t]");if(t){const k=t.closest(".row").dataset.k;open.has(k)?open.delete(k):open.add(k);render(true);return}
  if(e.target.closest("#th")){const r=document.documentElement,dk=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;r.dataset.theme=dk?"light":"dark";return}
  if(e.target.closest("#exp")){const a=document.createElement("a");a.href="data:application/json,"+encodeURIComponent(JSON.stringify(S));a.download="dsa-tracker-backup.json";a.click();return}
  if(e.target.closest("#imp")){const i=document.createElement("input");i.type="file";i.accept=".json";i.onchange=()=>i.files[0].text().then(x=>{try{S=JSON.parse(x);save();render()}catch(err){alert("Invalid backup JSON file.")}});i.click();return}
  if(e.target.closest("#rst")){const b=e.target.closest("#rst");if(b.dataset.c){S={};save();render()}else{b.querySelector("b").textContent="Click again to confirm";b.dataset.c=1;setTimeout(()=>{b.dataset.c="";b.querySelector&&(b.querySelector("b").textContent="Reset all")},3000)}}
});

document.addEventListener("submit",async e=>{
  if(e.target.id!=="auth-form"||!window.DSA_AUTH)return;
  e.preventDefault();
  const email=document.getElementById("auth-email")?.value?.trim();
  const pass=document.getElementById("auth-pass")?.value;
  const name=document.getElementById("auth-name")?.value?.trim();
  authBusy=true;authMsg=null;render();
  try{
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
if(F2){F[F2]=el.value;F.lim=150;F.rlim=60;render();return}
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
