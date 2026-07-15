// To-Do Life Dashboard App

// =============================================================================
// StorageModule — namespaced localStorage with error handling
// =============================================================================
const StorageModule = (function () {
  // Cache the availability check result so it only probes localStorage once
  let _available = null;

  /**
   * Checks whether localStorage is available in this environment.
   * Performs the setItem/removeItem probe exactly once and caches the result.
   * @returns {boolean}
   */
  function isAvailable() {
    if (_available !== null) {
      return _available;
    }
    try {
      localStorage.setItem('__test', '1');
      localStorage.removeItem('__test');
      _available = true;
    } catch (e) {
      _available = false;
    }
    return _available;
  }

  /**
   * Retrieves and JSON-parses the value stored under `key`.
   * Returns null if the key is absent, localStorage is unavailable, or
   * the stored value cannot be parsed. Logs a console.warn on SyntaxError.
   * @param {string} key
   * @returns {*} Parsed value or null
   */
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) {
        return null;
      }
      return JSON.parse(raw);
    } catch (e) {
      if (e instanceof SyntaxError) {
        console.warn('dashboard: localStorage parse failed for key:', key);
      }
      return null;
    }
  }

  /**
   * JSON-stringifies `value` and writes it to localStorage under `key`.
   * @param {string} key
   * @param {*} value — must be JSON-serializable
   * @returns {boolean} true on success, false on failure
   */
  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Removes the entry for `key` from localStorage.
   * Silently swallows any error (e.g. storage unavailable).
   * @param {string} key
   */
  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      // no-op — caller does not need to know
    }
  }

  // Reveal minimal public API
  return Object.freeze({
    isAvailable,
    get,
    set,
    remove,
  });
})();

// =============================================================================
// ThemeModule — dark/light toggle with FOUC prevention
// =============================================================================
const ThemeModule = (function () {
  const STORAGE_KEY = 'dashboard:theme';
  const TOGGLE_BTN_ID = 'theme-toggle';

  /**
   * Returns the icon character for the given theme.
   * 🌙 when light (indicating clicking will switch to dark)
   * ☀️ when dark (indicating clicking will switch to light)
   * @param {string} theme — 'light' | 'dark'
   * @returns {string}
   */
  function _iconForTheme(theme) {
    return theme === 'dark' ? '☀️' : '🌙';
  }

  /**
   * Applies the given theme by setting `data-theme` on <html>,
   * then syncs the toggle button's aria-pressed and icon.
   * @param {string} theme — 'light' | 'dark'
   */
  function _applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById(TOGGLE_BTN_ID);
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      btn.textContent = _iconForTheme(theme);
    }
  }

  /**
   * Reads the persisted theme from StorageModule, falls back to
   * prefers-color-scheme, then applies the resolved theme and wires
   * the click listener on #theme-toggle.
   */
  function init() {
    // 1. Resolve initial theme
    let theme = StorageModule.get(STORAGE_KEY);
    if (theme !== 'light' && theme !== 'dark') {
      // No valid persisted value — fall back to system preference
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }

    // 2. Apply theme and sync button state
    _applyTheme(theme);

    // 3. Wire click listener
    const btn = document.getElementById(TOGGLE_BTN_ID);
    if (btn) {
      btn.addEventListener('click', toggle);
    }
  }

  /**
   * Flips the active theme between 'light' and 'dark', persists the new
   * value via StorageModule, and updates the button state.
   */
  function toggle() {
    const current = getTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    StorageModule.set(STORAGE_KEY, next);
    _applyTheme(next);
  }

  /**
   * Returns the current value of the `data-theme` attribute on <html>.
   * @returns {'light'|'dark'|string}
   */
  function getTheme() {
    return document.documentElement.getAttribute('data-theme');
  }

  // Reveal minimal public API
  return Object.freeze({
    init,
    toggle,
    getTheme,
  });
})();

