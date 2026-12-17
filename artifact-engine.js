/* Lightweight deterministic SVG artefact renderer. No images, libraries or network requests. */
(() => {
 "use strict";
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0;}
 const palettes=[["#83d9e8","#d9f7ff"],["#c7a8ff","#f0e6ff"],["#e6bd7b","#fff0cf"],["#8bd6b1","#e1fff0"],["#8faeff","#e4eaff"],["#e59cb9","#ffe5ef"]];
 function shape(seed){
  const n=5+(seed%4),cx=160,cy=99,r=48+(seed%13),pts=[];
  for(let i=0;i<n*2;i++){const a=-Math.PI/2+i*Math.PI/n+(seed%17)*.012,rr=i%2?r*.56:r;pts.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr]);}
  return pts.map(p=>p.map(v=>v.toFixed(1)).join(",")).join(" ");
 }
 function get(memberId){
  const key=String(memberId||"").trim();
  const assignments=window.NOVA_ARTIFACT_ASSIGNMENTS||{};
  const list=window.NOVA_ARTIFACTS||[];
  if(!key||!list.length)return null;
  const assignedId=assignments[key];
  const assigned=list.find(x=>x.id===assignedId);
  if(assigned)return assigned;
  // New members receive a stable, uniquely keyed procedural variant; issued assignments never change.
  const seed=hash("NOVA|"+key);
  const stableBaseId="AR-"+String(seed%36+1).padStart(2,"0");
  const base=list.find(x=>x.id===stableBaseId)||list[seed%list.length];
  const identity=Array.from(key,ch=>ch.codePointAt(0).toString(16)).join("-");
  return {...base,id:base.id+"-P-"+identity,name:base.name+" · "+key,memberKey:key};
 }
 function render(targetId,memberId){
  const root=document.getElementById(targetId),item=get(memberId);if(!root||!item)return null;
  const seed=hash(item.id+"|"+memberId),palette=palettes[seed%palettes.length],rotation=seed%36;
  const svg='<svg class="nova-artifact-svg" viewBox="0 0 320 220" role="img" aria-label="'+esc(item.name)+'">'+
   '<defs><radialGradient id="ag'+seed+'"><stop offset="0" stop-color="'+palette[1]+'" stop-opacity=".22"/><stop offset="1" stop-color="'+palette[0]+'" stop-opacity="0"/></radialGradient></defs>'+
   '<circle cx="160" cy="100" r="88" fill="url(#ag'+seed+')"/>'+
   '<circle class="artifact-orbit" cx="160" cy="100" r="75" transform="rotate('+rotation+' 160 100)"/>'+
   '<circle class="artifact-orbit artifact-orbit-inner" cx="160" cy="100" r="61"/>'+
   '<g transform="rotate('+rotation+' 160 100)"><polygon points="'+shape(seed)+'" fill="rgba(8,24,40,.72)" stroke="'+palette[0]+'" stroke-width="2"/>'+
   '<polygon points="'+shape(seed+19)+'" fill="none" stroke="'+palette[1]+'" stroke-opacity=".65" stroke-width="1.2"/>'+
   '<path d="M160 37 L160 163 M97 100 L223 100 M115 55 L205 145 M205 55 L115 145" stroke="'+palette[0]+'" stroke-opacity=".35" stroke-width="1"/>'+
   '<circle cx="160" cy="100" r="'+(13+seed%9)+'" fill="#0b2032" stroke="'+palette[1]+'" stroke-width="2"/>'+
   '<path d="M160 83 L174 100 L160 117 L146 100 Z" fill="'+palette[0]+'" fill-opacity=".85"/>'+
   '<circle cx="160" cy="100" r="4" fill="'+palette[1]+'"/></g>'+
   '<circle cx="160" cy="100" r="91" fill="none" stroke="'+palette[0]+'" stroke-opacity=".15" stroke-dasharray="2 8"/>'+
   '</svg>';
  root.innerHTML='<div class="nova-artifact"><div class="nova-artifact-visual">'+svg+'</div><div class="nova-artifact-caption"><span class="nova-artifact-kicker">NOVA · PERSONAL RELIC</span><strong>'+esc(item.name)+'</strong><small>'+esc(item.type)+'</small></div></div>';
  return {artifact:item};
 }
 window.NOVA_ARTIFACT={get,render};
})();
