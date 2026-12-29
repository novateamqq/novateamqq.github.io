(function(){
  'use strict';
  var answers={one:"сузір'я",two:"єдність",three:"nova"};
  var attempts={one:0,two:0,three:0};
  var hintIndex={one:0,two:0,three:0};
  var hints={
    one:[
      "Подивись на нічне небо: люди здавна помічали там не лише окремі зорі, а й цілі фігури.",
      "Ці фігури ніби з'єднують зорі невидимими лініями та мають власні назви.",
      "Шукане слово починається на «С» і називає таку зоряну фігуру."
    ],
    two:[
      "Це не предмет і не місце. Це те, що може бути між людьми.",
      "Коли кожен має свою роль, але всі рухаються до спільної мети — саме це допомагає залишатися командою.",
      "Шукай слово, протилежне роз'єднанню."
    ],
    three:[
      "Це не ім'я людини, а назва спільного зоряного світу.",
      "Вона вже зустрічалася тобі на цьому сайті — у назві команди та її всесвіту.",
      "Чотири великі латинські літери: N, O, V, A."
    ]
  };
  var order={one:"riddle-two",two:"riddle-three",three:"finale"};
  function byId(id){return document.getElementById(id);}
  function normalize(value){
    return String(value||'').normalize('NFC').toLocaleLowerCase('uk').trim()
      .replace(/[’‘ʼʻ\x60]/g,"'").replace(/\s+/g,'');
  }
  function show(id){
    var panel=byId(id);if(!panel)return;
    panel.hidden=false;
    panel.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  }
  function check(stage){
    var input=byId('answer-'+stage);
    var feedback=byId('feedback-'+stage);
    if(normalize(input.value)===answers[stage]){
      try { localStorage.setItem('nova-expedition-001-stage', stage === 'three' ? 'done' : stage); } catch(e) {}
      feedback.textContent='Правильно. Історія продовжується…';
      input.disabled=true;
      document.querySelector('.check[data-stage="'+stage+'"]').disabled=true;
      document.querySelector('.hint[data-hint="'+stage+'"]').disabled=true;
      show(order[stage]);
    }else{
      attempts[stage]++;
      feedback.textContent='Не зовсім. Спробуй іще раз — помилка нічого не забирає.';
      input.focus();
    }
  }
  document.getElementById('begin').addEventListener('click',function(){
    var saved=null; try { saved=localStorage.getItem('nova-expedition-001-stage'); } catch(e) {}
    if(saved==='done'){ show('finale'); return; }
    if(saved && order[saved]){ show(order[saved]); return; }
    show('story');
  });
  byId('activate-beacon').addEventListener('click',function(){ show('riddle-one'); });
  document.querySelectorAll('.check').forEach(function(button){
    button.addEventListener('click',function(){check(button.dataset.stage);});
  });
  document.querySelectorAll('.answer input').forEach(function(input){
    input.addEventListener('keydown',function(event){
      if(event.key==='Enter')check(input.id.replace('answer-',''));
    });
  });
  document.querySelectorAll('.hint').forEach(function(button){
    button.addEventListener('click',function(){
      var stage=button.dataset.hint, index=hintIndex[stage];
      if(index>=hints[stage].length)return;
      var output=byId('hint-'+stage);
      output.hidden=false;
      output.textContent='Підказка '+(index+1)+': '+hints[stage][index];
      hintIndex[stage]++;
      button.textContent=hintIndex[stage]<3?'ВІДКРИТИ ПІДКАЗКУ '+(hintIndex[stage]+1)+' З 3':'УСІ ПІДКАЗКИ ВІДКРИТО';
      button.disabled=hintIndex[stage]>=3;
    });
  });
  document.querySelectorAll('.back').forEach(function(button){
    button.addEventListener('click',function(){show(button.dataset.back);});
  });
  byId('restart').addEventListener('click',function(){try{localStorage.removeItem('nova-expedition-001-stage');}catch(e){} location.href='expedition-001.html';});
})();