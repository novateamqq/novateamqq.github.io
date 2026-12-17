/* NOVA constellation card renderer. No external libraries or image files. */
(function(){
"use strict";
const catalogue=window.NOVA_CONSTELLATION_DATA||[];
const assignments=window.NOVA_CONSTELLATION_ASSIGNMENTS||{};
function hash(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function getAssignment(memberId){
 const fixed=assignments[memberId];
 if(fixed)return {constellation:catalogue.find(c=>c.id===fixed)||catalogue[0],reserved:true,serial:Object.keys(assignments).sort().indexOf(memberId)+1};
 const seed=hash(String(memberId));
 return {constellation:catalogue[seed%catalogue.length]||catalogue[0],reserved:false,serial:1000+(seed%899000)};
}
function buildSvg(constellation,memberId){
 const raw=constellation.lines.flat().filter(p=>Array.isArray(p)&&p.length>=2);
 const unique=[...new Map(raw.map(p=>[p[0].toFixed(4)+","+p[1].toFixed(4),p])).values()];
 let pts=unique;
 if(!pts.length)pts=[[0,0],[1,0.7],[0.4,1]];
 const ys=pts.map(p=>p[1]),minY=Math.min(...ys),maxY=Math.max(...ys);
 // Choose the largest empty longitude gap as the projection seam. This keeps
 // figures crossing -180°/+180° compact instead of stretching them across the SVG.
 const longitudes=[...new Set(pts.map(p=>((p[0]%360)+360)%360))].sort((a,b)=>a-b);
 let seam=longitudes[0]||0,largestGap=-1;
 for(let i=0;i<longitudes.length;i++){
  const current=longitudes[i],next=i===longitudes.length-1?longitudes[0]+360:longitudes[i+1];
  const gap=next-current;
  if(gap>largestGap){largestGap=gap;seam=next%360;}
 }
 const circularX=lon=>((((lon%360)+360)%360)-seam+360)%360;
 const spanX=Math.max(.0001,360-Math.max(0,largestGap)),spanY=Math.max(.0001,maxY-minY);
 const scale=Math.min(500/spanX,190/spanY);
 const ox=(560-spanX*scale)/2,oy=(230-spanY*scale)/2;
 const pos=p=>[30+ox+circularX(p[0])*scale,24+oy+(maxY-p[1])*scale];
 const key=p=>p[0].toFixed(4)+","+p[1].toFixed(4);
 const degrees=new Map();const segments=[];
 for(const line of constellation.lines){
  if(!line.length)continue;
  const xy=line.map(pos);
  segments.push('<polyline points="'+xy.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")+'" />');
  line.forEach(p=>degrees.set(key(p),(degrees.get(key(p))||0)+1));
 }
 const seed=hash(String(memberId));
 const starIndex=unique.length?seed%unique.length:0;
 const stars=unique.map((p,i)=>{const [x,y]=pos(p),r=1.6+Math.min(2.2,(degrees.get(key(p))||1)*.35);return '<circle class="nova-star '+(i===starIndex?'nova-star-own':'')+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r.toFixed(1)+'" />'}).join("");
 const own=unique[starIndex]||pts[0],ownPos=pos(own);
 const ownMarker='<circle class="nova-star-halo" cx="'+ownPos[0].toFixed(1)+'" cy="'+ownPos[1].toFixed(1)+'" r="8" />';
 let dust="";
 for(let i=0;i<34;i++){const v=hash(memberId+"-"+i),x=18+(v%560),y=12+((v>>>9)%250),r=.35+((v>>>18)%10)/15;dust+='<circle class="nova-dust" cx="'+x+'" cy="'+y+'" r="'+r.toFixed(1)+'" />'}
 return '<svg class="nova-constellation-svg" viewBox="0 0 596 274" role="img" aria-label="Схема сузір’я '+esc(constellation.uk)+'">'+dust+'<g class="nova-lines">'+segments.join("")+'</g><g class="nova-stars">'+stars+'</g>'+ownMarker+'</svg>';
}
function render(target,memberId){
 if(typeof target==="string")target=document.getElementById(target);
 if(!target)return null;
 const a=getAssignment(String(memberId||"nova-guest")),c=a.constellation;
 target.classList.add("nova-constellation");
 target.innerHTML=buildSvg(c,String(memberId||"nova-guest"))+
 '<div class="nova-constellation-caption"><span class="nova-constellation-name">'+esc(c.uk)+'</span><span class="nova-constellation-latin">'+esc(c.latin)+' · '+esc(c.id)+'</span></div>'+
 '<div class="nova-constellation-meta">ОСОБИСТИЙ ЗОРЯНИЙ ЗНАК <span>№ '+String(a.serial).padStart(4,"0")+'</span></div>'+
 (!c.lines.length?'<p class="nova-constellation-note">Для цього сузір’я немає стандартної схеми з’єднання зірок; показано зоряне поле.</p>':"");
 return {constellation:c,reserved:a.reserved,serial:a.serial};
}
window.NOVA_CONSTELLATION={render,getAssignment,catalogue};
})();