// =============================================================================
// ClockModule — live clock, date, and contextual greeting
// =============================================================================
const ClockModule = (function () {
  const NAME_KEY = 'dashboard:name';

  // Day and month name arrays for manual date formatting
  const DAY_NAMES = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday',
    'Thursday', 'Friday', 'Saturday'
  ];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  /**
   * Returns the contextual greeting string for the given local hour (0–23).
   * Hour ranges:
   *   0–4   → "Good Night"
   *   5–11  → "Good Morning"
   *   12–17 → "Good Afternoon"
   *   18–20 → "Good Evening"
   *   21–23 → "Good Night"
   * @param {number} hour — integer in [0, 23]
   * @returns {string}
   */
  function getGreeting(hour) {
    if (hour >= 5 && hour <= 11) {
      return 'Good Morning';
    } else if (hour >= 12 && hour <= 17) {
      return 'Good Afternoon';
    } else if (hour >= 18 && hour <= 20) {
      return 'Good Evening';
    } else {
      // covers 0–4 and 21–23
      return 'Good Night';
    }
  }

  /**
   * Zero-pads a number to at least 2 digits.
   * @param {number} n
   * @returns {string}
   */
  function _pad2(n) {
    return String(n).padStart(2, '0');
  }

  /**
   * Formats a Date as "HH:MM:SS" in 24-hour format with zero-padding.
   * @param {Date} date
   * @returns {string}
   */
  function _formatTime(date) {
    return _pad2(date.getHours()) + ':' + _pad2(date.getMinutes()) + ':' + _pad2(date.getSeconds());
  }

  /**
   * Formats a Date as "Weekday, Month DD, YYYY"
   * e.g. "Wednesday, July 15, 2026"
   * @param {Date} date
   * @returns {string}
   */
  function _formatDate(date) {
    const dayName = DAY_NAMES[date.getDay()];
    const monthName = MONTH_NAMES[date.getMonth()];
    const day = date.getDate(); // no leading zero
    const year = date.getFullYear();
    return dayName + ', ' + monthName + ' ' + day + ', ' + year;
  }

  /**
   * Performs a single clock tick: reads the current time, formats it,
   * computes the greeting, and writes to the DOM.
   * Wrapped in try/catch — on failure writes fallback strings.
   * @param {string} name — the user's name (may be empty)
   */
  function _tick(name) {
    const timeEl = document.getElementById('time-display');
    const dateEl = document.getElementById('date-display');
    const greetingEl = document.getElementById('greeting');

    try {
      const now = new Date();
      const timeStr = _formatTime(now);
      const dateStr = _formatDate(now);
      const baseGreeting = getGreeting(now.getHours());
      const greetingStr = name ? baseGreeting + ', ' + name : baseGreeting;

      if (timeEl) timeEl.textContent = timeStr;
      if (dateEl) dateEl.textContent = dateStr;
      if (greetingEl) greetingEl.textContent = greetingStr;
    } catch (e) {
      if (timeEl) timeEl.textContent = '--:--:--';
      if (dateEl) dateEl.textContent = 'Date unavailable';
      console.warn('dashboard: ClockModule tick error', e);
    }
  }

  /**
   * Initialises the clock:
   *   1. Reads the user's name from StorageModule.
   *   2. Runs an immediate tick so the display is populated right away.
   *   3. Starts a 1000 ms interval for subsequent ticks.
   */
  function init() {
    const name = StorageModule.get(NAME_KEY) || '';

    // Run immediately so there's no 1-second blank on load
    _tick(name);

    // Then keep ticking every second
    setInterval(function () {
      _tick(name);
    }, 1000);
  }

  // Reveal public API
  return Object.freeze({
    init,
    getGreeting,
  });
})();

