/* NOVA EXPEDITION 001 — короткий синтезований сигнал без аудіофайлів */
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

  function playSignal() {
    if (!enabled || played || !AudioContextClass) return;
    try {
      context = context || new AudioContextClass();
      if (context.state === 'suspended') {
        context.resume().then(() => playTone()).catch(() => {
          status.textContent = 'Натисніть ще раз, щоб активувати звук';
        });
      } else {
        playTone();
      }
    } catch (_) {
      status.textContent = 'Звук недоступний у цьому браузері';
    }
  }

  function playTone() {
    if (!enabled || played || !context) return;
    played = true;
    const now = context.currentTime;
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.12, now + 0.16);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    master.connect(context.destination);

    [[110, 0, 1.35, 'sine'], [220, 0.18, 1.15, 'triangle'], [330, 0.48, 0.9, 'sine']].forEach(([frequency, delay, duration, type]) => {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now + delay);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.015, now + delay + duration);
      envelope.gain.setValueAtTime(0.0001, now + delay);
      envelope.gain.exponentialRampToValueAtTime(0.55, now + delay + 0.08);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(now + delay);
      oscillator.stop(now + delay + duration + 0.03);
    });
    status.textContent = 'Сигнал активовано';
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
    status.textContent = 'Сигнал активується…';
    if (visible) playSignal();
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) playSignal();
    }, { threshold: 0.45 });
    observer.observe(block);
  } else {
    visible = true;
  }
})();
