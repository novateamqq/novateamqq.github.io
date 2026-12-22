(() => {
"use strict";
const $ = id => document.getElementById(id);
const PASSWORD_HASH = "6fd0e51e79492b64934b1c8ddd50059a9910c51d1e3746138faffeb2a7def3fa";
const SESSION_KEY = "nova_contributions_demo_authenticated";
const EMBED_NICK = new URLSearchParams(location.search).get("dossier");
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
function parseCSV(text){return window.NOVA_CSV.parseCSV(text);}
function parseContributionCSV(text){return window.NOVA_CSV.parseContributionCSV(text);}
function parseRosterCSV(text){return window.NOVA_CSV.parseRosterCSV(text);}
function classify(p){
 const count=p.count,span=p.first&&p.last?Math.round((new Date(Math.floor(p.last/10000),Math.floor(p.last/100)%100-1,p.last%100)-new Date(Math.floor(p.first/10000),Math.floor(p.first/100)%100-1,p.first%100))/86400000):0;
 const activeDays=new Set(p.rows.map(r=>r.dateKey).filter(Boolean)).size,uniqueRanks=new Set(p.rankPath.map(x=>x.rank)).size,badges=[];
 if(count>=20&&activeDays>=8)badges.push({icon:"💫",name:"Серце орбіти",why:"Багаторазова підтримка у різні дні — помітна сталість участі."});
 if(p.max>=1000000)badges.push({icon:"☄️",name:"Наднова",why:"В історії є окремий внесок від 1 000 000."});
 if(p.total>=1000000)badges.push({icon:"🪐",name:"Гравітація NOVA",why:"Сумарна підтримка перетнула позначку 1 000 000."});
 if(uniqueRanks>=5)badges.push({icon:"🌌",name:"Мандрівник галактики",why:"У записах зафіксовано п’ять або більше різних рангів."});
 else if(uniqueRanks>=3)badges.push({icon:"🚀",name:"Зоряний маршрут",why:"Історія внесків охоплює щонайменше три різні ранги."});
 if(span>=45)badges.push({icon:"⭐",name:"Незгасна зірка",why:"Історія внесків охоплює 45 або більше календарних днів."});
 if(count>=8&&activeDays>=5&&count<20)badges.push({icon:"🔆",name:"Пульсар підтримки",why:"Регулярні внески у кілька різних днів."});
 if(count>0&&count<8)badges.push({icon:"✨",name:"Перший імпульс",why:"Перші зафіксовані кроки підтримки NOVA."});
 if(!count)badges.push({icon:"🌠",name:"Світло NOVA",why:"Учасник присутній у складі команди. Історія внесків поки не зафіксована."});
 if(!badges.length)badges.push({icon:"🔹",name:"Власний шлях",why:"Особиста історія участі в NOVA. Відзнака не визначає цінність людини й не залежить від рангу."});
 let primary=badges[0];
 if(!count)primary=badges.find(b=>b.name==="Світло NOVA");
 else if(count>=20&&activeDays>=8)primary=badges.find(b=>b.name==="Серце орбіти");
 else if(uniqueRanks>=5)primary=badges.find(b=>b.name==="Мандрівник галактики");
 else if(p.max>=1000000)primary=badges.find(b=>b.name==="Наднова");
 else if(span>=45)primary=badges.find(b=>b.name==="Незгасна зірка");
 else if(p.total>=1000000)primary=badges.find(b=>b.name==="Гравітація NOVA");
 else if(count>=8&&activeDays>=5)primary=badges.find(b=>b.name==="Пульсар підтримки")||badges[0];
 else if(uniqueRanks>=3)primary=badges.find(b=>b.name==="Зоряний маршрут")||badges[0];
 return {badges,primary,span,activeDays,uniqueRanks};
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

function achievementDetails(p,b){
 const rows=p.rows.filter(r=>r.dateKey),dates=[...new Set(rows.map(r=>r.dateKey))].sort((a,b)=>a-b),evidence=[];
 let rule="";
 switch(b.name){
 case "Серце орбіти":rule="Щонайменше 20 записів про внески у 8 або більше різних календарних днів.";evidence.push("Записів у таблиці: "+p.count+" / 20 необхідних.","Різних днів із записами: "+p.activeDays+" / 8 необхідних.");break;
 case "Наднова":{rule="Хоча б один окремий запис про внесок на суму від 1 000 000.";const top=p.rows.filter(r=>r.amount>=1000000);evidence.push("Найбільший окремий запис: "+money(p.max)+".",...top.slice(0,4).map(r=>dateText(r.dateKey)+" · "+money(r.amount)));break;}
 case "Гравітація NOVA":rule="Сума всіх записів учасника досягла 1 000 000 або більше.";evidence.push("Підсумок усіх записів: "+money(p.total)+".","Кількість врахованих записів: "+p.count+".");break;
 case "Мандрівник галактики":rule="У послідовності записів зафіксовано щонайменше п’ять різних рангів.";evidence.push("Різних рангів у записах: "+p.uniqueRanks+".","Зафіксовані ранги: "+[...new Set(p.rankPath.map(x=>RANK_NAMES[x.rank]))].join(", ")+".");break;
 case "Зоряний маршрут":rule="У послідовності записів зафіксовано щонайменше три різні ранги.";evidence.push("Різних рангів у записах: "+p.uniqueRanks+".","Зафіксовані ранги: "+[...new Set(p.rankPath.map(x=>RANK_NAMES[x.rank]))].join(", ")+".");break;
 case "Незгасна зірка":rule="Між першою та останньою датою зафіксованих внесків минуло не менше 45 календарних днів.";evidence.push("Проміжок між першим і останнім записом: "+p.span+" днів.","Перший запис: "+dateText(p.first)+".","Останній запис: "+dateText(p.last)+".");break;
 case "Пульсар підтримки":rule="Від 8 до 19 записів про внески, розподілених щонайменше на 5 різних днів.";evidence.push("Записів: "+p.count+".","Різних днів: "+p.activeDays+".");break;
 case "Перший імпульс":rule="Від 1 до 7 записів про внески — перші зафіксовані кроки підтримки.";evidence.push("Знайдено записів: "+p.count+".",dates.length?"Дати: "+dates.map(dateText).join(", ")+".":"Дати в записах відсутні.");break;
 case "Світло NOVA":rule="Учасник присутній у списку складу, але в доступній історії внесків його записів поки немає.";evidence.push("Учасника знайдено в даних складу NOVA.","Записів про внески: 0.");break;
 default:rule="Спеціальна відзнака за участь у NOVA; вона не є оцінкою людської цінності.";evidence.push("У поточних записах не виявлено умов для інших автоматичних відзнак.");
 }
 return {rule,meaning:b.why||"Це відзнака за особистий внесок у спільну історію NOVA.",evidence};
}
function renderAchievementButtons(p){
 const root=$("badgeList");root.replaceChildren();
 p.badges.forEach((b,index)=>{const button=document.createElement("button");button.type="button";button.className="badge badge-button";button.dataset.badgeIndex=String(index);button.textContent=b.icon+" "+b.name;button.setAttribute("aria-expanded","false");root.appendChild(button);});
}
$("badgeList").addEventListener("click",event=>{
 const button=event.target.closest("button[data-badge-index]");if(!button||!activePlayer)return;
 const b=activePlayer.badges[Number(button.dataset.badgeIndex)];if(!b)return;
 const root=$("badgeDetails");
 if(root.dataset.active===button.dataset.badgeIndex&&!root.hidden){root.hidden=true;root.replaceChildren();root.dataset.active="";button.setAttribute("aria-expanded","false");return;}
 $("badgeList").querySelectorAll("button").forEach(x=>x.setAttribute("aria-expanded",String(x===button)));
 const details=achievementDetails(activePlayer,b);root.replaceChildren();root.dataset.active=button.dataset.badgeIndex;root.hidden=false;
 const title=document.createElement("strong");title.className="badge-detail-title";title.textContent=b.icon+" "+b.name;
 const meaning=document.createElement("p");meaning.textContent=details.meaning;
 const ruleLabel=document.createElement("h4");ruleLabel.textContent="За яким правилом отримано";
 const rule=document.createElement("p");rule.textContent=details.rule;
 const proofLabel=document.createElement("h4");proofLabel.textContent="Що підтверджує відзнаку";
 const list=document.createElement("ul");details.evidence.forEach(item=>{const li=document.createElement("li");li.textContent=item;list.appendChild(li);});
 root.append(title,meaning,ruleLabel,rule,proofLabel,list);
});
function renderArtifactLore(artifact){
 $("loreTitle").textContent=artifact.name;
 $("loreOrigin").textContent=artifact.type+" · "+artifact.origin;
 $("loreStory").textContent=artifact.story||artifact.origin||"";
 const legend=String(artifact.legend||"").trim(),toggle=$("loreLegendToggle"),panel=$("loreLegend");
 panel.textContent=legend;panel.hidden=!legend;toggle.hidden=!legend;toggle.setAttribute("aria-expanded","false");toggle.textContent="Читати повну легенду";
}
$("loreLegendToggle").addEventListener("click",()=>{
 const toggle=$("loreLegendToggle"),panel=$("loreLegend"),expanded=toggle.getAttribute("aria-expanded")==="true";
 toggle.setAttribute("aria-expanded",String(!expanded));panel.hidden=expanded;toggle.textContent=expanded?"Читати повну легенду":"Згорнути легенду";
});


let publicDossierRequestSerial = 0;

function publicDossierDate(value) {
 if(!value)return "Дата не вказана";
 const date=new Date(value);
 return Number.isNaN(date.getTime())?String(value):date.toLocaleDateString("uk-UA");
}
function publicDossierNumber(value) {
 return Number(value||0).toLocaleString("uk-UA",{maximumFractionDigits:2});
}
function publicDossierValue(item) {
 if(item.amount!==null&&item.currencyCode)return publicDossierNumber(item.amount)+" "+item.currencyCode;
 if(item.quantity!==null&&item.unitLabel)return publicDossierNumber(item.quantity)+" "+item.unitLabel;
 return "Без кількісного показника";
}
function addPublicDossierStat(root,value,label) {
 const card=document.createElement("div");card.className="modal-stat";
 const strong=document.createElement("b");strong.textContent=String(value);
 const span=document.createElement("span");span.textContent=label;
 card.append(strong,span);root.appendChild(card);
}
function renderPublicDossier(dossier,p) {
 const member=dossier.member;
 $("modalNick").textContent=member.nickname;
 const currentRank=rankNumber(member.rankCode||"");
 const rankLabel=member.rankName||(currentRank?RANK_NAMES[currentRank]:"Ранг не вказаний");
 $("modalRank").textContent=currentRank?currentRank+". "+rankLabel:rankLabel;
 $("rankStory").textContent=RANK_STORIES[currentRank]||"Публічний опис поточного рангу ще не додано.";

 const awardRoot=$("mainAward");awardRoot.replaceChildren();
 if(dossier.awards.length){
  const icon=document.createElement("div");icon.style.fontSize="30px";icon.textContent="✦";
  const title=document.createElement("strong");title.textContent=dossier.awards[0].name;
  const description=document.createElement("p");description.textContent=dossier.awards[0].description||"Персональна відзнака NOVA.";
  awardRoot.append(icon,title,description);
 }else{
  const icon=document.createElement("div");icon.style.fontSize="30px";icon.textContent="✧";
  const title=document.createElement("strong");title.textContent="Відзнаки ще не зафіксовані";
  const description=document.createElement("p");description.textContent="У новій публічній історії поки немає підтверджених персональних відзнак.";
  awardRoot.append(icon,title,description);
 }

 const summary=dossier.contributionSummary||{};
 const currencies=Object.entries(summary.financialByCurrency||{});
 const moneySummary=currencies.length?currencies.map(([currency,amount])=>publicDossierNumber(amount)+" "+currency).join(" · "):"—";
 const uniqueRanks=new Set(dossier.rankHistory.map(x=>x.rankCode||x.rankName).filter(Boolean)).size;
 const activeDays=new Set(dossier.contributions.map(x=>x.occurredAt?String(x.occurredAt).slice(0,10):"").filter(Boolean)).size;
 const stats=$("modalStats");stats.replaceChildren();
 addPublicDossierStat(stats,moneySummary,"Грошові внески · окремо за валютою");
 addPublicDossierStat(stats,dossier.contributions.length,"Підтверджених записів");
 addPublicDossierStat(stats,uniqueRanks,"Різних рангів в історії");
 addPublicDossierStat(stats,activeDays,"Днів з активністю");

 const timeline=$("rankTimeline");timeline.replaceChildren();
 const rankHistory=[...dossier.rankHistory].sort((a,b)=>String(a.assignedAt||"").localeCompare(String(b.assignedAt||"")));
 if(rankHistory.length){
  rankHistory.forEach(item=>{
   const chip=document.createElement("span");chip.className="rank-chip";
   chip.textContent=(item.rankName||item.rankCode||"Ранг")+(item.assignedAt?" · "+publicDossierDate(item.assignedAt):"");
   timeline.appendChild(chip);
  });
 }else{
  const empty=document.createElement("span");empty.className="rank-chip";empty.textContent="Підтвердженої історії рангів поки немає.";
  timeline.appendChild(empty);
 }

 const badgeList=$("badgeList");badgeList.replaceChildren();
 const badgeDetails=$("badgeDetails");badgeDetails.hidden=true;badgeDetails.replaceChildren();badgeDetails.dataset.active="";
 dossier.awards.forEach((award,index)=>{
  const button=document.createElement("button");button.type="button";button.className="badge badge-button";
  button.textContent="✦ "+award.name;button.setAttribute("aria-expanded","false");
  button.addEventListener("click",()=>{
   badgeList.querySelectorAll("button").forEach(x=>x.setAttribute("aria-expanded",String(x===button)));
   badgeDetails.replaceChildren();
   const title=document.createElement("strong");title.className="badge-detail-title";title.textContent="✦ "+award.name;
   const meaning=document.createElement("p");meaning.textContent=award.description||"Опис цієї відзнаки ще не додано.";
   const date=document.createElement("p");date.textContent=award.grantedAt?"Дата отримання: "+publicDossierDate(award.grantedAt):"Дата отримання не вказана.";
   badgeDetails.append(title,meaning,date);badgeDetails.hidden=false;badgeDetails.dataset.active=String(index);
  });
  badgeList.appendChild(button);
 });
 if(!dossier.awards.length){
  const note=document.createElement("p");note.className="dossier-footnote";note.textContent="У новому публічному досьє немає підтверджених відзнак.";
  badgeList.appendChild(note);
 }

 const historyRoot=$("history");historyRoot.replaceChildren();
 const contributions=[...dossier.contributions].sort((a,b)=>String(b.occurredAt||"").localeCompare(String(a.occurredAt||"")));
 if(contributions.length){
  contributions.forEach(item=>{
   const row=document.createElement("div");row.className="history-row";
   const detail=document.createElement("span");
   const parts=[publicDossierDate(item.occurredAt),item.categoryLabel];
   if(item.rankAtTime)parts.push("Ранг на той момент: "+item.rankAtTime);
   if(item.description)parts.push(item.description);
   detail.textContent=parts.join(" · ");
   const value=document.createElement("span");value.textContent=publicDossierValue(item);
   row.append(detail,value);historyRoot.appendChild(row);
  });
 }else{
  const empty=document.createElement("div");empty.className="history-row";
  empty.textContent="Підтверджених публічних записів про внески поки немає.";
  historyRoot.appendChild(empty);
 }

 const artifactRoot=$("modalArtifact");
 const artifacts=dossier.artifacts||[];
 if(artifacts.length){
  const first=artifacts[0];
  const rendered=window.NOVA_ARTIFACT&&window.NOVA_ARTIFACT.get?window.NOVA_ARTIFACT.get(p.nick):null;
  if(!rendered||rendered.id!==first.artifactId)artifactRoot.replaceChildren();
  renderArtifactLore({
   id:first.artifactId,name:first.name,type:first.artifactType||"Артефакт NOVA",
   origin:first.origin||"",story:first.shortStory||"",legend:first.legend||""
  });
 }else{
  artifactRoot.replaceChildren();
  $("loreTitle").textContent="Артефакт не призначено";
  $("loreOrigin").textContent="";
  $("loreStory").textContent="У новому публічному досьє немає активних призначень артефактів.";
  $("loreLegend").textContent="";$("loreLegend").hidden=true;
  $("loreLegendToggle").hidden=true;$("loreLegendToggle").setAttribute("aria-expanded","false");
 }
 let artifactList=document.getElementById("novaNextArtifactAssignments");
 if(!artifactList){
  artifactList=document.createElement("div");artifactList.id="novaNextArtifactAssignments";
  const legend=$("loreLegend");legend.parentNode.insertBefore(artifactList,legend.nextSibling);
 }
 artifactList.replaceChildren();
 if(artifacts.length>1){
  const heading=document.createElement("h3");heading.className="modal-section";heading.textContent="Інші призначені артефакти";
  artifactList.appendChild(heading);
  artifacts.slice(1).forEach(item=>{
   const row=document.createElement("div");row.className="history-row";
   const name=document.createElement("span");name.textContent=item.artifactId+" · "+item.name;
   const date=document.createElement("span");date.textContent=item.assignedAt?publicDossierDate(item.assignedAt):"";
   row.append(name,date);artifactList.appendChild(row);
  });
 }
}
async function loadPublicDossierForPlayer(player) {
 const config=window.NOVA_NEXT_PUBLIC_CONFIG||{};
 if(config.dossierMode!=="api")return;
 const loader=window.NOVA_NEXT_PUBLIC_DOSSIERS;
 if(!loader){
  const error=window.NOVA_NEXT_PUBLIC_DOSSIER_ERROR||"Завантажувач досьє NOVA NEXT не налаштований.";
  throw new Error(error);
 }
 const request=++publicDossierRequestSerial;
 const dossier=await loader.getByCurrentNickname(player.nick);
 if(request!==publicDossierRequestSerial||activePlayer!==player||$("modal").hidden)return;
 renderPublicDossier(dossier,player);
 startDossierTerminal({
  nick:dossier.member.nickname,
  currentRankName:$("modalRank").textContent,
  count:dossier.contributions.length,
  badges:dossier.awards
 },null);
 activateDossierTab("dossierOverview");
}
function showPublicDossierError(error) {
 const status=$("dataStatus");
 if(!status)return;
 let detail=document.getElementById("novaNextDossierStatus");
 if(!detail){detail=document.createElement("span");detail.id="novaNextDossierStatus";detail.className="data-status-detail";status.appendChild(detail);}
 detail.textContent=" · Досьє NOVA NEXT не завантажено: "+String(error&&error.message||error);
}

function openModal(p){
 activePlayer=p;lastModalTrigger=document.activeElement;$("modal").hidden=false;document.body.classList.add("modal-open");$("modalNick").textContent=p.nick;$("modalRank").textContent=p.currentRankName;const artifactResult=window.NOVA_ARTIFACT?window.NOVA_ARTIFACT.render("modalArtifact",p.nick):null;if(artifactResult)renderArtifactLore(artifactResult.artifact);activateDossierTab("dossierOverview");$("closeModal").focus();
 $("mainAward").innerHTML='<div style="font-size:30px">'+p.primary.icon+'</div><strong>'+p.primary.name+'</strong><p>'+p.primary.why+'</p>';
 $("modalStats").innerHTML=[[money(p.total),"Сума внесків"],[p.count,"Записів"],[p.uniqueRanks,"Різних рангів"],[p.activeDays,"Активних днів"]].map(x=>'<div class="modal-stat"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>').join("");
 $("rankStory").textContent=p.rankStory;renderAchievementButtons(p);$("badgeDetails").hidden=true;$("badgeDetails").replaceChildren();
 $("rankTimeline").innerHTML=p.rankPath.length?p.rankPath.map(x=>'<span class="rank-chip">'+RANK_NAMES[x.rank]+' · '+dateText(x.dateKey)+'</span>').join(""):'<span class="rank-chip">Історія рангів у внесках поки відсутня</span>';
 const historyRoot=$("history");
 historyRoot.replaceChildren();
 if(p.rows.length){
  [...p.rows].reverse().forEach(r=>{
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
 startDossierTerminal(p,artifactResult&&artifactResult.artifact);
 activateDossierTab("dossierOverview");
 loadPublicDossierForPlayer(p).catch(showPublicDossierError);
}
let dossierTypingTimer=null;
function startDossierTerminal(p,artifact){
 const root=$("dossierTerminal"),output=$("dossierTerminalText");if(!root||!output)return;
 if(dossierTypingTimer)clearTimeout(dossierTypingTimer);
 root.classList.remove("is-running");output.textContent="";root.classList.add("is-running");
 const lines=["АРХІВНИЙ КАНАЛ ВІДКРИТО","ІДЕНТИФІКАТОР: "+p.nick,"ПОТОЧНИЙ РАНГ: "+p.currentRankName,"АРТЕФАКТ: "+(artifact?artifact.id+" / "+artifact.name:"НЕ ПРИЗНАЧЕНО"),"ЗАПИСИ: "+p.count+"  ·  ВІДЗНАКИ: "+p.badges.length,"ЗОРЯНЕ ДОСЬЄ: СФОРМОВАНО"];
 let line=0,char=0;
 const type=()=>{if(line>=lines.length){root.classList.remove("is-running");return;}const current=lines[line];if(char<current.length){output.textContent+=current.charAt(char++);dossierTypingTimer=setTimeout(type,13);}else{output.textContent+="\n";line++;char=0;dossierTypingTimer=setTimeout(type,150);}};
 type();
}
let lastModalTrigger=null;function activateDossierTab(panelId){
 document.querySelectorAll(".dossier-tab").forEach(tab=>{const active=tab.getAttribute("aria-controls")===panelId;tab.setAttribute("aria-selected",String(active));});
 document.querySelectorAll(".dossier-panel").forEach(panel=>panel.classList.toggle("active",panel.id===panelId));
 const panel=$(panelId);if(!panel)return;
 const lines=panel.querySelectorAll(".modal-stat,.rank-chip,.badge-button,.history-row,.badge-details > *, .dossier-story,.modal-award,.lore-heading,.lore-note,.modal-section");
 lines.forEach((el,index)=>{el.classList.remove("report-line");el.style.setProperty("--line-index",Math.min(index,36));});
 void panel.offsetWidth;lines.forEach(el=>el.classList.add("report-line"));
}const dossierTabButtons=[...document.querySelectorAll(".dossier-tab")];dossierTabButtons.forEach((tab,index)=>{tab.addEventListener("click",()=>activateDossierTab(tab.getAttribute("aria-controls")));tab.addEventListener("keydown",event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;event.preventDefault();const nextIndex=event.key==="Home"?0:event.key==="End"?dossierTabButtons.length-1:(index+(event.key==="ArrowRight"?1:-1)+dossierTabButtons.length)%dossierTabButtons.length;dossierTabButtons[nextIndex].focus();activateDossierTab(dossierTabButtons[nextIndex].getAttribute("aria-controls"));});});const dossierBackButton=$("dossierBack");if(dossierBackButton){if(window.self!==window.top)dossierBackButton.hidden=true;dossierBackButton.addEventListener("click",()=>{if(window.history.length>1)window.history.back();else window.location.href="index.html";});}
function closeModal(){$("modal").hidden=true;$("modal").setAttribute("aria-hidden","true");document.body.classList.remove("modal-open");activePlayer=null;if(lastModalTrigger&&typeof lastModalTrigger.focus==="function")lastModalTrigger.focus();}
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
  let contributionsLoaded=false,rosterLoaded=false;
  let contributionIssue="",rosterIssue="";
  if(results[0].status==="fulfilled"){
   try{contributionRows=parseContributionCSV(results[0].value);contributionsLoaded=true;}
   catch(error){contributionIssue="CSV не пройшов перевірку: "+(error&&error.message?error.message:String(error));console.error("NOVA CSV contributions rejected:",error);}
  }else{
   contributionIssue="Не вдалося отримати CSV: "+(results[0].reason&&results[0].reason.message?results[0].reason.message:String(results[0].reason||"невідома мережева помилка"));
   console.error("NOVA CSV contributions fetch failed:",results[0].reason);
  }
  if(results[1].status==="fulfilled"){
   try{const rows=parseRosterCSV(results[1].value);roster=new Map(rows.map(p=>[p.nick,p.rank]));rosterLoaded=true;}
   catch(error){rosterIssue="Склад: "+(error&&error.message?error.message:String(error));console.warn("NOVA CSV roster rejected:",error);}
  }else{
   rosterIssue="Склад: не вдалося отримати CSV ("+(results[1].reason&&results[1].reason.message?results[1].reason.message:String(results[1].reason||"мережева помилка"))+")";
   console.warn("NOVA CSV roster fetch failed:",results[1].reason);
  }
  buildPlayers();fillAwardFilter();
  const status=$("dataStatus");
  status.textContent=(contributionsLoaded?"Онлайн-дані внесків":"Резервний знімок внесків")+
   (rosterLoaded?" · склад оновлено":" · резервний склад/доступні записи");
  if(!contributionsLoaded){
   const detail=document.createElement("span");
   detail.className="data-status-detail";
   detail.textContent=" · Причина: "+contributionIssue;
   status.appendChild(detail);
  }
  if(rosterIssue){
   const detail=document.createElement("span");
   detail.className="data-status-detail";
   detail.textContent=" · "+rosterIssue;
   status.appendChild(detail);
  }
 }else $("dataStatus").textContent="Локальний знімок — онлайн-оновлення доступне на GitHub Pages";
 if(EMBED_NICK){
  const target=players.find(p=>p.nick===EMBED_NICK);
  if(target) openModal(target);
  else $("dataStatus").textContent="Не вдалося знайти досьє учасника: "+EMBED_NICK;
 }
}
if(sessionStorage.getItem(SESSION_KEY)==="1")showApp();
})();