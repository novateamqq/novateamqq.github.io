/* NOVA EXPEDITION 001 — готова голосова передача з радіоатмосферою */
(() => {
  const button = document.getElementById('expedition-sound-toggle');
  const status = document.getElementById('expedition-sound-status');
  if (!button || !status) return;

  const audio = new Audio(
    'https://resource2.heygen.ai/audio/9752faf077d14febb2db9ed8da9b04c5/original.wav'
  );
  audio.preload = 'none';
  audio.volume = 0.9;

  let enabled = false;
  let finished = false;

  function setEnabled(value) {
    enabled = value;
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? 'ВИМКНУТИ ЗВУК СИГНАЛУ' : 'УВІМКНУТИ ЗВУК СИГНАЛУ';
  }

  button.addEventListener('click', async () => {
    if (finished) return;

    if (enabled) {
      audio.pause();
      setEnabled(false);
      status.textContent = 'Передачу призупинено';
      return;
    }

    setEnabled(true);
    status.textContent = 'Підключення до невідомого сигналу…';

    try {
      await audio.play();
      status.textContent = 'Вхідна передача NOVA активна';
    } catch (_) {
      setEnabled(false);
      status.textContent = 'Не вдалося відтворити сигнал. Спробуйте ще раз.';
    }
  });

  audio.addEventListener('ended', () => {
    finished = true;
    setEnabled(false);
    button.textContent = 'СИГНАЛ ПЕРЕДАНО';
    button.disabled = true;
    status.textContent = 'Передачу завершено';
  });

  audio.addEventListener('error', () => {
    setEnabled(false);
    status.textContent = 'Сигнал тимчасово недоступний';
  });
})();