// =============================================================================
// TimerModule — Pomodoro-style countdown with drift compensation
// =============================================================================
const TimerModule = (function () {
  const STORAGE_KEY = 'dashboard:timer_duration';

  // ---------------------------------------------------------------------------
  // Internal state
  // ---------------------------------------------------------------------------
  let state = 'STOPPED';          // 'STOPPED' | 'RUNNING' | 'PAUSED'
  let configuredDuration = 25;    // minutes, read from storage on init
  let remaining = 25 * 60;        // seconds currently remaining
  let targetTime = 0;             // absolute Date.now() ms when remaining reaches 0
  let intervalId = null;          // handle returned by setInterval

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * Zero-pads a number to 2 digits.
   * @param {number} n
   * @returns {string}
   */
  function _pad2(n) {
    return String(Math.floor(n)).padStart(2, '0');
  }

  /**
   * Formats a duration in seconds as "MM:SS".
   * Public so that tests can call it directly via formatMMSS().
   * @param {number} seconds — non-negative integer
   * @returns {string} e.g. "25:00", "04:07", "00:00"
   */
  function formatMMSS(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return _pad2(mins) + ':' + _pad2(secs);
  }

  /**
   * Writes the current remaining seconds to #timer-display.
   */
  function _updateDisplay() {
    const el = document.getElementById('timer-display');
    if (el) {
      el.textContent = formatMMSS(remaining);
    }
  }

  /**
   * Plays a short 880 Hz sine-wave beep via the Web Audio API.
   * Wrapped in try/catch — failure is silently swallowed.
   */
  function _playBeep() {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 880;
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1); // 100 ms
    } catch (e) {
      // Web Audio not available — skip beep silently
      console.warn('dashboard: TimerModule audio beep failed', e);
    }
  }

  /**
   * Called every ~1000 ms while the timer is RUNNING.
   * Recalculates remaining from the absolute targetTime to avoid drift.
   * Completes the session when remaining reaches 0.
   */
  function _tick() {
    remaining = Math.ceil((targetTime - Date.now()) / 1000);

    if (remaining <= 0) {
      // Session complete
      remaining = 0;
      _updateDisplay();
      clearInterval(intervalId);
      intervalId = null;
      state = 'STOPPED';
      alert('Focus session complete!');
      _playBeep();
    } else {
      _updateDisplay();
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Initialises the TimerModule:
   *  1. Reads configured duration from StorageModule (default 25 minutes).
   *  2. Sets remaining to configuredDuration * 60.
   *  3. Renders the initial display.
   *  4. Wires click listeners for Start / Stop / Reset buttons.
   *  5. Wires the "Set" button + duration input for custom duration.
   */
  function init() {
    const stored = StorageModule.get(STORAGE_KEY);
    const parsed = parseInt(stored, 10);
    configuredDuration = (Number.isFinite(parsed) && parsed >= 1 && parsed <= 60)
      ? parsed
      : 25;

    remaining = configuredDuration * 60;
    state = 'STOPPED';
    _updateDisplay();

    // Sync the duration input to the stored/default value
    const durationInput = document.getElementById('timer-duration');
    if (durationInput) {
      durationInput.value = configuredDuration;
    }

    // Wire control buttons
    const startBtn = document.getElementById('timer-start');
    const stopBtn  = document.getElementById('timer-stop');
    const resetBtn = document.getElementById('timer-reset');

    if (startBtn) startBtn.addEventListener('click', start);
    if (stopBtn)  stopBtn.addEventListener('click', stop);
    if (resetBtn) resetBtn.addEventListener('click', reset);

    // Wire Set-duration button
    const setBtn = document.getElementById('timer-set-duration');
    if (setBtn) {
      setBtn.addEventListener('click', function () {
        const input = document.getElementById('timer-duration');
        if (!input) return;

        const val = parseInt(input.value, 10);
        if (!Number.isFinite(val) || val < 1 || val > 60) {
          // Restore previous valid value and ignore
          input.value = configuredDuration;
          return;
        }

        configuredDuration = val;
        StorageModule.set(STORAGE_KEY, configuredDuration);

        // Only apply immediately when the timer is not running
        if (state !== 'RUNNING') {
          remaining = configuredDuration * 60;
          _updateDisplay();
        }
      });
    }
  }

  /**
   * Starts (or resumes) the countdown.
   * STOPPED → RUNNING, PAUSED → RUNNING.
   * No-op if already RUNNING.
   */
  function start() {
    if (state === 'RUNNING') return;

    // Recalculate absolute target from current remaining
    targetTime = Date.now() + remaining * 1000;
    intervalId = setInterval(_tick, 1000);
    state = 'RUNNING';
  }

  /**
   * Pauses the countdown.
   * RUNNING → PAUSED.
   * No-op if STOPPED or PAUSED.
   */
  function stop() {
    if (state !== 'RUNNING') return;

    clearInterval(intervalId);
    intervalId = null;
    state = 'PAUSED';
  }

  /**
   * Resets the timer to the configured duration and transitions to STOPPED.
   * Clears any active interval regardless of current state.
   */
  function reset() {
    clearInterval(intervalId);
    intervalId = null;
    remaining = configuredDuration * 60;
    state = 'STOPPED';
    _updateDisplay();
  }

  /**
   * Returns the current state string.
   * Exposed for property-based tests.
   * @returns {'STOPPED'|'RUNNING'|'PAUSED'}
   */
  function getState() {
    return state;
  }

  /**
   * Returns the current remaining seconds.
   * Exposed for property-based tests.
   * @returns {number}
   */
  function getRemaining() {
    return remaining;
  }

  // Reveal public API
  return Object.freeze({
    init,
    start,
    stop,
    reset,
    getState,
    getRemaining,
    formatMMSS,
  });
})();

