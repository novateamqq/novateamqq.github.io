(() => {
  "use strict";
  const root=document.getElementById("novaRankRegistry");
  if(!root)return;
  const rank=Number(root.dataset.rank||0);
  const ROSTER_CSV="https://docs.google.com/spreadsheets/d/e/2PACX-1vQndBVyhlQLO-jYujvyUBWb7C0FtNri0cls_g2ClFpl9LRzKV-rMCN_KWhN66efpNgVAuyhRFA4MeGb/pub?gid=1208070091&single=true&output=csv";
  const heading=root.querySelector("[data-registry-heading]");
  const meta=root.querySelector("[data-registry-meta]");
  const list=root.querySelector("[data-registry-list]");
  const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function csvRows(text){
    const rows=[];let row=[],value="",quoted=false;
    text=String(text||"").replace(/^\uFEFF/,"");
    for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'&&text[i+1]==='"'){value+='"';i++;}else if(ch==='"')quoted=false;else value+=ch;}else if(ch==='"')quoted=true;else if(ch===","){row.push(value);value="";}else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(value);if(row.some(v=>v.trim()))rows.push(row);row=[];value="";}else value+=ch;}
    if(value!==""||row.length){row.push(value);rows.push(row);}return rows;
  }
  function showError(message){list.innerHTML='<p class="registry-error">'+esc(message)+'</p>';meta.textContent="РЕЄСТР НЕ ЗАВАНТАЖЕНО";}
  function reveal(items,index){
    if(index>=items.length)return;
    if(document.hidden){document.addEventListener("visibilitychange",function resume(){if(!document.hidden){document.removeEventListener("visibilitychange",resume);reveal(items,index);}}, {once:true});return;}
    items[index].classList.add("is-visible");
    window.setTimeout(()=>reveal(items,index+1),reduce?0:105);
  }
  async function init(){
    if(!rank||!heading||!meta||!list)return;
    heading.textContent="NOVA:// RANK DATABASE";
    meta.textContent="З'ЄДНАННЯ З РЕЄСТРОМ…";
    try{
      const response=await fetch(ROSTER_CSV,{cache:"no-store",credentials:"omit"});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const rows=csvRows(await response.text()).slice(1);
      const members=rows.map(c=>({nick:(c[0]||"").trim(),rank:Number(String(c[1]||"").match(/^\s*(\d{1,2})/)?.[1]||0)})).filter(p=>p.nick&&p.rank===rank);
      const unique=[...new Map(members.map(p=>[p.nick,p])).values()].sort((a,b)=>a.nick.localeCompare(b.nick,"uk"));
      if(!unique.length){meta.textContent="УЧАСНИКІВ ПОКИ НЕ ЗНАЙДЕНО";return;}
      meta.textContent="РАНГ "+String(rank).padStart(2,"0")+" · АКТУАЛЬНИХ УЧАСНИКІВ: "+String(unique.length).padStart(2,"0");
      const fragment=document.createDocumentFragment(),nodes=[];
      unique.forEach((p,i)=>{
        const link=document.createElement("a");link.className="registry-member";link.href="../hall-of-fame.html?dossier="+encodeURIComponent(p.nick);link.setAttribute("aria-label","Відкрити досьє "+p.nick);
        const num=document.createElement("span");num.className="registry-index";num.textContent=String(i+1).padStart(2,"0");
        const nick=document.createElement("span");nick.className="registry-nick";nick.textContent=p.nick;
        const symbol=document.createElement("span");symbol.className="registry-symbol";symbol.id="rankArtifact"+i;symbol.setAttribute("aria-hidden","true");
        link.append(num,nick,symbol);fragment.appendChild(link);nodes.push(link);
      });
      list.replaceChildren(fragment);
      if(window.NOVA_ARTIFACT&&window.NOVA_ARTIFACT.render){unique.forEach((p,i)=>window.NOVA_ARTIFACT.render("rankArtifact"+i,p.nick));}
      if(reduce)nodes.forEach(n=>n.classList.add("is-visible"));else reveal(nodes,0);
    }catch(error){showError("Не вдалося отримати актуальний склад рангу. Перевірте з'єднання та відкрийте сторінку через сайт NOVA.");}
  }
  init();
})();