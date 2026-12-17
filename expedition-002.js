(function(){
  'use strict';
  var form=document.getElementById('key-form');
  var input=document.getElementById('key-answer');
  var feedback=document.getElementById('key-feedback');
  var gate=document.getElementById('key-gate');
  var opening=document.getElementById('expedition-opening');
  function normalize(value){
    return String(value||'').normalize('NFC').toLocaleLowerCase('uk')
      .replace(/[’‘ʼʻ\x60]/g,"'").replace(/[.!?,:;«»"“”]/g,'').replace(/\s+/g,'').trim();
  }
  form.addEventListener('submit',function(event){
    event.preventDefault();
    if(normalize(input.value)==='людицеголовне'){
      gate.hidden=true;
      opening.hidden=false;
      opening.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    }else{
      feedback.textContent='Це ще не той ключ. Пригадай головне відкриття.';
      input.focus();
    }
  });
})();