// =============================================================================
// generateId — shared ID generator used by TaskModule and LinkModule
// =============================================================================
/**
 * Generates a unique string identifier.
 * Prefers crypto.randomUUID() when available; falls back to a
 * Date.now() + Math.random() composite for older browsers / file:// quirks.
 * @returns {string}
 */
function generateId() {
  try {
    return crypto.randomUUID();
  } catch (e) {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
}

// =============================================================================
// TaskModule — CRUD task list with validation, dedup, sort, and persistence
// =============================================================================
const TaskModule = (function () {
  const STORAGE_KEY = 'dashboard:tasks';

  // ---------------------------------------------------------------------------
  // Internal state
  // ---------------------------------------------------------------------------
  /** @type {Array<{id:string, description:string, completed:boolean, createdAt:number}>} */
  let tasks = [];
  let sortEnabled = false;
  let dedupEnabled = false;

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * Persists the current in-memory task array to localStorage via StorageModule.
   * Logs a console warning if the write fails (banner handled by App orchestrator).
   */
  function _persist() {
    const ok = StorageModule.set(STORAGE_KEY, tasks);
    if (!ok) {
      console.warn('dashboard: TaskModule failed to persist tasks to localStorage');
    }
  }

  /**
   * Validates a task description.
   * - Trims the value first.
   * - Rejects if trimmed length is 0 (empty / whitespace-only).
   * - Rejects if trimmed length exceeds 250 characters.
   * @param {string} description
   * @returns {{ ok: true, trimmed: string } | { ok: false, error: string }}
   */
  function _validate(description) {
    const trimmed = (description || '').trim();
    if (trimmed.length === 0) {
      return { ok: false, error: 'Task description is required.' };
    }
    if (trimmed.length > 250) {
      return { ok: false, error: 'Task description must be 250 characters or fewer.' };
    }
    return { ok: true, trimmed };
  }

  /**
   * Checks whether a trimmed description already exists in the task list
   * (case-insensitive comparison).
   * @param {string} trimmed — already-trimmed description to look up
   * @param {string|null} excludeId — task id to skip during edit (null for add)
   * @returns {boolean} true if a duplicate exists
   */
  function _isDuplicate(trimmed, excludeId) {
    const lower = trimmed.toLowerCase();
    return tasks.some(function (t) {
      return t.id !== excludeId && t.description.toLowerCase() === lower;
    });
  }

  /**
   * Returns a sorted copy of the task array when sort is enabled:
   *   incomplete tasks first (ascending createdAt), then completed (ascending createdAt).
   * Returns the original array reference when sort is disabled (insertion order).
   * @returns {Array}
   */
  function _getSortedTasks() {
    if (!sortEnabled) {
      return tasks;
    }
    const incomplete = tasks.filter(function (t) { return !t.completed; })
      .sort(function (a, b) { return a.createdAt - b.createdAt; });
    const completed = tasks.filter(function (t) { return t.completed; })
      .sort(function (a, b) { return a.createdAt - b.createdAt; });
    return incomplete.concat(completed);
  }

  /**
   * Renders the task list to the #task-list <ul> element.
   * Creates one <li> per task with:
   *   - A toggle checkbox (marks complete/incomplete)
   *   - A <span> for the description (struck through if completed)
   *   - An edit button that reveals an inline edit field
   *   - An inline edit <input> (hidden by default)
   *   - A save button (hidden by default)
   *   - A cancel button (hidden by default)
   *   - A delete button
   */
  function _render() {
    const list = document.getElementById('task-list');
    if (!list) return;

    list.innerHTML = '';

    const sorted = _getSortedTasks();

    sorted.forEach(function (task) {
      const li = document.createElement('li');
      li.dataset.id = task.id;
      li.className = 'task-item' + (task.completed ? ' task-item--completed' : '');

      // --- Toggle checkbox ---
      const toggleBtn = document.createElement('input');
      toggleBtn.type = 'checkbox';
      toggleBtn.checked = task.completed;
      toggleBtn.setAttribute('aria-label', task.completed ? 'Mark incomplete' : 'Mark complete');
      toggleBtn.addEventListener('change', function () {
        toggleTask(task.id);
      });

      // --- Description span ---
      const descSpan = document.createElement('span');
      descSpan.className = 'task-description';
      descSpan.textContent = task.description;
      if (task.completed) {
        descSpan.style.textDecoration = 'line-through';
        descSpan.style.opacity = '0.6';
      }

      // --- Inline edit input (hidden by default) ---
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'task-edit-input';
      editInput.value = task.description;
      editInput.maxLength = 250;
      editInput.setAttribute('aria-label', 'Edit task description');
      editInput.style.display = 'none';

      // --- Edit button ---
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'task-edit-btn';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute('aria-label', 'Edit task: ' + task.description);
      editBtn.addEventListener('click', function () {
        // Show edit mode
        descSpan.style.display = 'none';
        editBtn.style.display = 'none';
        editInput.style.display = '';
        saveBtn.style.display = '';
        cancelBtn.style.display = '';
        editInput.focus();
        editInput.select();
      });

      // --- Save button (hidden by default) ---
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'task-save-btn';
      saveBtn.textContent = 'Save';
      saveBtn.setAttribute('aria-label', 'Save edit');
      saveBtn.style.display = 'none';
      saveBtn.addEventListener('click', function () {
        const result = editTask(task.id, editInput.value);
        if (!result.ok) {
          // Show inline error (reuse the form error element for brevity)
          const errEl = document.getElementById('task-form-error');
          if (errEl) {
            errEl.textContent = result.error;
          }
          editInput.focus();
        }
        // On success _render() re-creates the list; nothing else needed here.
      });

      // --- Cancel button (hidden by default) ---
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'task-cancel-btn';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.setAttribute('aria-label', 'Cancel edit');
      cancelBtn.style.display = 'none';
      cancelBtn.addEventListener('click', function () {
        // Restore view mode without saving
        editInput.value = task.description;
        descSpan.style.display = '';
        editBtn.style.display = '';
        editInput.style.display = 'none';
        saveBtn.style.display = 'none';
        cancelBtn.style.display = 'none';
      });

      // --- Delete button ---
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'task-delete-btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', 'Delete task: ' + task.description);
      deleteBtn.addEventListener('click', function () {
        deleteTask(task.id);
      });

      // Assemble the list item
      li.appendChild(toggleBtn);
      li.appendChild(descSpan);
      li.appendChild(editInput);
      li.appendChild(editBtn);
      li.appendChild(saveBtn);
      li.appendChild(cancelBtn);
      li.appendChild(deleteBtn);

      list.appendChild(li);
    });
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Initialises TaskModule:
   *  1. Loads tasks from StorageModule (defaults to []).
   *  2. Renders the task list.
   *  3. Wires #task-form submit, #task-sort-toggle, and #task-dedup-toggle.
   */
  function init() {
    const stored = StorageModule.get(STORAGE_KEY);
    if (Array.isArray(stored)) {
      tasks = stored;
    } else {
      if (stored !== null) {
        console.warn('dashboard: TaskModule found corrupt task data; resetting to []');
      }
      tasks = [];
    }

    _render();

    // Wire task submission form
    const form = document.getElementById('task-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();

        // Clear any previous error
        const errEl = document.getElementById('task-form-error');
        if (errEl) errEl.textContent = '';

        const input = document.getElementById('task-input');
        const description = input ? input.value : '';
        const result = addTask(description);

        if (!result.ok) {
          if (errEl) errEl.textContent = result.error;
        } else {
          // Clear the input on success
          if (input) input.value = '';
        }
      });
    }

    // Wire sort toggle
    const sortToggle = document.getElementById('task-sort-toggle');
    if (sortToggle) {
      sortToggle.checked = sortEnabled;
      sortToggle.addEventListener('change', function () {
        sortEnabled = sortToggle.checked;
        _render();
      });
    }

    // Wire dedup toggle
    const dedupToggle = document.getElementById('task-dedup-toggle');
    if (dedupToggle) {
      dedupToggle.checked = dedupEnabled;
      dedupToggle.addEventListener('change', function () {
        dedupEnabled = dedupToggle.checked;
      });
    }
  }

  /**
   * Adds a new task.
   * Validates the description (trim, non-empty, ≤250 chars).
   * If dedup is enabled, rejects case-insensitive duplicates.
   * On success, pushes the task, persists, and re-renders.
   * @param {string} description
   * @returns {{ ok: true } | { ok: false, error: string }}
   */
  function addTask(description) {
    const validation = _validate(description);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    const trimmed = validation.trimmed;

    if (dedupEnabled && _isDuplicate(trimmed, null)) {
      return { ok: false, error: 'A task with that description already exists.' };
    }

    const task = {
      id: generateId(),
      description: trimmed,
      completed: false,
      createdAt: Date.now(),
    };

    tasks.push(task);
    _persist();
    _render();

    return { ok: true };
  }

  /**
   * Edits the description of an existing task by id.
   * Applies the same validation as addTask.
   * If dedup is enabled, rejects duplicates (excluding the task being edited).
   * On success, updates in-memory, persists, and re-renders.
   * @param {string} id
   * @param {string} description
   * @returns {{ ok: true } | { ok: false, error: string }}
   */
  function editTask(id, description) {
    const validation = _validate(description);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    const trimmed = validation.trimmed;

    if (dedupEnabled && _isDuplicate(trimmed, id)) {
      return { ok: false, error: 'A task with that description already exists.' };
    }

    const index = tasks.findIndex(function (t) { return t.id === id; });
    if (index === -1) {
      return { ok: false, error: 'Task not found.' };
    }

    tasks[index] = Object.assign({}, tasks[index], { description: trimmed });
    _persist();
    _render();

    return { ok: true };
  }

  /**
   * Toggles the `completed` field of a task by id.
   * Persists and re-renders on success.
   * @param {string} id
   */
  function toggleTask(id) {
    const index = tasks.findIndex(function (t) { return t.id === id; });
    if (index === -1) return;

    tasks[index] = Object.assign({}, tasks[index], {
      completed: !tasks[index].completed,
    });
    _persist();
    _render();
  }

  /**
   * Removes a task from the list by id.
   * Persists and re-renders on success.
   * @param {string} id
   */
  function deleteTask(id) {
    tasks = tasks.filter(function (t) { return t.id !== id; });
    _persist();
    _render();
  }

  /**
   * Returns a shallow copy of the in-memory task array.
   * Callers should not mutate the returned objects.
   * @returns {Array}
   */
  function getTasks() {
    return tasks.slice();
  }

  // Reveal public API
  return Object.freeze({
    init,
    addTask,
    editTask,
    toggleTask,
    deleteTask,
    getTasks,
  });
})();

