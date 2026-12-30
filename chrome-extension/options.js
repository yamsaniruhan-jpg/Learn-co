(function initLearnCoOptions() {
  const { STORAGE_KEYS, DEFAULT_SETTINGS, validateBaseUrl } = window.LearnCoShared;

  const form = document.getElementById('settings-form');
  const baseUrlInput = document.getElementById('base-url');
  const openModeSelect = document.getElementById('open-mode');
  const focusMinInput = document.getElementById('focus-min');
  const shortMinInput = document.getElementById('short-min');
  const longMinInput = document.getElementById('long-min');
  const notifyToggle = document.getElementById('notify-toggle');
  const resetBtn = document.getElementById('reset-default-btn');
  const statusBanner = document.getElementById('status-banner');

  function showStatus(text, kind) {
    statusBanner.textContent = text;
    statusBanner.className = `status-banner show ${kind}`;
  }

  function applySettingsToForm(s) {
    baseUrlInput.value = s.baseUrl;
    openModeSelect.value = s.openMode === 'window' ? 'window' : 'tab';
    focusMinInput.value = String(s.focusMinutes);
    shortMinInput.value = String(s.shortBreakMinutes);
    longMinInput.value = String(s.longBreakMinutes);
    notifyToggle.checked = Boolean(s.notifyOnComplete);
  }

  async function load() {
    const data = await chrome.storage.local.get(STORAGE_KEYS.settings);
    const merged = { ...DEFAULT_SETTINGS, ...(data[STORAGE_KEYS.settings] || {}) };
    applySettingsToForm(merged);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const check = validateBaseUrl(baseUrlInput.value);
    if (!check.ok) {
      showStatus(check.error, 'err');
      return;
    }

    const clamp = (val, min, max, fallback) => {
      const n = Math.round(Number(val));
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    const next = {
      baseUrl: check.url,
      openMode: openModeSelect.value === 'window' ? 'window' : 'tab',
      focusMinutes: clamp(focusMinInput.value, 1, 180, 25),
      shortBreakMinutes: clamp(shortMinInput.value, 1, 60, 5),
      longBreakMinutes: clamp(longMinInput.value, 1, 90, 15),
      notifyOnComplete: notifyToggle.checked,
    };

    await chrome.storage.local.set({ [STORAGE_KEYS.settings]: next });
    applySettingsToForm(next);
    showStatus('Settings saved.', 'ok');
  });

  resetBtn.addEventListener('click', async () => {
    await chrome.storage.local.set({ [STORAGE_KEYS.settings]: { ...DEFAULT_SETTINGS } });
    applySettingsToForm(DEFAULT_SETTINGS);
    showStatus('Defaults restored.', 'ok');
  });

  load();
})();
