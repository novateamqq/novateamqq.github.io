(() => {
"use strict";
const $ = id => document.getElementById(id);
const PASSWORD_HASH = "6fd0e51e79492b64934b1c8ddd50059a9910c51d1e3746138faffeb2a7def3fa";
const SESSION_KEY = "nova_contributions_demo_authenticated";
const CONTRIBUTIONS_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQndBVyhlQLO-jYujvyUBWb7C0FtNri0cls_g2ClFpl9LRzKV-rMCN_KWhN66efpNgVAuyhRFA4MeGb/pub?gid=0&single=true&output=csv";
const ROSTER_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQndBVyhlQLO-jYujvyUBWb7C0FtNri0cls_g2ClFpl9LRzKV-rMCN_KWhN66efpNgVAuyhRFA4MeGb/pub?gid=1208070091&single=true&output=csv";
const RANK_NAMES = {1:"Іскра",2:"Зірочка",3:"Комета",4:"Зірка",5:"Метеор",6:"Сузір’я",7:"Супутник",8:"Планета",9:"Сонце",10:"Космос"};
const RANK_STORIES = {
  1:"Перший крок у команду: сама присутність уже є початком спільної історії.",
  2:"Світити — означає допомагати: цей ранг нагадує про підтримку тих, хто поруч.",
  3:"Рух до великих цілей: важливіше не йти самому, а рухатися разом.",
  4:"Сила у єдності: чути одне одного й зберігати команду навіть у суперечках.",
  5:"Швидше, далі, вище: не втрачати темп і пам’ятати, що внесок кожного має значення.",
  6:"Разом ми — сила: помічати інших і підтримувати зв’язок між учасниками.",
  7:"Підтримка та розвиток: ділитися досвідом і допомагати новачкам зростати.",
  8:"Стабільність і розвиток: бути надійною опорою для спільноти.",
  9:"Лідерство і вдячність. Це особливий ранг, який визнає команда, а не визначає сума внесків.",
  10:"Без меж. Особливий ранг визнання команди, яке не можна придбати внесками."
};
let contributionRows=[],roster=new Map(),players=[],activePlayer=null;
const money=n=>Math.round(n||0).toLocaleString("uk-UA");
const rankNumber=s=>{const m=String(s||"").match(/^\s*(\d{1,2})/);return m?Number(m[1]):0;};
const dateKey=s=>{const m=String(s||"").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);return m?Number(m[3])*10000+Number(m[2])*100+Number(m[1]):0;};
const dateText=k=>k?String(k%100).padStart(2,"0")+"."+String(Math.floor(k/100)%100).padStart(2,"0")+"."+Math.floor(k/10000):"—";
function parseCSV(text){text=String(text||"").replace(/^\uFEFF/,"");const rows=[];let row=[],v="",q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'&&text[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"')q=true;else if(c===","){row.push(v);v="";}else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v="";}else v+=c;}if(v!==""||row.length){row.push(v);rows.push(row);}return rows;}
function parseContributionCSV(text){return parseCSV(text).slice(1).map(c=>({nick:(c[0]||"").trim(),rank:(c[1]||"").trim(),dateRaw:(c[2]||"").trim(),dateKey:dateKey(c[2]),amount:Number(String(c[3]||"0").replace(/\s/g,"").replace(",","."))||0,note:(c[5]||"").trim()})).filter(r=>r.nick);}
function parseRosterCSV(text){return parseCSV(text).slice(1).map(c=>({nick:(c[0]||"").trim(),rank:rankNumber(c[1])})).filter(p=>p.nick&&p.rank>=1&&p.rank<=10);}
function classify(p){
 const count=p.count,span=p.first&&p.last?Math.round((new Date(Math.floor(p.last/10000),Math.floor(p.last/100)%100-1,p.last%100)-new Date(Math.floor(p.first/10000),Math.floor(p.first/100)%100-1,p.first%100))/86400000):0;
 const activeDays=new Set(p.rows.map(r=>r.dateKey).filter(Boolean)).size,uniqueRanks=p.rankPath.length,badges=[];
 if(count>=20&&activeDays>=8)badges.push({icon:"💫",name:"Серце орбіти",why:"Багаторазова підтримка у різні дні — помітна сталість участі."});
 if(p.max>=1000000)badges.push({icon:"☄️",name:"Наднова",why:"В історії є окремий внесок від 1 000 000."});
 if(p.total>=1000000)badges.push({icon:"🪐",name:"Гравітація NOVA",why:"Сумарна підтримка перетнула позначку 1 000 000."});
 if(uniqueRanks>=5)badges.push({icon:"🌌",name:"Мандрівник галактики",why:"У записах зафіксовано п’ять або більше різних рангів."});
 else if(uniqueRanks>=3)badges.push({icon:"🚀",name:"Зоряний маршрут",why:"Історія внесків охоплює щонайменше три різні ранги."});
 if(span>=45)badges.push({icon:"⭐",name:"Незгасна зірка",why:"Історія внесків охоплює 45 або більше календарних днів."});
 if(count>=8&&activeDays>=5&&count<20)badges.push({icon:"🔆",name:"Пульсар підтримки",why:"Регулярні внески у кілька різних днів."});
 if(count>0&&count<8)badges.push({icon:"✨",name:"Перший імпульс",why:"Перші зафіксовані кроки підтримки NOVA."});
 if(!count)badges.push({icon:"🌠",name:"Світло NOVA",why:"Учасник присутній у складі команди. Історія внесків поки не зафіксована."});
 if(!badges.length)badges.push({icon:"🔹",name:"Частина сузір’я",why:"Власний шлях учасника NOVA — кожен внесок у спільну справу має значення."});
 let primary=badges[0];
 if(!count)primary=badges.find(b=>b.name==="Світло NOVA");
 else if(count>=20&&activeDays>=8)primary=badges.find(b=>b.name==="Серце орбіти");
 else if(uniqueRanks>=5)primary=badges.find(b=>b.name==="Мандрівник галактики");
 else if(p.max>=1000000)primary=badges.find(b=>b.name==="Наднова");
 else if(span>=45)primary=badges.find(b=>b.name==="Незгасна зірка");
 else if(p.total>=1000000)primary=badges.find(b=>b.name==="Гравітація NOVA");
 else if(count>=8&&activeDays>=5)primary=badges.find(b=>b.name==="Пульсар підтримки")||badges[0];
 else if(uniqueRanks>=3)primary=badges.find(b=>b.name==="Зоряний маршрут")||badges[0];
 return {badges,primary,span,activeDays};
}
function buildPlayers(){
 const map=new Map(),ensure=nick=>{if(!map.has(nick))map.set(nick,{nick:nick,rows:[],total:0,count:0,max:0,rankPath:[],first:0,last:0});return map.get(nick);};
 roster.forEach((rank,nick)=>{ensure(nick).currentRank=rank;});
 contributionRows.forEach(r=>{const p=ensure(r.nick);p.rows.push(r);p.total+=r.amount;p.count++;p.max=Math.max(p.max,r.amount);if(r.dateKey){p.first=p.first?Math.min(p.first,r.dateKey):r.dateKey;p.last=Math.max(p.last,r.dateKey);}});
 map.forEach(p=>{p.rows.sort((a,b)=>a.dateKey-b.dateKey);let prev=0;p.rows.forEach(r=>{const n=rankNumber(r.rank);if(n&&n!==prev){p.rankPath.push({rank:n,dateKey:r.dateKey});prev=n;}});if(!p.currentRank){const last=[...p.rows].reverse().find(r=>rankNumber(r.rank));p.currentRank=last?rankNumber(last.rank):0;}p.currentRankName=p.currentRank?p.currentRank+". "+RANK_NAMES[p.currentRank]:"Ранг не вказаний";p.rankStory=p.currentRank?RANK_STORIES[p.currentRank]:"Поточний ранг ще не визначений у доступних записах.";Object.assign(p,classify(p));});
 players=[...map.values()].sort((a,b)=>b.total-a.total||b.count-a.count||a.nick.localeCompare(b.nick,"uk"));
 $("playerCount").textContent=players.length.toLocaleString("uk-UA");$("recordCount").textContent=contributionRows.length.toLocaleString("uk-UA");$("totalAmount").textContent=money(contributionRows.reduce((s,r)=>s+r.amount,0));renderTop();renderGallery();
}
function makeCard(p,index,leader){
 const el=document.createElement("article");el.className=leader?"leader":"player-card";el.tabIndex=0;el.setAttribute("role","button");el.setAttribute("aria-label","Відкрити досьє "+p.nick);
 if(leader)el.innerHTML='<div class="place">#'+(index+1)+'</div><span class="nick"></span><div class="amount">'+money(p.total)+'</div><div class="rank"></div>';
 else el.innerHTML='<div class="card-top"><span class="nick"></span><span class="place-small">#'+(index+1)+'</span></div><div class="award"><span class="emoji">'+p.primary.icon+'</span><div><b>'+p.primary.name+'</b><small>Персональна відзнака</small></div></div><div class="mini"><span>'+p.currentRankName+'</span><span>'+p.count+' внесків</span></div><span class="tag">'+p.badges.length+' відзн.</span>';
 el.querySelector(".nick").textContent=p.nick;if(leader)el.querySelector(".rank").textContent=p.currentRankName;
 el.addEventListener("click",()=>openModal(p));el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openModal(p);}});return el;
}
function renderTop(){const root=$("topGrid");root.innerHTML="";players.slice(0,10).forEach((p,i)=>root.appendChild(makeCard(p,i,true)));}
function renderGallery(){const q=$("search").value.trim().toLowerCase(),filter=$("awardFilter").value;const filtered=players.filter(p=>(!q||p.nick.toLowerCase().includes(q)||p.primary.name.toLowerCase().includes(q))&&(!filter||p.badges.some(b=>b.name===filter)));const root=$("playersGrid");root.innerHTML="";if(!filtered.length)root.innerHTML='<div class="empty">За цим запитом нікого не знайдено.</div>';else filtered.forEach(p=>root.appendChild(makeCard(p,players.indexOf(p),false)));$("galleryCount").textContent="Показано "+filtered.length+" із "+players.length;}
function openModal(p){
 activePlayer=p;lastModalTrigger=document.activeElement;$("modal").hidden=false;document.body.classList.add("modal-open");$("modalNick").textContent=p.nick;$("modalRank").textContent=p.currentRankName;if(window.NOVA_CONSTELLATION)window.NOVA_CONSTELLATION.render("modalConstellation",p.nick);activateDossierTab("dossierOverview");$("closeModal").focus();
 $("mainAward").innerHTML='<div style="font-size:30px">'+p.primary.icon+'</div><strong>'+p.primary.name+'</strong><p>'+p.primary.why+'</p>';
 $("modalStats").innerHTML=[[money(p.total),"Сума внесків"],[p.count,"Записів"],[p.rankPath.length,"Рангів у записах"],[p.activeDays,"Активних днів"]].map(x=>'<div class="modal-stat"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>').join("");
 $("rankStory").textContent=p.rankStory;$("badgeList").innerHTML=p.badges.map(b=>'<span class="badge">'+b.icon+" "+b.name+'</span>').join("");
 $("rankTimeline").innerHTML=p.rankPath.length?p.rankPath.map(x=>'<span class="rank-chip">'+RANK_NAMES[x.rank]+' · '+dateText(x.dateKey)+'</span>').join(""):'<span class="rank-chip">Історія рангів у внесках поки відсутня</span>';
 const historyRoot=$("history");
 historyRoot.replaceChildren();
 if(p.rows.length){
  [...p.rows].reverse().slice(0,30).forEach(r=>{
   const row=document.createElement("div");row.className="history-row";
   const detail=document.createElement("span");detail.textContent=dateText(r.dateKey)+" · "+(r.rank||"Ранг не вказаний");
   const amount=document.createElement("span");amount.textContent=money(r.amount);
   row.append(detail,amount);historyRoot.appendChild(row);
  });
 }else{
  const row=document.createElement("div");row.className="history-row";
  row.textContent="Поки немає записів про внески. Учасник є в галереї за даними складу NOVA.";
  historyRoot.appendChild(row);
 }
 $("modal").setAttribute("aria-hidden","false");
}
let lastModalTrigger=null;function activateDossierTab(panelId){document.querySelectorAll(".dossier-tab").forEach(tab=>{const active=tab.getAttribute("aria-controls")===panelId;tab.setAttribute("aria-selected",String(active));});document.querySelectorAll(".dossier-panel").forEach(panel=>panel.classList.toggle("active",panel.id===panelId));}const dossierTabButtons=[...document.querySelectorAll(".dossier-tab")];dossierTabButtons.forEach((tab,index)=>{tab.addEventListener("click",()=>activateDossierTab(tab.getAttribute("aria-controls")));tab.addEventListener("keydown",event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;event.preventDefault();const nextIndex=event.key==="Home"?0:event.key==="End"?dossierTabButtons.length-1:(index+(event.key==="ArrowRight"?1:-1)+dossierTabButtons.length)%dossierTabButtons.length;dossierTabButtons[nextIndex].focus();activateDossierTab(dossierTabButtons[nextIndex].getAttribute("aria-controls"));});});function closeModal(){$("modal").hidden=true;$("modal").setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");activePlayer=null;if(lastModalTrigger&&typeof lastModalTrigger.focus==="function")lastModalTrigger.focus();}
$("closeModal").addEventListener("click",closeModal);$("modalBackdrop").addEventListener("click",closeModal);document.addEventListener("keydown",e=>{if($("modal").hidden)return;if(e.key==="Escape"){closeModal();return;}if(e.key==="Tab"){const items=[...$("modal").querySelectorAll("button:not([disabled]),[href],input,select,textarea,[tabindex]:not([tabindex=\"-1\"])")].filter(el=>el.offsetParent!==null);if(!items.length)return;const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
$("search").addEventListener("input",renderGallery);$("awardFilter").addEventListener("change",renderGallery);
function fillAwardFilter(){const names=[...new Set(players.flatMap(p=>p.badges.map(b=>b.name)))].sort((a,b)=>a.localeCompare(b,"uk"));$("awardFilter").innerHTML='<option value="">Усі відзнаки</option>'+names.map(n=>'<option value="'+n.replace(/"/g,"&quot;")+'">'+n+'</option>').join("");}
async function sha256(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function loadContributionSnapshot(){
 if(Array.isArray(window.NOVA_CONTRIBUTIONS))return Promise.resolve();
 return new Promise(resolve=>{
  const script=document.createElement("script");
  script.src="contributions-data.js";
  script.onload=resolve;
  script.onerror=resolve;
  document.head.appendChild(script);
 });
}
function showApp(){
 $("loginView").hidden=true;
 $("appView").hidden=false;
 loadContributionSnapshot().then(boot);
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();const btn=$("loginSubmit");btn.disabled=true;btn.textContent="Перевірка…";try{if(await sha256($("passwordInput").value)!==PASSWORD_HASH){$("loginError").textContent="Неправильний пароль.";return;}sessionStorage.setItem(SESSION_KEY,"1");showApp();}catch(err){$("loginError").textContent=err.message||"Помилка перевірки.";}finally{btn.disabled=false;btn.textContent="Увійти";}});
$("logoutButton").addEventListener("click",()=>{sessionStorage.removeItem(SESSION_KEY);$("appView").hidden=true;$("loginView").hidden=false;});
async function boot(){
 contributionRows=Array.isArray(window.NOVA_CONTRIBUTIONS)?window.NOVA_CONTRIBUTIONS.slice():[];buildPlayers();fillAwardFilter();
 if(location.protocol==="http:"||location.protocol==="https:"){
  const results=await Promise.allSettled([fetch(CONTRIBUTIONS_CSV,{cache:"no-store",credentials:"omit"}).then(r=>{if(!r.ok)throw Error("Внески: HTTP "+r.status);return r.text();}),fetch(ROSTER_CSV,{cache:"no-store",credentials:"omit"}).then(r=>{if(!r.ok)throw Error("Склад: HTTP "+r.status);return r.text();})]);
  if(results[0].status==="fulfilled"){const rows=parseContributionCSV(results[0].value);if(rows.length)contributionRows=rows;}
  let rosterLoaded=false;if(results[1].status==="fulfilled"){const rows=parseRosterCSV(results[1].value);if(rows.length){roster=new Map(rows.map(p=>[p.nick,p.rank]));rosterLoaded=true;}}
  buildPlayers();fillAwardFilter();$("dataStatus").textContent=(results[0].status==="fulfilled"?"Онлайн-дані внесків":"Знімок внесків")+(rosterLoaded?" · склад оновлено":" · склад із доступних записів");
 }else $("dataStatus").textContent="Локальний знімок — онлайн-оновлення доступне на GitHub Pages";
}
if(sessionStorage.getItem(SESSION_KEY)==="1")showApp();
})();