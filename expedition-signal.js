/* NOVA EXPEDITION 001 — тихий далекий пульсар */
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

  function playPulsar() {
    if (!enabled || played || !AudioContextClass) return;

    try {
      context = context || new AudioContextClass();
      const start = () => {
        if (!enabled || played) return;
        played = true;

        const now = context.currentTime + 0.08;
        const master = context.createGain();
        const filter = context.createBiquadFilter();
        const delay = context.createDelay(1.0);
        const feedback = context.createGain();
        const echoLevel = context.createGain();

        // Дуже тихий загальний рівень: звук має бути фоном, а не сигналізацією.
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.075, now + 0.25);
        master.gain.setValueAtTime(0.075, now + 3.1);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(430, now);
        filter.Q.setValueAtTime(0.45, now);

        delay.delayTime.setValueAtTime(0.42, now);
        feedback.gain.setValueAtTime(0.16, now);
        echoLevel.gain.setValueAtTime(0.28, now);

        master.connect(filter);
        filter.connect(context.destination);
        filter.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(echoLevel);
        echoLevel.connect(context.destination);

        // Три приглушені імпульси з великими паузами — не мелодія.
        [0, 1.42, 2.94].forEach((offset, index) => {
          const pulseAt = now + offset;
          const fundamental = context.createOscillator();
          const harmonic = context.createOscillator();
          const body = context.createGain();
          const overtone = context.createGain();

          fundamental.type = 'sine';
          fundamental.frequency.setValueAtTime(104 - index * 2, pulseAt);
          fundamental.frequency.exponentialRampToValueAtTime(88 - index * 2, pulseAt + 0.42);

          harmonic.type = 'sine';
          harmonic.frequency.setValueAtTime(208 - index * 4, pulseAt);
          harmonic.frequency.exponentialRampToValueAtTime(176 - index * 4, pulseAt + 0.34);

          body.gain.setValueAtTime(0.0001, pulseAt);
          body.gain.exponentialRampToValueAtTime(0.62, pulseAt + 0.09);
          body.gain.exponentialRampToValueAtTime(0.0001, pulseAt + 0.72);

          overtone.gain.setValueAtTime(0.0001, pulseAt);
          overtone.gain.exponentialRampToValueAtTime(0.10, pulseAt + 0.07);
          overtone.gain.exponentialRampToValueAtTime(0.0001, pulseAt + 0.38);

          fundamental.connect(body);
          harmonic.connect(overtone);
          body.connect(master);
          overtone.connect(master);

          fundamental.start(pulseAt);
          harmonic.start(pulseAt);
          fundamental.stop(pulseAt + 0.76);
          harmonic.stop(pulseAt + 0.42);
        });

        status.textContent = 'Далекий сигнал пульсара активовано';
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
    if (visible) playPulsar();
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) playPulsar();
    }, { threshold: 0.45 });
    observer.observe(block);
  } else {
    visible = true;
  }
})();
