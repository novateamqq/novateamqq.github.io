const menuButton=document.querySelector('.menu-toggle');const nav=document.querySelector('.nav');menuButton?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.textContent=open?'✕':'☰'});nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menuButton?.setAttribute('aria-expanded','false');if(menuButton)menuButton.textContent='☰'}));const year=document.querySelector('#year');if(year)year.textContent=new Date().getFullYear();
// Tiny reveal observer: animate only elements entering view, with a graceful no-motion fallback.
if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}}),{threshold:.12});document.querySelectorAll('.section,.achievement,.rank-feature').forEach(el=>{el.classList.add('reveal');observer.observe(el)})}


// NOVA guest message form — load Cloudflare Turnstile only when needed.
const guestForm=document.querySelector('#guest-form');
if(guestForm){
  const loadTurnstile=()=>{
    if(window.turnstile||document.querySelector('script[data-nova-turnstile]'))return;
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async=true;
    script.defer=true;
    script.dataset.novaTurnstile='true';
    document.head.appendChild(script);
  };
  if('IntersectionObserver' in window){
    const turnstileObserver=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        loadTurnstile();
        turnstileObserver.disconnect();
      }
    },{rootMargin:'300px 0px'});
    turnstileObserver.observe(guestForm);
  }else{
    loadTurnstile();
  }
  const guestStatus=document.querySelector('#guest-status');
  const guestSubmit=guestForm.querySelector('button[type="submit"]');
  guestForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!guestForm.reportValidity())return;
    const formData=new FormData(guestForm);
    const turnstileToken=String(formData.get('cf-turnstile-response')||'').trim();
    if(!turnstileToken){
      guestStatus.classList.add('error');
      guestStatus.textContent='Підтвердь, будь ласка, перевірку Cloudflare.';
      return;
    }
    const payload={
      name:String(formData.get('name')||'').trim(),
      message:String(formData.get('message')||'').trim(),
      website:String(formData.get('website')||'').trim(),
      turnstileToken
    };
    guestSubmit.disabled=true;
    guestStatus.classList.remove('error');
    guestStatus.textContent='Надсилаємо повідомлення…';
    try{
      const response=await fetch('https://nova-guest-messenger.asyrealtyco6.workers.dev/',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload)
      });
      const result=await response.json();
      if(!response.ok||!result.ok)throw new Error('Delivery failed');
      guestForm.reset();
      guestStatus.textContent='Повідомлення надіслано команді NOVA. Дякуємо!';
    }catch(error){
      guestStatus.classList.add('error');
      guestStatus.textContent='Не вдалося надіслати. Спробуй ще раз трохи пізніше.';
    }finally{
      guestSubmit.disabled=false;
    }
  });
}
