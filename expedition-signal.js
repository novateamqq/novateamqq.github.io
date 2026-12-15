/* NOVA EXPEDITION 001 — м'який далекий сигнал невідомого пристрою */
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

        const now = context.currentTime + 0.08;
        const master = context.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.105, now + 0.58);
        master.gain.setValueAtTime(0.105, now + 3.15);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);
        master.connect(context.destination);

        // Глибокий, майже непомітний фон далекого пристрою.
        const drone = context.createOscillator();
        const droneGain = context.createGain();
        drone.type = 'sine';
        drone.frequency.setValueAtTime(74, now);
        drone.frequency.linearRampToValueAtTime(82, now + 2.1);
        drone.frequency.linearRampToValueAtTime(70, now + 4.7);
        droneGain.gain.setValueAtTime(0.0001, now);
        droneGain.gain.linearRampToValueAtTime(0.055, now + 0.85);
        droneGain.gain.setValueAtTime(0.055, now + 3.3);
        droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
        drone.connect(droneGain);
        droneGain.connect(master);
        drone.start(now);
        drone.stop(now + 4.85);

        // Три повільні округлі імпульси з дуже м'яким відлунням.
        [0, 1.12, 2.34].forEach((offset, index) => {
          const at = now + offset;
          const pulse = context.createOscillator();
          const pulseGain = context.createGain();
          const shimmer = context.createOscillator();
          const shimmerFilter = context.createBiquadFilter();
          const shimmerGain = context.createGain();

          pulse.type = 'sine';
          pulse.frequency.setValueAtTime(248 + index * 16, at);
          pulse.frequency.exponentialRampToValueAtTime(178 + index * 12, at + 0.78);

          pulseGain.gain.setValueAtTime(0.0001, at);
          pulseGain.gain.linearRampToValueAtTime(0.23, at + 0.24);
          pulseGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.95);

          shimmer.type = 'sine';
          shimmer.frequency.setValueAtTime(560 + index * 55, at + 0.04);
          shimmer.frequency.exponentialRampToValueAtTime(420 + index * 38, at + 0.72);
          shimmerFilter.type = 'lowpass';
          shimmerFilter.frequency.setValueAtTime(1050, at);
          shimmerGain.gain.setValueAtTime(0.0001, at);
          shimmerGain.gain.linearRampToValueAtTime(0.042, at + 0.28);
          shimmerGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.88);

          pulse.connect(pulseGain);
          pulseGain.connect(master);
          shimmer.connect(shimmerFilter);
          shimmerFilter.connect(shimmerGain);
          shimmerGain.connect(master);
          pulse.start(at);
          shimmer.start(at);
          pulse.stop(at + 0.98);
          shimmer.stop(at + 0.92);
        });

        // Ледь чутний високий перелив між імпульсами — без різких цифрових атак.
        [0.62, 1.78, 3.0].forEach((offset, index) => {
          const at = now + offset;
          const tone = context.createOscillator();
          const toneGain = context.createGain();
          const filter = context.createBiquadFilter();
          tone.type = 'sine';
          tone.frequency.setValueAtTime(760 + index * 65, at);
          tone.frequency.linearRampToValueAtTime(900 + index * 65, at + 0.34);
          tone.frequency.linearRampToValueAtTime(700 + index * 55, at + 0.72);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1250, at);
          toneGain.gain.setValueAtTime(0.0001, at);
          toneGain.gain.linearRampToValueAtTime(0.022, at + 0.26);
          toneGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.78);
          tone.connect(filter);
          filter.connect(toneGain);
          toneGain.connect(master);
          tone.start(at);
          tone.stop(at + 0.82);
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
