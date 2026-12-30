(function initLearnCoPanelApp() {
  const {
    STORAGE_KEYS,
    DEFAULT_SETTINGS,
    DEFAULT_TIMER,
    WORKSPACE_LINKS,
    formatCountdown,
    getTodayKey,
    getRemainingSeconds,
    formatRelativeTime,
    sanitizeExternalUrl,
  } = window.LearnCoShared;

  const isSidePanel = document.body.dataset.view === 'sidepanel';

  let settings = { ...DEFAULT_SETTINGS };
  let timer = { ...DEFAULT_TIMER };
  let notes = [];
  let stats = { date: getTodayKey(), focusMinutesToday: 0, sessionsToday: 0 };
  let tickInterval = null;
  let toastTimeout = null;

  const els = {
    openSidePanelBtn: document.getElementById('open-sidepanel-btn'),
    popoutAppBtn: document.getElementById('popout-app-btn'),
    openOptionsBtn: document.getElementById('open-options-btn'),
    modeButtons: Array.from(document.querySelectorAll('.mode-btn')),
    timerDisplay: document.getElementById('timer-display'),
    timerMeta: document.getElementById('timer-meta'),
    timerToggleBtn: document.getElementById('timer-toggle-btn'),
    timerResetBtn: document.getElementById('timer-reset-btn'),
    statMinutes: document.getElementById('stat-minutes'),
    statSessions: document.getElementById('stat-sessions'),
    noteInput: document.getElementById('note-input'),
    noteSaveBtn: document.getElementById('note-save-btn'),
    noteCountBadge: document.getElementById('note-count-badge'),
    noteCopyAllBtn: document.getElementById('note-copy-all-btn'),
    noteClearBtn: document.getElementById('note-clear-btn'),
    noteList: document.getElementById('note-list'),
    toast: document.getElementById('toast-msg'),
    workspaceGrid: document.getElementById('workspace-grid'),
  };

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.textContent = '';
    }, 2400);
  }

  async function send(message) {
    return chrome.runtime.sendMessage(message);
  }

  function renderTimer() {
    const remaining = getRemainingSeconds(timer);
    els.timerDisplay.textContent = formatCountdown(remaining);

    els.modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === timer.mode);
    });

    const isRunning = timer.status === 'running';
    els.timerToggleBtn.textContent = isRunning
      ? 'Pause'
      : timer.status === 'paused'
        ? 'Resume'
        : 'Start';

    const statusLabel =
      timer.status === 'running'
        ? 'Running — continues when closed'
        : timer.status === 'paused'
          ? 'Paused'
          : timer.mode === 'focus'
            ? 'Ready for deep focus'
            : 'Ready for a break';
    els.timerMeta.textContent = statusLabel;

    if (els.statMinutes) {
      els.statMinutes.textContent = `${stats.focusMinutesToday} min`;
    }
    if (els.statSessions) {
      els.statSessions.textContent = String(stats.sessionsToday);
    }

    if (isRunning && !tickInterval) {
      tickInterval = setInterval(() => {
        const rem = getRemainingSeconds(timer);
        els.timerDisplay.textContent = formatCountdown(rem);
        if (rem <= 0) {
          clearInterval(tickInterval);
          tickInterval = null;
          loadState();
        }
      }, 500);
    } else if (!isRunning && tickInterval) {
      clearInterval(tickInterval);
      tickInterval = null;
    }
  }

  function renderNotes() {
    if (els.noteCountBadge) {
      els.noteCountBadge.textContent = `${notes.length} saved`;
    }
    if (els.noteCopyAllBtn) {
      els.noteCopyAllBtn.disabled = notes.length === 0;
    }
    if (els.noteClearBtn) {
      els.noteClearBtn.disabled = notes.length === 0;
    }
    if (!els.noteList) return;

    els.noteList.textContent = '';
    const visibleNotes = isSidePanel ? notes : notes.slice(0, 3);

    if (visibleNotes.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent =
        'No notes yet. Jot one above or right-click highlighted text on any webpage.';
      els.noteList.appendChild(empty);
      return;
    }

    visibleNotes.forEach((note) => {
      const item = document.createElement('div');
      item.className = 'note-item';

      const textEl = document.createElement('p');
      textEl.className = 'note-text';
      textEl.textContent = note.text;
      item.appendChild(textEl);

      const footer = document.createElement('div');
      footer.className = 'note-footer';

      const left = document.createElement('span');
      const safeUrl = sanitizeExternalUrl(note.sourceUrl);
      if (safeUrl) {
        const link = document.createElement('a');
        link.className = 'note-source';
        link.href = safeUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = note.sourceTitle || 'Source page';
        left.appendChild(link);
      } else {
        left.textContent = formatRelativeTime(note.createdAt);
      }

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.gap = '4px';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-ghost btn-sm';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(note.text);
          showToast('Note copied to clipboard.');
        } catch {
          showToast('Clipboard blocked — select text manually.');
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-sm btn-danger-text';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        await send({ type: 'NOTE_DELETE', id: note.id });
      });

      right.appendChild(copyBtn);
      right.appendChild(delBtn);

      footer.appendChild(left);
      footer.appendChild(right);
      item.appendChild(footer);
      els.noteList.appendChild(item);
    });

    if (!isSidePanel && notes.length > 3) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'btn btn-sm';
      more.textContent = `View all ${notes.length} notes in Side Panel`;
      more.addEventListener('click', openSidePanel);
      els.noteList.appendChild(more);
    }
  }

  function renderWorkspaceLinks() {
    if (!els.workspaceGrid) return;
    els.workspaceGrid.textContent = '';
    WORKSPACE_LINKS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link-tile';
      btn.title = `${item.label} — ${item.hint}`;

      const head = document.createElement('div');
      head.className = 'link-tile-head';

      const dot = document.createElement('span');
      dot.className = 'link-dot';
      dot.style.background = item.accent;

      const label = document.createElement('span');
      label.textContent = item.label;

      head.appendChild(dot);
      head.appendChild(label);
      btn.appendChild(head);

      const hint = document.createElement('span');
      hint.className = 'link-hint';
      hint.textContent = item.hint;
      btn.appendChild(hint);

      btn.addEventListener('click', async () => {
        await send({ type: 'OPEN_WORKSPACE', hash: item.hash });
      });

      els.workspaceGrid.appendChild(btn);
    });
  }

  async function openSidePanel() {
    try {
      if (chrome.sidePanel && chrome.windows) {
        const win = await chrome.windows.getCurrent();
        if (win?.id !== undefined) {
          await chrome.sidePanel.open({ windowId: win.id });
          if (!isSidePanel) window.close();
          return;
        }
      }
      showToast('Side Panel requires Chrome 116+.');
    } catch {
      showToast('Open the Side Panel from Chrome’s toolbar.');
    }
  }

  async function loadState() {
    const data = await chrome.storage.local.get([
      STORAGE_KEYS.settings,
      STORAGE_KEYS.timer,
      STORAGE_KEYS.notes,
      STORAGE_KEYS.stats,
    ]);
    settings = { ...DEFAULT_SETTINGS, ...(data[STORAGE_KEYS.settings] || {}) };
    timer = { ...DEFAULT_TIMER, ...(data[STORAGE_KEYS.timer] || {}) };
    notes = Array.isArray(data[STORAGE_KEYS.notes]) ? data[STORAGE_KEYS.notes] : [];
    const rawStats = data[STORAGE_KEYS.stats] || {};
    stats =
      rawStats.date === getTodayKey()
        ? {
            date: rawStats.date,
            focusMinutesToday: Number(rawStats.focusMinutesToday) || 0,
            sessionsToday: Number(rawStats.sessionsToday) || 0,
          }
        : { date: getTodayKey(), focusMinutesToday: 0, sessionsToday: 0 };

    renderTimer();
    renderNotes();
  }

  // Bind controls
  if (els.openSidePanelBtn) {
    els.openSidePanelBtn.addEventListener('click', openSidePanel);
  }
  if (els.popoutAppBtn) {
    els.popoutAppBtn.addEventListener('click', async () => {
      await send({ type: 'OPEN_WORKSPACE', hash: '#dashboard', forceMode: 'window' });
    });
  }
  if (els.openOptionsBtn) {
    els.openOptionsBtn.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }

  els.modeButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.mode;
      await send({ type: 'TIMER_RESET', mode });
    });
  });

  els.timerToggleBtn.addEventListener('click', async () => {
    if (timer.status === 'running') {
      await send({ type: 'TIMER_PAUSE' });
    } else {
      await send({ type: 'TIMER_START', mode: timer.mode });
    }
  });

  els.timerResetBtn.addEventListener('click', async () => {
    await send({ type: 'TIMER_RESET', mode: timer.mode });
  });

  els.noteSaveBtn.addEventListener('click', async () => {
    const text = els.noteInput.value.trim();
    if (!text) return;
    const res = await send({
      type: 'NOTE_ADD',
      payload: { text, kind: 'note' },
    });
    if (res?.ok) {
      els.noteInput.value = '';
      showToast('Saved locally.');
    }
  });

  els.noteInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      els.noteSaveBtn.click();
    }
  });

  if (els.noteCopyAllBtn) {
    els.noteCopyAllBtn.addEventListener('click', async () => {
      if (notes.length === 0) return;
      const formatted = notes
        .map((n) => (n.sourceUrl ? `- ${n.text}\n  Source: ${n.sourceUrl}` : `- ${n.text}`))
        .join('\n\n');
      try {
        await navigator.clipboard.writeText(formatted);
        showToast(`Copied ${notes.length} note${notes.length === 1 ? '' : 's'}.`);
      } catch {
        showToast('Clipboard copy failed.');
      }
    });
  }

  if (els.noteClearBtn) {
    els.noteClearBtn.addEventListener('click', async () => {
      if (notes.length === 0) return;
      await send({ type: 'NOTE_CLEAR' });
      showToast('Cleared all notes.');
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (
      changes[STORAGE_KEYS.timer] ||
      changes[STORAGE_KEYS.notes] ||
      changes[STORAGE_KEYS.stats] ||
      changes[STORAGE_KEYS.settings]
    ) {
      loadState();
    }
  });

  renderWorkspaceLinks();
  loadState();
})();
