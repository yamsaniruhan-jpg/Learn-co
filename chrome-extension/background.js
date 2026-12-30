importScripts('shared.js');

const {
  STORAGE_KEYS,
  DEFAULT_SETTINGS,
  DEFAULT_TIMER,
  TIMER_MODES,
  buildWorkspaceUrl,
  sanitizeExternalUrl,
  getTodayKey,
  getRemainingSeconds,
} = self.LearnCoShared;

const ALARM_NAME = 'learnco_focus_timer_done';
const MENU_SAVE_HIGHLIGHT = 'learnco-save-highlight';
const MENU_ASK_AMI = 'learnco-ask-ami';
const MENU_OPEN_SIDEPANEL = 'learnco-open-sidepanel';

async function getSettings() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.settings);
  return { ...DEFAULT_SETTINGS, ...(data[STORAGE_KEYS.settings] || {}) };
}

async function getTimer() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.timer);
  return { ...DEFAULT_TIMER, ...(data[STORAGE_KEYS.timer] || {}) };
}

async function getNotes() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.notes);
  return Array.isArray(data[STORAGE_KEYS.notes]) ? data[STORAGE_KEYS.notes] : [];
}

async function getStats() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.stats);
  const raw = data[STORAGE_KEYS.stats] || {};
  const today = getTodayKey();
  if (raw.date !== today) {
    return { date: today, focusMinutesToday: 0, sessionsToday: 0 };
  }
  return {
    date: today,
    focusMinutesToday: Number(raw.focusMinutesToday) || 0,
    sessionsToday: Number(raw.sessionsToday) || 0,
  };
}

function getDurationForMode(mode, settings) {
  if (mode === 'short') return Math.max(1, Number(settings.shortBreakMinutes) || 5) * 60;
  if (mode === 'long') return Math.max(1, Number(settings.longBreakMinutes) || 15) * 60;
  return Math.max(1, Number(settings.focusMinutes) || 25) * 60;
}

async function updateBadgeForNotes(notes) {
  try {
    const count = notes.length;
    await chrome.action.setBadgeBackgroundColor({ color: '#6C5CE7' });
    await chrome.action.setBadgeText({ text: count > 0 ? String(Math.min(count, 99)) : '' });
  } catch {
    // Badge API unavailable in some contexts.
  }
}

async function addStudyNote({ text, sourceTitle, sourceUrl, kind = 'note' }) {
  const trimmed = String(text || '').trim().slice(0, 2000);
  if (!trimmed) return null;
  const notes = await getNotes();
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    text: trimmed,
    kind,
    sourceTitle: String(sourceTitle || '').trim().slice(0, 140),
    sourceUrl: sanitizeExternalUrl(sourceUrl),
    createdAt: new Date().toISOString(),
  };
  const updated = [entry, ...notes].slice(0, 100);
  await chrome.storage.local.set({ [STORAGE_KEYS.notes]: updated });
  await updateBadgeForNotes(updated);
  return entry;
}

async function openLearnCo(hash, forceMode) {
  const settings = await getSettings();
  const url = buildWorkspaceUrl(settings.baseUrl, hash);
  const mode = forceMode || settings.openMode || 'tab';
  if (mode === 'window') {
    await chrome.windows.create({
      url,
      type: 'popup',
      width: 1120,
      height: 780,
      focused: true,
    });
  } else {
    await chrome.tabs.create({ url, active: true });
  }
  return { url, mode };
}

function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SAVE_HIGHLIGHT,
      title: 'Save selection to LearnCo notes',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU_ASK_AMI,
      title: 'Capture & open LearnCo AMI Assistant',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU_OPEN_SIDEPANEL,
      title: 'Open LearnCo Study Side Panel',
      contexts: ['page', 'selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  setupContextMenus();
  const settings = await getSettings();
  const timer = await getTimer();
  const notes = await getNotes();
  const stats = await getStats();
  await chrome.storage.local.set({
    [STORAGE_KEYS.settings]: settings,
    [STORAGE_KEYS.timer]: timer,
    [STORAGE_KEYS.stats]: stats,
  });
  await updateBadgeForNotes(notes);
});

