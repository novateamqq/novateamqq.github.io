/* NOVA EXPEDITION 001 — сигнал невідомого пристрою */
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

        const now = context.currentTime + 0.06;
        const master = context.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.19, now + 0.12);
        master.gain.setValueAtTime(0.19, now + 2.8);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 4.5);
        master.connect(context.destination);

        // Ледь чутний низький гул — ніби працює невідомий прилад.
        const hum = context.createOscillator();
        const humGain = context.createGain();
        hum.type = 'sine';
        hum.frequency.setValueAtTime(68, now);
        humGain.gain.setValueAtTime(0.0001, now);
        humGain.gain.linearRampToValueAtTime(0.10, now + 0.35);
        humGain.gain.setValueAtTime(0.10, now + 2.7);
        humGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
        hum.connect(humGain);
        humGain.connect(master);
        hum.start(now);
        hum.stop(now + 4.25);

        // Три виразні електронні імпульси з металевим резонансом.
        [0, 0.92, 2.08].forEach((offset, index) => {
          const at = now + offset;
          const carrier = context.createOscillator();
          const metallic = context.createOscillator();
          const band = context.createBiquadFilter();
          const envelope = context.createGain();
          const shimmer = context.createGain();

          carrier.type = 'triangle';
          carrier.frequency.setValueAtTime(390 + index * 38, at);
          carrier.frequency.exponentialRampToValueAtTime(245 + index * 24, at + 0.48);

          metallic.type = 'sine';
          metallic.frequency.setValueAtTime(760 + index * 95, at);
          metallic.frequency.exponentialRampToValueAtTime(510 + index * 70, at + 0.34);

          band.type = 'bandpass';
          band.frequency.setValueAtTime(820 + index * 90, at);
          band.Q.setValueAtTime(2.8, at);

          envelope.gain.setValueAtTime(0.0001, at);
          envelope.gain.exponentialRampToValueAtTime(0.72, at + 0.035);
          envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.58);

          shimmer.gain.setValueAtTime(0.0001, at);
          shimmer.gain.exponentialRampToValueAtTime(0.22, at + 0.025);
          shimmer.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);

          carrier.connect(envelope);
          envelope.connect(master);
          metallic.connect(band);
          band.connect(shimmer);
          shimmer.connect(master);

          carrier.start(at);
          metallic.start(at);
          carrier.stop(at + 0.62);
          metallic.stop(at + 0.36);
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
