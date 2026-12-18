/* NOVA deterministic animated dot-artifact renderer. Lightweight SVG; no external assets or libraries. */
(() => {
 "use strict";
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0;}
 function rng(seed){let x=seed>>>0;return()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
 const palettes=[["#53e8ef","#b8fbff","#8a72ff"],["#8b8cff","#e4d5ff","#42d9ed"],["#65d6ff","#d7f7ff","#bd72ff"],["#62f0c2","#d4fff1","#6c9dff"],["#7faeff","#e3edff","#c58cff"],["#f18acb","#ffe2f5","#6bdff2"]];
 function get(memberId){
  const key=String(memberId||"").trim(),assignments=window.NOVA_ARTIFACT_ASSIGNMENTS||{},list=window.NOVA_ARTIFACTS||[];
  if(!key||!list.length)return null;
  const assigned=list.find(x=>x.id===assignments[key]);
  if(assigned)return {...assigned,memberKey:key};
  const seed=hash("NOVA|"+key),base=list[seed%list.length],identity=Array.from(key,ch=>ch.codePointAt(0).toString(16)).join("-");
  return {...base,id:base.id+"-P-"+identity,name:base.name+" · "+key,memberKey:key};
 }
 function render(targetId,memberId){
  const root=document.getElementById(targetId),item=get(memberId);if(!root||!item)return null;
  const seed=hash(item.id+"|"+memberId),random=rng(seed),colors=palettes[seed%palettes.length],cx=160,cy=110;
  const orbit1=69+(seed%9),orbit2=48+((seed>>>4)%12),rotation=seed%360;
  const nodes=[],count=18+(seed%9);
  for(let i=0;i<count;i++){
   const ring=i%3,angle=(i/count)*Math.PI*2+(random()-.5)*.34+(seed%19)*.013;
   const radius=ring===0?orbit1*.83:ring===1?orbit2:18+random()*27;
   nodes.push({x:cx+Math.cos(angle)*radius,y:cy+Math.sin(angle)*radius,delay:(random()*3.8).toFixed(2),r:(1.2+random()*2.5).toFixed(2),bright:random()>.72});
  }
  const edges=[];
  for(let i=0;i<nodes.length;i++){
   const next=(i+1+(seed%3))%nodes.length;
   if(i%2===0)edges.push([nodes[i],nodes[next]]);
   if(i%5===0)edges.push([nodes[i],nodes[(i+Math.floor(nodes.length/2))%nodes.length]]);
  }
  const lines=edges.map(([a,b],i)=>'<line class="artifact-link" style="--delay:'+((i%9)*.19).toFixed(2)+'s" x1="'+a.x.toFixed(1)+'" y1="'+a.y.toFixed(1)+'" x2="'+b.x.toFixed(1)+'" y2="'+b.y.toFixed(1)+'"/>').join("");
  const dots=nodes.map((p,i)=>'<g class="artifact-node" style="--delay:'+p.delay+'s"><circle class="artifact-dot-halo" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="'+(p.r*3.1).toFixed(1)+'"/><circle class="artifact-dot'+(p.bright?' is-bright':'')+'" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="'+p.r+'"/></g>').join("");
  const outerDots=Array.from({length:48},(_,i)=>{const a=i*Math.PI/24,r=orbit1+17+(seed%5);return '<circle class="artifact-rim-dot" style="--delay:'+((i%12)*.11)+'s" cx="'+(cx+Math.cos(a)*r).toFixed(1)+'" cy="'+(cy+Math.sin(a)*r).toFixed(1)+'" r="'+(i%4===0?1.8:1.05)+'"/>';}).join("");
  const svg='<svg class="nova-artifact-svg" viewBox="0 0 320 220" role="img" aria-label="'+esc(item.name)+'">'+
   '<defs><radialGradient id="ag'+seed+'"><stop offset="0" stop-color="'+colors[1]+'" stop-opacity=".25"/><stop offset=".55" stop-color="'+colors[0]+'" stop-opacity=".08"/><stop offset="1" stop-color="'+colors[0]+'" stop-opacity="0"/></radialGradient><filter id="gl'+seed+'" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'+
   '<circle cx="'+cx+'" cy="'+cy+'" r="100" fill="url(#ag'+seed+')"/>'+
   '<g class="artifact-orbit-group" transform="rotate('+rotation+' '+cx+' '+cy+')"><circle class="artifact-orbit" cx="'+cx+'" cy="'+cy+'" r="'+orbit1+'" stroke="'+colors[0]+'"/><circle class="artifact-orbit orbit-dashed" cx="'+cx+'" cy="'+cy+'" r="'+(orbit1+10)+'" stroke="'+colors[2]+'"/><circle class="artifact-orbit orbit-inner" cx="'+cx+'" cy="'+cy+'" r="'+orbit2+'" stroke="'+colors[1]+'"/></g>'+
   '<g class="artifact-rim">'+outerDots+'</g><g stroke="'+colors[0]+'" stroke-opacity=".42">'+lines+'</g>'+dots+
   '<g class="artifact-core" filter="url(#gl'+seed+')"><circle cx="'+cx+'" cy="'+cy+'" r="'+(10+seed%6)+'" fill="#071a2c" stroke="'+colors[1]+'" stroke-width="1.8"/><path d="M160 91 L171 110 L160 129 L149 110 Z" fill="'+colors[0]+'" fill-opacity=".85"/><circle cx="'+cx+'" cy="'+cy+'" r="3.2" fill="'+colors[1]+'"/></g>'+
   '<circle class="artifact-scan" cx="'+cx+'" cy="'+cy+'" r="'+(orbit1+3)+'" stroke="'+colors[1]+'"/>'+
   '</svg>';
  root.innerHTML='<div class="nova-artifact is-awakening"><div class="nova-artifact-visual">'+svg+'</div><div class="nova-artifact-caption"><span class="nova-artifact-kicker">NOVA · PERSONAL RELIC</span><strong>'+esc(item.name)+'</strong><small>'+esc(item.type)+'</small></div></div>';
  const artifact=root.querySelector(".nova-artifact");
  if(artifact){artifact.addEventListener("animationend",e=>{if(e.animationName==="artifact-awaken")artifact.classList.remove("is-awakening");},{once:false});}
  return {artifact:item};
 }
 document.addEventListener("visibilitychange",()=>document.documentElement.classList.toggle("nova-page-hidden",document.hidden));
 document.documentElement.classList.toggle("nova-page-hidden",document.hidden);
 window.NOVA_ARTIFACT={get,render};
})();