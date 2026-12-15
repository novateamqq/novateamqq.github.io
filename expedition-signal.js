/* NOVA EXPEDITION 001 — передавання даних невідомим пристроєм */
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

        const now = context.currentTime + 0.05;
        const master = context.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.22, now + 0.18);
        master.gain.setValueAtTime(0.22, now + 3.35);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 5.15);
        master.connect(context.destination);

        // Тонкий високий гул — ніби електроніка невідомого корабельного приладу.
        const drone = context.createOscillator();
        const droneTone = context.createBiquadFilter();
        const droneGain = context.createGain();
        drone.type = 'sawtooth';
        drone.frequency.setValueAtTime(640, now);
        drone.frequency.linearRampToValueAtTime(710, now + 1.7);
        drone.frequency.linearRampToValueAtTime(590, now + 4.7);
        droneTone.type = 'lowpass';
        droneTone.frequency.setValueAtTime(1500, now);
        droneGain.gain.setValueAtTime(0.0001, now);
        droneGain.gain.linearRampToValueAtTime(0.045, now + 0.5);
        droneGain.gain.setValueAtTime(0.045, now + 3.8);
        droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);
        drone.connect(droneTone);
        droneTone.connect(droneGain);
        droneGain.connect(master);
        drone.start(now);
        drone.stop(now + 5.05);

        // Серія високих нестабільних тонів — схоже на передачу пакетів даних.
        const packets = [
          [0.18, 1180, 1840], [0.42, 2120, 1460], [0.68, 1540, 2380],
          [1.02, 2460, 1760], [1.20, 1320, 2050], [1.48, 2280, 2860],
          [1.86, 1780, 1260], [2.08, 2640, 1980], [2.34, 1460, 2320],
          [2.72, 2180, 2940], [3.02, 1680, 2480], [3.34, 2760, 1900]
        ];

        packets.forEach(([offset, from, to], index) => {
          const at = now + offset;
          const osc = context.createOscillator();
          const filter = context.createBiquadFilter();
          const gain = context.createGain();
          osc.type = index % 3 === 0 ? 'square' : 'triangle';
          osc.frequency.setValueAtTime(from, at);
          osc.frequency.exponentialRampToValueAtTime(to, at + 0.105);
          osc.frequency.exponentialRampToValueAtTime(from * 0.82, at + 0.19);
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1900 + (index % 4) * 260, at);
          filter.Q.setValueAtTime(3.5, at);
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.linearRampToValueAtTime(0.20, at + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.21);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(master);
          osc.start(at);
          osc.stop(at + 0.22);
        });

        // Коротке високочастотне «дзижчання» між пакетами.
        [0.92, 1.62, 2.48, 3.58].forEach((offset, index) => {
          const at = now + offset;
          const buzz = context.createOscillator();
          const buzzGain = context.createGain();
          const buzzFilter = context.createBiquadFilter();
          buzz.type = 'sawtooth';
          buzz.frequency.setValueAtTime(2850 + index * 170, at);
          buzz.frequency.linearRampToValueAtTime(3400 + index * 120, at + 0.16);
          buzzFilter.type = 'highpass';
          buzzFilter.frequency.setValueAtTime(2100, at);
          buzzGain.gain.setValueAtTime(0.0001, at);
          buzzGain.gain.linearRampToValueAtTime(0.055, at + 0.025);
          buzzGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
          buzz.connect(buzzFilter);
          buzzFilter.connect(buzzGain);
          buzzGain.connect(master);
          buzz.start(at);
          buzz.stop(at + 0.19);
        });

        // Ледь чуткі цифрові клацання завершують передачу.
        [4.02, 4.14, 4.38, 4.52].forEach((offset, index) => {
          const at = now + offset;
          const click = context.createOscillator();
          const clickGain = context.createGain();
          click.type = 'sine';
          click.frequency.setValueAtTime(index % 2 ? 3200 : 2450, at);
          clickGain.gain.setValueAtTime(0.0001, at);
          clickGain.gain.linearRampToValueAtTime(0.09, at + 0.004);
          clickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
          click.connect(clickGain);
          clickGain.connect(master);
          click.start(at);
          click.stop(at + 0.05);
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