// =============================================================================
// LinkModule — quick-access link list with validation and persistence
// =============================================================================
const LinkModule = (function () {
  const STORAGE_KEY = 'dashboard:links';
  const MAX_LINKS = 20;

  let links = [];

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  function _persist() {
    const ok = StorageModule.set(STORAGE_KEY, links);
    if (!ok) {
      const warn = document.getElementById('link-storage-warning');
      if (warn) {
        warn.textContent = 'Warning: changes could not be saved to localStorage.';
        warn.hidden = false;
      }
    }
  }

  function _render() {
    const list = document.getElementById('links-list');
    if (!list) return;

    // Clear existing items
    list.innerHTML = '';

    links.forEach(function (link) {
      const item = document.createElement('div');
      item.setAttribute('role', 'listitem');

      const anchor = document.createElement('a');
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = link.label;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.textContent = '\u00D7';
      deleteBtn.setAttribute('aria-label', 'Delete link: ' + link.label);
      deleteBtn.addEventListener('click', function () {
        deleteLink(link.id);
      });

      item.appendChild(anchor);
      item.appendChild(deleteBtn);
      list.appendChild(item);
    });

    // Toggle add-button / max message based on count
    const addBtn = document.getElementById('link-add-btn');
    const maxMsg = document.getElementById('link-max-msg');

    if (links.length >= MAX_LINKS) {
      if (addBtn) addBtn.disabled = true;
      if (maxMsg) maxMsg.hidden = false;
    } else {
      if (addBtn) addBtn.disabled = false;
      if (maxMsg) maxMsg.hidden = true;
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  function init() {
    // Load persisted links
    const stored = StorageModule.get(STORAGE_KEY);
    if (stored === null || stored === undefined) {
      links = [];
    } else if (Array.isArray(stored)) {
      links = stored;
    } else {
      console.warn('LinkModule: corrupt data in', STORAGE_KEY, '— resetting.');
      links = [];
    }

    _render();

    // Enforce limit on initial load
    if (links.length >= MAX_LINKS) {
      const addBtn = document.getElementById('link-add-btn');
      const maxMsg = document.getElementById('link-max-msg');
      if (addBtn) addBtn.disabled = true;
      if (maxMsg) maxMsg.hidden = false;
    }

    // Wire form submit
    const form = document.getElementById('link-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();

        const labelInput = document.getElementById('link-label-input');
        const urlInput = document.getElementById('link-url-input');
        const errorEl = document.getElementById('link-form-error');

        const result = addLink(
          labelInput ? labelInput.value : '',
          urlInput ? urlInput.value : ''
        );

        if (!result.ok) {
          if (errorEl) {
            errorEl.textContent = result.error;
            errorEl.setAttribute('role', 'alert');
          }
          // Preserve field values on error — no clearing
        } else {
          if (labelInput) labelInput.value = '';
          if (urlInput) urlInput.value = '';
          if (errorEl) errorEl.textContent = '';
        }
      });
    }
  }

  function addLink(label, url) {
    const trimmedLabel = (label || '').trim();
    const trimmedUrl = (url || '').trim();

    if (!trimmedLabel) {
      return { ok: false, error: 'Label is required.' };
    }
    if (trimmedLabel.length > 50) {
      return { ok: false, error: 'Label must be 50 characters or fewer.' };
    }
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      return { ok: false, error: 'URL must start with http:// or https://.' };
    }
    if (links.length >= MAX_LINKS) {
      return { ok: false, error: 'Maximum of ' + MAX_LINKS + ' links reached.' };
    }

    links.push({ id: generateId(), label: trimmedLabel, url: trimmedUrl });
    _persist();
    _render();
    return { ok: true };
  }

  function deleteLink(id) {
    links = links.filter(function (link) { return link.id !== id; });
    _persist();
    _render();

    // Re-enable add button if now below limit
    if (links.length < MAX_LINKS) {
      const addBtn = document.getElementById('link-add-btn');
      if (addBtn) addBtn.disabled = false;
      const maxMsg = document.getElementById('link-max-msg');
      if (maxMsg) maxMsg.hidden = true;
    }
  }

  function getLinks() {
    return links.slice();
  }

  // Reveal public API
  return Object.freeze({
    init,
    addLink,
    deleteLink,
    getLinks,
  });
})();

// =============================================================================
// App — top-level orchestrator
// =============================================================================
const App = (function () {
  function init() {
    if (!StorageModule.isAvailable()) {
      const banner = document.createElement('div');
      banner.id = 'storage-unavailable-banner';
      banner.setAttribute('role', 'alert');
      banner.style.cssText =
        'background:#c00;color:#fff;padding:8px 16px;text-align:center;font-weight:bold;';
      banner.textContent =
        'Warning: localStorage is unavailable. Your data will not be saved this session.';
      document.body.insertBefore(banner, document.body.firstChild);
    }

    ThemeModule.init();
    ClockModule.init();
    TimerModule.init();
    TaskModule.init();
    LinkModule.init();
  }

  return Object.freeze({ init });
})();

document.addEventListener('DOMContentLoaded', function () {
  try {
    App.init();
  } catch (e) {
    console.error('dashboard: App.init() failed:', e);
  }
});
