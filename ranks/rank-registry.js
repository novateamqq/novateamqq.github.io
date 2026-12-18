(() => {
  "use strict";
  const root=document.getElementById("novaRankRegistry");
  if(!root)return;
  const rank=Number(root.dataset.rank||0);
  const ROSTER_CSV="https://docs.google.com/spreadsheets/d/e/2PACX-1vQndBVyhlQLO-jYujvyUBWb7C0FtNri0cls_g2ClFpl9LRzKV-rMCN_KWhN66efpNgVAuyhRFA4MeGb/pub?gid=1208070091&single=true&output=csv";
  const heading=root.querySelector("[data-registry-heading]");
  const meta=root.querySelector("[data-registry-meta]");
  const status=root.querySelector("[data-registry-status]");
  const list=root.querySelector("[data-registry-list]");
  const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SNAPSHOT_DATE="13.12.2026";
  const SNAPSHOT=[["Adelina_Ellis",1],["Ahmet_Zamachay",3],["Asya_Pomidorova",9],["Bilana_Shevchuk",3],["Bogdan_Kovals",1],["Dany_Rtoetuort",8],["Denis_Kotov",2],["Djdidj_Idjsks",5],["Elsa_Konko",9],["Gektor_Traktorovych",7],["Graf_Pomidorov",9],["Inna_Kolomiets",9],["Ivan_Kelly",3],["Ivar_Kelly",5],["Julka_Szpulka",2],["Karlos_Kastaneda",10],["Kiril_Soroka",3],["Matii_Didenko",8],["Mihail_Zubenko",2],["Naum_Kastaneda",9],["Negr_Bondar",3],["Oleg_Tarsenkoo",9],["Oleg_Tsybulko",9],["Rodion_Polup",8],["Slava_Belarusso",1],["Sofia_Pavlishyn",5],["Subscribe_Baki",1],["Tetiana_Lol",4],["Tetiana_Loll",5],["Vika_Basiuk",4],["Vika_Grac",2],["Vika_Minko",2],["Volodymyr_Shark",1],["Yaroslava_Kotliarenko",4],["Yefrem_Voloshchuk",1]];
  // LIVE is accepted only when the complete table passes structural checks.
  const MIN_VALID_MEMBERS=SNAPSHOT.length;

  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function csvRows(text){
    const rows=[];let row=[],value="",quoted=false;
    text=String(text||"").replace(/^\uFEFF/,"");
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(quoted){
        if(ch==='"'&&text[i+1]==='"'){value+='"';i++;}
        else if(ch==='"')quoted=false;
        else value+=ch;
      }else if(ch==='"'){
        if(value!=="")throw new Error("Некоректні лапки в CSV.");
        quoted=true;
      }else if(ch===","){row.push(value);value="";}
      else if(ch==="\n"||ch==="\r"){
        if(ch==="\r"&&text[i+1]==="\n")i++;
        row.push(value);if(row.some(v=>v.trim()))rows.push(row);
        row=[];value="";
      }else value+=ch;
    }
    if(quoted)throw new Error("CSV має незакриті лапки.");
    if(value!==""||row.length){row.push(value);if(row.some(v=>v.trim()))rows.push(row);}
    return rows;
  }
  function normalizeHeader(value){return String(value||"").trim().toLocaleLowerCase("uk-UA").replace(/[’']/g,"");}
  function hasExpectedHeader(row){
    if(!row||row.length<2)return false;
    const nick=normalizeHeader(row[0]),rankName=normalizeHeader(row[1]);
    const nickHeader=["нік","ник","nickname","username","учасник","імя","name"].some(x=>nick.includes(x));
    const rankHeader=["ранг","rank"].some(x=>rankName.includes(x));
    return nickHeader&&rankHeader;
  }
  function parseRank(value){
    const match=String(value||"").trim().match(/^(\d{1,2})(?:\s*[.)\-–:]|\s*$)/);
    return match?Number(match[1]):0;
  }
  function validateRoster(text){
    const rows=csvRows(text);
    if(!rows.length||!hasExpectedHeader(rows[0]))throw new Error("Не знайдено очікуваний заголовок колонок «Нікнейм, Ранг».");
    const data=rows.slice(1);
    if(data.length<MIN_VALID_MEMBERS)throw new Error("Неповний CSV: отримано "+data.length+" рядків, очікується щонайменше "+MIN_VALID_MEMBERS+".");
    const members=[],seen=new Set();
    for(let i=0;i<data.length;i++){
      const cells=data[i],nick=String(cells[0]||"").trim(),memberRank=parseRank(cells[1]);
      if(!nick||!memberRank||memberRank<1||memberRank>10)throw new Error("Некоректний запис у CSV, рядок "+(i+2)+".");
      if(nick.length>80)throw new Error("Занадто довгий нікнейм у CSV, рядок "+(i+2)+".");
      if(seen.has(nick))throw new Error("Повторний нікнейм у CSV: "+nick+".");
      seen.add(nick);members.push({nick,rank:memberRank});
    }
    if(members.length<MIN_VALID_MEMBERS)throw new Error("Недостатньо унікальних учасників для підтвердження LIVE.");
    return members;
  }
  function setSourceState(state,label,detail){
    if(!status)return;
    status.dataset.state=state;
    status.textContent=label;
    status.setAttribute("aria-label","Джерело даних: "+label);
    if(detail)status.title=detail;else status.removeAttribute("title");
  }
  function renderMembers(sourceRows){
    const members=sourceRows.map(p=>({nick:String(p.nick||"").trim(),rank:Number(p.rank)})).filter(p=>p.nick&&p.rank===rank);
    const unique=members.slice().sort((x,y)=>x.nick.localeCompare(y.nick,"uk"));
    if(!unique.length){meta.textContent="УЧАСНИКІВ ПОКИ НЕ ЗНАЙДЕНО";list.replaceChildren();return false;}
    meta.textContent="РАНГ "+String(rank).padStart(2,"0")+" · УЧАСНИКІВ: "+String(unique.length).padStart(2,"0");
    const fragment=document.createDocumentFragment(),nodes=[];
    unique.forEach((p,i)=>{
      const link=document.createElement("a");link.className="registry-member";link.href="../hall-of-fame.html?dossier="+encodeURIComponent(p.nick);link.setAttribute("aria-label","Відкрити досьє "+p.nick);
      const num=document.createElement("span");num.className="registry-index";num.textContent=String(i+1).padStart(2,"0");
      const nick=document.createElement("span");nick.className="registry-nick";nick.textContent=p.nick;
      const symbol=document.createElement("span");symbol.className="registry-symbol";symbol.id="rankArtifact"+i;symbol.setAttribute("aria-hidden","true");
      link.append(num,nick,symbol);fragment.appendChild(link);nodes.push(link);
    });
    list.replaceChildren(fragment);
    if(window.NOVA_ARTIFACT&&window.NOVA_ARTIFACT.render)unique.forEach((p,i)=>window.NOVA_ARTIFACT.render("rankArtifact"+i,p.nick));
    if(reduce)nodes.forEach(n=>n.classList.add("is-visible"));else reveal(nodes,0);
    return true;
  }
  function useSnapshot(reason){
    setSourceState("snapshot","● РЕЗЕРВ · "+SNAPSHOT_DATE,reason||"Використовується резервний знімок складу.");
    renderMembers(SNAPSHOT.map(([nick,currentRank])=>({nick,rank:currentRank})));
  }
  function reveal(items,index){
    if(index>=items.length)return;
    if(document.hidden){document.addEventListener("visibilitychange",function resume(){if(!document.hidden){document.removeEventListener("visibilitychange",resume);reveal(items,index);}}, {once:true});return;}
    items[index].classList.add("is-visible");
    window.setTimeout(()=>reveal(items,index+1),reduce?0:105);
  }
  async function init(){
    if(!rank||rank<1||rank>10||!heading||!meta||!list)return;
    heading.textContent="NOVA:// RANK DATABASE";
    setSourceState("loading","● ПЕРЕВІРКА ДЖЕРЕЛА");
    meta.textContent="З'ЄДНАННЯ З РЕЄСТРОМ…";
    if(location.protocol==="file:"){useSnapshot("Локальний файл не може підтвердити онлайн-джерело.");return;}
    try{
      const response=await fetch(ROSTER_CSV,{cache:"no-store",credentials:"omit"});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const members=validateRoster(await response.text());
      if(!renderMembers(members))throw new Error("Після перевірки не знайдено учасників цього рангу.");
      setSourceState("live","● LIVE · ОНЛАЙН CSV","Перевірено "+members.length+" унікальних записів; усі мають коректний нікнейм і ранг 1–10.");
    }catch(error){
      useSnapshot(error&&error.message?error.message:"Не вдалося перевірити онлайн-джерело.");
    }
  }
  init();
})();