chrome.runtime.onStartup.addListener(async () => {
  setupContextMenus();
  const notes = await getNotes();
  await updateBadgeForNotes(notes);
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    if (info.menuItemId === MENU_SAVE_HIGHLIGHT && info.selectionText) {
      await addStudyNote({
        text: info.selectionText,
        sourceTitle: tab?.title || 'Web highlight',
        sourceUrl: info.pageUrl || tab?.url || '',
        kind: 'highlight',
      });
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon-128.png',
        title: 'Saved to LearnCo Notes',
        message: 'Your highlighted text is ready in the LearnCo side panel.',
      });
    } else if (info.menuItemId === MENU_ASK_AMI && info.selectionText) {
      await addStudyNote({
        text: info.selectionText,
        sourceTitle: tab?.title || 'Selected for AMI',
        sourceUrl: info.pageUrl || tab?.url || '',
        kind: 'ami',
      });
      await openLearnCo('#ami/live');
    } else if (info.menuItemId === MENU_OPEN_SIDEPANEL && tab?.windowId && chrome.sidePanel) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    }
  } catch (err) {
    console.warn('[LearnCo Extension] Context menu error:', err);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;
  const timer = await getTimer();
  if (timer.status !== 'running') return;

  const settings = await getSettings();
  const stats = await getStats();
  const completedMinutes = Math.max(1, Math.round((timer.durationSec || 0) / 60));

  if (timer.mode === 'focus') {
    await chrome.storage.local.set({
      [STORAGE_KEYS.stats]: {
        date: getTodayKey(),
        focusMinutesToday: stats.focusMinutesToday + completedMinutes,
        sessionsToday: stats.sessionsToday + 1,
      },
    });
  }

  const nextDuration = getDurationForMode(timer.mode, settings);
  await chrome.storage.local.set({
    [STORAGE_KEYS.timer]: {
      mode: timer.mode,
      status: 'idle',
      durationSec: nextDuration,
      remainingSec: nextDuration,
      endAt: null,
    },
  });

  if (settings.notifyOnComplete) {
    const modeLabel = TIMER_MODES[timer.mode]?.label || 'Session';
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: `LearnCo ${modeLabel} complete`,
      message:
        timer.mode === 'focus'
          ? `Nice work! ${completedMinutes} min logged. Take a short break.`
          : 'Break finished. Ready for your next LearnCo focus session?',
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'TIMER_START': {
          const settings = await getSettings();
          const current = await getTimer();
          const mode = TIMER_MODES[message.mode] ? message.mode : current.mode;
          const remaining =
            current.status === 'paused' && current.mode === mode
              ? Math.max(1, getRemainingSeconds(current))
              : getDurationForMode(mode, settings);
          const durationSec =
            current.status === 'paused' && current.mode === mode
              ? current.durationSec
              : remaining;
          const endAt = Date.now() + remaining * 1000;
          const next = { mode, status: 'running', durationSec, remainingSec: remaining, endAt };
          await chrome.storage.local.set({ [STORAGE_KEYS.timer]: next });
          await chrome.alarms.clear(ALARM_NAME);
          chrome.alarms.create(ALARM_NAME, { when: endAt });
          sendResponse({ ok: true, timer: next });
          return;
        }
        case 'TIMER_PAUSE': {
          const current = await getTimer();
          const remaining = getRemainingSeconds(current);
          const next = {
            ...current,
            status: 'paused',
            remainingSec: remaining,
            endAt: null,
          };
          await chrome.storage.local.set({ [STORAGE_KEYS.timer]: next });
          await chrome.alarms.clear(ALARM_NAME);
          sendResponse({ ok: true, timer: next });
          return;
        }
        case 'TIMER_RESET': {
          const settings = await getSettings();
          const current = await getTimer();
          const mode = TIMER_MODES[message.mode] ? message.mode : current.mode;
          const durationSec = getDurationForMode(mode, settings);
          const next = {
            mode,
            status: 'idle',
            durationSec,
            remainingSec: durationSec,
            endAt: null,
          };
          await chrome.storage.local.set({ [STORAGE_KEYS.timer]: next });
          await chrome.alarms.clear(ALARM_NAME);
          sendResponse({ ok: true, timer: next });
          return;
        }
        case 'NOTE_ADD': {
          const entry = await addStudyNote(message.payload || {});
          sendResponse({ ok: Boolean(entry), note: entry });
          return;
        }
        case 'NOTE_DELETE': {
          const notes = await getNotes();
          const updated = notes.filter((n) => n.id !== message.id);
          await chrome.storage.local.set({ [STORAGE_KEYS.notes]: updated });
          await updateBadgeForNotes(updated);
          sendResponse({ ok: true, count: updated.length });
          return;
        }
        case 'NOTE_CLEAR': {
          await chrome.storage.local.set({ [STORAGE_KEYS.notes]: [] });
          await updateBadgeForNotes([]);
          sendResponse({ ok: true });
          return;
        }
        case 'OPEN_WORKSPACE': {
          const res = await openLearnCo(message.hash || '#dashboard', message.forceMode);
          sendResponse({ ok: true, ...res });
          return;
        }
        default:
          sendResponse({ ok: false, error: 'Unknown action.' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String(err?.message || err) });
    }
  })();
  return true;
});
