/* NOVA EXPEDITION 001 — optional soundtrack, user controlled */
(function(){
  'use strict';
  var button=document.getElementById('expedition-music-toggle');
  var status=document.getElementById('expedition-music-status');
  if(!button||!status)return;

  // Завантаження починається лише після свідомого натискання гравця.
  var audio=new Audio('assets/audio/nova-expedition-001.mp3');
  audio.preload='none';
  audio.volume=0.58;

  function setPlaying(playing){
    button.setAttribute('aria-pressed',String(playing));
    button.textContent=playing?'Ⅱ ВИМКНУТИ МУЗИКУ':'▶ УВІМКНУТИ МУЗИКУ';
  }

  button.addEventListener('click',function(){
    if(!audio.paused){
      audio.pause();
      setPlaying(false);
      status.textContent='Музику призупинено';
      return;
    }

    status.textContent='Підключення до музики експедиції…';
    audio.play().then(function(){
      setPlaying(true);
      status.textContent='Музика експедиції відтворюється';
    }).catch(function(){
      setPlaying(false);
      status.textContent='Не вдалося відтворити музику. Спробуй ще раз.';
    });
  });

  audio.addEventListener('ended',function(){
    setPlaying(false);
    status.textContent='Музику завершено. Її можна увімкнути знову.';
  });

  audio.addEventListener('error',function(){
    setPlaying(false);
    status.textContent='Аудіофайл ще не доступний. Спробуй пізніше.';
  });

  window.addEventListener('pagehide',function(){audio.pause();});
})();
