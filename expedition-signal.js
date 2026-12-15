/* NOVA EXPEDITION 001 — м'яке передавання даних невідомим пристроєм */
(() => {
  const button = document.getElementById('expedition-sound-toggle');
  const block = document.getElementById('expedition-promo');
  const status = document.getElementById('expedition-sound-status');
  if (!button || !block || !status) return;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context = null;
  let enabled = false;
  let played = false;
  let visible = false;

  function playAlienTransmission() {
    if (!enabled || played || !AudioContextClass) return;

    try {
      context = context || new AudioContextClass();
      const start = () => {
        if (!enabled || played) return;
        played = true;

        const now = context.currentTime + 0.06;
        const master = context.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.18, now + 0.22);
        master.gain.setValueAtTime(0.18, now + 3.0);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
        master.connect(context.destination);

        // Теплий низький фон з легким рухом частоти.
        const hum = context.createOscillator();
        const humGain = context.createGain();
        hum.type = 'sine';
        hum.frequency.setValueAtTime(92, now);
        hum.frequency.linearRampToValueAtTime(108, now + 1.8);
        hum.frequency.linearRampToValueAtTime(84, now + 4.4);
        humGain.gain.setValueAtTime(0.0001, now);
        humGain.gain.linearRampToValueAtTime(0.12, now + 0.45);
        humGain.gain.setValueAtTime(0.12, now + 3.1);
        humGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.6);
        hum.connect(humGain);
        humGain.connect(master);
        hum.start(now);
        hum.stop(now + 4.65);

        // Три округлі імпульси, як у попередній версії, з м'яким високим резонансом.
        [0, 1.02, 2.18].forEach((offset, index) => {
          const at = now + offset;
          const body = context.createOscillator();
          const overtone = context.createOscillator();
          const bodyGain = context.createGain();
          const toneGain = context.createGain();
          const toneFilter = context.createBiquadFilter();

          body.type = 'triangle';
          body.frequency.setValueAtTime(300 + index * 24, at);
          body.frequency.exponentialRampToValueAtTime(205 + index * 18, at + 0.62);

          overtone.type = 'sine';
          overtone.frequency.setValueAtTime(920 + index * 115, at);
          overtone.frequency.exponentialRampToValueAtTime(680 + index * 75, at + 0.48);

          toneFilter.type = 'bandpass';
          toneFilter.frequency.setValueAtTime(1050 + index * 100, at);
          toneFilter.Q.setValueAtTime(1.6, at);

          bodyGain.gain.setValueAtTime(0.0001, at);
          bodyGain.gain.linearRampToValueAtTime(0.42, at + 0.07);
          bodyGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.72);

          toneGain.gain.setValueAtTime(0.0001, at);
          toneGain.gain.linearRampToValueAtTime(0.13, at + 0.10);
          toneGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.62);

          body.connect(bodyGain);
          bodyGain.connect(master);
          overtone.connect(toneFilter);
          toneFilter.connect(toneGain);
          toneGain.connect(master);
          body.start(at);
          overtone.start(at);
          body.stop(at + 0.75);
          overtone.stop(at + 0.65);
        });

        // Ніжне дзижчання й короткі «пакети» даних між основними імпульсами.
        [[0.52, 1180], [0.72, 1420], [1.56, 1260], [1.76, 1580], [2.72, 1360], [2.92, 1660]].forEach(([offset, frequency], index) => {
          const at = now + offset;
          const chirp = context.createOscillator();
          const filter = context.createBiquadFilter();
          const gain = context.createGain();
          chirp.type = 'sine';
          chirp.frequency.setValueAtTime(frequency, at);
          chirp.frequency.exponentialRampToValueAtTime(frequency * (index % 2 ? 0.82 : 1.18), at + 0.16);
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(frequency, at);
          filter.Q.setValueAtTime(1.8, at);
          gain.gain.setValueAtTime(0.0001, at);
          gain.linearRampToValueAtTime(0.10, at + 0.035);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
          chirp.connect(filter);
          filter.connect(gain);
          gain.connect(master);
          chirp.start(at);
          chirp.stop(at + 0.25);
        });

        status.textContent = 'Сигнал невідомого пристрою активовано';
      };

      if (context.state === 'suspended') {
        context.resume().then(start).catch(() => {
          status.textContent = 'Натисніть ще раз, щоб активувати звук';
        });
      } else {
        start();
      }
    } catch (_) {
      status.textContent = 'Звук недоступний у цьому браузері';
    }
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? 'ВИМКНУТИ ЗВУК СИГНАЛУ' : 'УВІМКНУТИ ЗВУК СИГНАЛУ';

    if (!enabled) {
      status.textContent = 'Звук вимкнено';
      if (context && context.state !== 'closed') context.suspend().catch(() => {});
      return;
    }

    status.textContent = 'Очікування сигналу…';
    if (visible) playAlienTransmission();
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) playAlienTransmission();
    }, { threshold: 0.45 });
    observer.observe(block);
  } else {
    visible = true;
  }
})();
