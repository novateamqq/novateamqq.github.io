/* NOVA Quest: локальні фрагменти, що вписані в дизайн сторінок. */
(function(){
  'use strict';
  var s=document.currentScript;if(!s)return;
  var fragment=s.getAttribute('data-fragment');
  var label=s.getAttribute('data-label')||'секретний символ';
  var selector=s.getAttribute('data-target');
  var placement=s.getAttribute('data-placement')||'inline';
  if(!fragment||!selector)return;
  var key='novaQuestFragments_v1';
  function read(){try{var a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}}
  var target=placement==='floating'?document.body:document.querySelector(selector);if(!target)return;
  var button=document.createElement('button');
  button.type='button';button.className='nova-quest-secret'+(placement==='floating'?' nova-quest-floating':'');
  button.textContent='✧';button.title='';button.setAttribute('aria-label','Знайти прихований символ');
  button.setAttribute('aria-pressed',read().indexOf(fragment)>=0?'true':'false');
  var style=document.createElement('style');
  style.textContent='.nova-quest-secret{display:inline-flex;vertical-align:middle;align-items:center;justify-content:center;position:relative;z-index:5;pointer-events:auto!important;touch-action:manipulation;width:34px;height:34px;min-width:34px;margin-inline-start:9px;padding:0;border:1px solid rgba(241,219,165,.58);border-radius:50%;background:rgba(241,219,165,.12);color:#f1dba5;font:inherit;font-size:20px;line-height:1;opacity:.9;cursor:pointer;transition:opacity .2s,color .2s,transform .2s}.nova-quest-secret:hover,.nova-quest-secret:focus-visible{opacity:1;color:#fff0bd;transform:scale(1.12);outline:2px solid rgba(241,219,165,.65);outline-offset:2px}.nova-quest-secret[aria-pressed=true]{opacity:1;color:#72d5a5;border-color:#72d5a5;background:rgba(114,213,165,.12)}.nova-quest-secret.nova-quest-floating{position:fixed!important;top:150px!important;left:270px!important;right:auto!important;z-index:10001!important;width:46px;height:46px;min-width:46px;margin:0!important;font-size:25px;opacity:1;background:rgba(13,25,40,.94);box-shadow:0 0 0 4px rgba(241,219,165,.08),0 5px 22px #0009}.nova-quest-secret.nova-quest-floating:after{content:"";position:absolute;inset:-5px;border:1px solid rgba(241,219,165,.35);border-radius:50%;pointer-events:none}@media(max-width:640px){.nova-quest-secret{width:36px;height:36px;min-width:36px;font-size:21px;opacity:.98;margin-inline-start:12px}.nova-quest-secret.nova-quest-floating{top:160px!important;left:14px!important;right:auto!important;width:48px;height:48px;min-width:48px;font-size:26px}}@media(prefers-reduced-motion:no-preference){.nova-quest-floating:not([aria-pressed=true]){animation:novaQuestPulse 2.8s ease-in-out infinite}@keyframes novaQuestPulse{0%,100%{box-shadow:0 0 0 4px rgba(241,219,165,.08),0 5px 22px #0009}50%{box-shadow:0 0 0 8px rgba(241,219,165,.02),0 5px 26px #000b}}}';
  document.head.appendChild(style);
  target.appendChild(button);
  button.addEventListener('click',function(){
    var items=read();if(items.indexOf(fragment)<0)items.push(fragment);
    try{localStorage.setItem(key,JSON.stringify(items));}catch(e){}
    button.textContent='✓';button.setAttribute('aria-pressed','true');button.setAttribute('aria-label','Символ знайдено: '+label);
    var old=document.querySelector('.nova-quest-toast');if(old)old.remove();
    var toast=document.createElement('div');toast.className='nova-quest-toast';toast.setAttribute('role','status');
    toast.appendChild(document.createTextNode('Фрагмент знайдено: '+label+'. Повернись до місії «Таємниця NOVA» та перевір колекцію. '));
    var missionLink=document.createElement('a');missionLink.href=new URL('../quest.html',s.src).href;missionLink.textContent='Відкрити місію';missionLink.style.cssText='display:inline-block;margin-top:6px;color:#9edff5;text-decoration:underline;font-weight:700';toast.appendChild(missionLink);
    toast.style.cssText='position:fixed;right:16px;bottom:16px;z-index:10000;max-width:min(300px,calc(100vw - 32px));padding:12px 16px;border:1px solid rgba(104,201,243,.35);background:#0d1928;color:#f1f5fb;font:14px/1.5 system-ui;box-shadow:0 12px 35px #0008';
    document.body.appendChild(toast);window.setTimeout(function(){toast.remove();},5000);
  });
})();
