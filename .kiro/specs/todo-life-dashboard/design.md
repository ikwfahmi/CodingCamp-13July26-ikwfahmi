# Design Document: To-Do Life Dashboard

## Overview

The To-Do Life Dashboard is a single-page, client-side web application that serves as a personal productivity homepage. It is built with plain HTML, CSS, and Vanilla JavaScript — no frameworks, no build tools, no server. All state is held in memory during a session and persisted exclusively to the browser `localStorage` API.

The application is delivered as three files:

```
index.html          — single HTML entry point
css/style.css       — all styles, theming via CSS custom properties
js/app.js           — all application logic in one file
```

The UI is divided into five functional widgets that compose a dashboard layout:
1. **Clock & Date** — live HH:MM:SS clock + contextual greeting
2. **Focus Timer** — Pomodoro-style countdown with Start/Stop/Reset
3. **Task List** — add/edit/complete/delete tasks with optional sort & duplicate guard
4. **Quick Links** — user-defined URL shortcuts that open in new tabs
5. **Theme Toggle** — persisted light/dark mode with `prefers-color-scheme` fallback

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                    index.html                        │
│  ┌──────────────────────────────────────────────┐   │
│  │               Browser DOM                    │   │
│  │  ┌──────────┐  ┌──────────┐  ┌───────────┐  │   │
│  │  │  Clock   │  │  Timer   │  │  Tasks    │  │   │
│  │  │ Widget   │  │ Widget   │  │  Widget   │  │   │
│  │  └──────────┘  └──────────┘  └───────────┘  │   │
│  │  ┌──────────┐  ┌──────────┐                  │   │
│  │  │  Links   │  │  Theme   │                  │   │
│  │  │ Widget   │  │ Toggle   │                  │   │
│  │  └──────────┘  └──────────┘                  │   │
│  └──────────────────────────────────────────────┘   │
│                        │                            │
│               js/app.js (modules)                   │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────────┐   │
│  │Storage │ │ Clock  │ │ Timer  │ │  Tasks     │   │
│  │Module  │ │Module  │ │Module  │ │  Module    │   │
│  └────────┘ └────────┘ └────────┘ └────────────┘   │
│  ┌────────┐ ┌────────┐ ┌────────────────────────┐  │
│  │ Links  │ │ Theme  │ │   App Init / Orchestr. │  │
│  │Module  │ │Module  │ └────────────────────────┘  │
│  └────────┘ └────────┘                              │
│                        │                            │
│              localStorage (browser API)             │
└─────────────────────────────────────────────────────┘
```

### Design Principles

- **Revealing Module Pattern** — each feature area is an IIFE that exposes a minimal public API, preventing global namespace pollution.
- **Storage-first initialisation** — all persisted values are read from `localStorage` before any DOM interaction is accepted, eliminating flash-of-wrong-content.
- **Theme applied before render** — a `<script>` block in `<head>` reads the theme key from `localStorage` and sets the `data-theme` attribute on `<html>` before the browser paints, avoiding FOUC.
- **Single source of truth** — each module owns its in-memory state and writes to `localStorage` on every mutation; no cross-module state sharing.
- **Graceful degradation** — every API call (`localStorage`, `setInterval`, `AudioContext`) is wrapped in try/catch and falls back to a no-op with a console warning or user-visible message.

---

## Components and Interfaces

### File Structure

```
/
├── index.html
├── css/
│   └── style.css
└── js/
    └── app.js
```

### HTML Layout (`index.html`)

```html
<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Life Dashboard</title>
  <!-- FOUC prevention: applied synchronously before render -->
  <script>
    (function() {
      try {
        var t = localStorage.getItem('dashboard:theme');
        if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches)) {
          document.documentElement.setAttribute('data-theme', 'dark');
        }
      } catch(e) {}
    })();
  </script>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <header class="dashboard-header">
    <section id="clock-widget" aria-label="Clock and greeting">
      <div id="greeting"></div>
      <div id="time-display" aria-live="off"></div>
      <div id="date-display"></div>
    </section>
    <div class="header-controls">
      <button id="theme-toggle" aria-label="Toggle theme" aria-pressed="false">🌙</button>
    </div>
  </header>

  <main class="dashboard-grid">
    <!-- Focus Timer -->
    <section id="timer-widget" class="widget" aria-label="Focus timer">
      <h2>Focus Timer</h2>
      <div id="timer-display" aria-live="polite">25:00</div>
      <div class="timer-controls">
        <button id="timer-start">Start</button>
        <button id="timer-stop">Stop</button>
        <button id="timer-reset">Reset</button>
      </div>
      <div class="timer-config">
        <label for="timer-duration">Duration (min):
          <input id="timer-duration" type="number" min="1" max="60" value="25" />
        </label>
        <button id="timer-set-duration">Set</button>
      </div>
    </section>

    <!-- Task List -->
    <section id="tasks-widget" class="widget" aria-label="Task list">
      <h2>Tasks</h2>
      <form id="task-form" novalidate>
        <input id="task-input" type="text" maxlength="250"
               placeholder="New task…" aria-label="Task description" />
        <button type="submit">Add</button>
      </form>
      <div id="task-form-error" role="alert" aria-live="polite"></div>
      <div class="task-controls">
        <label>
          <input id="task-sort-toggle" type="checkbox" />
          Sort (incomplete first)
        </label>
        <label>
          <input id="task-dedup-toggle" type="checkbox" />
          Prevent duplicates
        </label>
      </div>
      <ul id="task-list" aria-label="Tasks"></ul>
    </section>

    <!-- Quick Links -->
    <section id="links-widget" class="widget" aria-label="Quick links">
      <h2>Quick Links</h2>
      <form id="link-form" novalidate>
        <input id="link-label-input" type="text" maxlength="50"
               placeholder="Label" aria-label="Link label" />
        <input id="link-url-input" type="url"
               placeholder="https://…" aria-label="Link URL" />
        <button type="submit" id="link-add-btn">Add</button>
      </form>
      <div id="link-form-error" role="alert" aria-live="polite"></div>
      <div id="link-max-msg" hidden>Maximum 20 links reached.</div>
      <div id="links-list" role="list" aria-label="Quick links"></div>
    </section>
  </main>

  <script src="js/app.js"></script>
</body>
</html>
```

### JavaScript Module Structure (`js/app.js`)

The file uses the Revealing Module Pattern. Each module is an IIFE assigned to a constant, producing a frozen public API object. An `App` orchestrator at the bottom calls `init()` on each module in dependency order.

```
StorageModule     — namespaced localStorage read/write/remove
ClockModule       — setInterval-driven clock + greeting
TimerModule       — state machine + countdown logic + audio
TaskModule        — CRUD, validation, sort, dedup, persistence
LinkModule        — CRUD, validation, max-cap, persistence
ThemeModule       — toggle, persistence, prefers-color-scheme
App               — DOMContentLoaded init orchestrator
```

#### Public interfaces (abbreviated)

```js
// StorageModule
StorageModule.get(key)              // → parsed value or null
StorageModule.set(key, value)       // → boolean (success)
StorageModule.remove(key)           // → void

// ClockModule
ClockModule.init()                  // starts setInterval, wires greeting

// TimerModule
TimerModule.init()                  // restores config, wires controls
TimerModule.start()                 // STOPPED|PAUSED → RUNNING
TimerModule.stop()                  // RUNNING → PAUSED
TimerModule.reset()                 // any → STOPPED, restore configured duration

// TaskModule
TaskModule.init()                   // loads tasks, renders list
TaskModule.addTask(description)     // → { ok, error }
TaskModule.editTask(id, description)// → { ok, error }
TaskModule.toggleTask(id)           // toggles completed
TaskModule.deleteTask(id)           // removes task
TaskModule.getTasks()               // → Task[]

// LinkModule
LinkModule.init()                   // loads links, renders panel
LinkModule.addLink(label, url)      // → { ok, error }
LinkModule.deleteLink(id)           // removes link

// ThemeModule
ThemeModule.init()                  // applies persisted or system theme, wires toggle
ThemeModule.toggle()                // flips theme, persists
ThemeModule.getTheme()              // → 'light' | 'dark'
```

### CSS Architecture (`css/style.css`)

```css
/* 1. CSS Custom Properties (Design Tokens) */
:root[data-theme="light"] { --bg: #f5f5f5; --surface: #fff; --text: #111; … }
:root[data-theme="dark"]  { --bg: #111;    --surface: #1e1e1e; --text: #f5f5f5; … }

/* 2. Reset & Base */
/* 3. Layout — dashboard-header + dashboard-grid (CSS Grid / Flexbox) */
/* 4. Widget card styles */
/* 5. Clock & Greeting */
/* 6. Timer */
/* 7. Task List */
/* 8. Quick Links */
/* 9. Buttons & Form elements */
/* 10. Validation / error messages */
/* 11. Responsive breakpoints */
/* 12. Animations / transitions */
```

Key layout decisions:
- `dashboard-grid` uses `CSS Grid` with `auto-fill` columns so widgets wrap naturally on smaller screens.
- Theme switching is purely a `data-theme` attribute swap on `<html>` — no class toggling, no style recalculation beyond CSS variable re-evaluation.
- Transitions on `background-color` and `color` (≤150 ms) give a smooth but imperceptible theme switch.

---

## Data Models

### localStorage Key Schema

All keys are namespaced under the prefix `dashboard:` to avoid collisions with other applications using the same origin.

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `dashboard:theme` | `'light' \| 'dark'` | system or `'light'` | Active theme |
| `dashboard:name` | `string` | `''` | Custom name for greeting |
| `dashboard:timer_duration` | `number` (1–60) | `25` | Pomodoro session length in minutes |
| `dashboard:tasks` | `Task[]` (JSON) | `[]` | All task objects |
| `dashboard:links` | `Link[]` (JSON) | `[]` | All quick link objects |

### Task Object

```ts
interface Task {
  id: string;          // crypto.randomUUID() or Date.now().toString(36) fallback
  description: string; // 1–250 characters, trimmed
  completed: boolean;  // false on creation
  createdAt: number;   // Date.now() timestamp, used for insertion-order sort
}
```

### Link Object

```ts
interface Link {
  id: string;    // crypto.randomUUID() or Date.now().toString(36) fallback
  label: string; // 1–50 characters, trimmed
  url: string;   // must start with 'http://' or 'https://'
}
```

### Timer State Machine

The timer has exactly three states with the following transitions:

```
          ┌───────────────────────────────────────────┐
          │                                           │
          ▼                                           │
      STOPPED ──── start() ────► RUNNING ──── stop() ──► PAUSED
          ▲                         │                     │
          │                         │ countdown           │
          │                    reaches 0:00               │
          │                         │                     │
          └─── reset() ─────────────┘         start() ───┘
                   (from any state)
```

State descriptions:
- **STOPPED**: Timer shows configured duration. `start()` begins countdown. `stop()` is a no-op. `reset()` restores duration (no-op if already at configured duration).
- **RUNNING**: Timer ticks down 1 second per real second via `setInterval`. `start()` is a no-op. `stop()` pauses, retaining remaining time. `reset()` clears interval and returns to STOPPED.
- **PAUSED**: Timer shows remaining time (frozen). `start()` resumes countdown. `stop()` is a no-op. `reset()` returns to STOPPED.

On countdown reaching 00:00:
1. Clear `setInterval`
2. Transition to STOPPED
3. Show browser `alert()` notification
4. Play Web Audio API beep (100 ms sine wave at 880 Hz)

### Greeting Time Ranges

| Hour range (local) | Greeting |
|--------------------|----------|
| 00:00–04:59 | Good Night |
| 05:00–11:59 | Good Morning |
| 12:00–17:59 | Good Afternoon |
| 18:00–20:59 | Good Evening |
| 21:00–23:59 | Good Night |

The greeting is recalculated every tick of the clock interval so that it updates automatically as time of day changes without a page reload.

### ID Generation

```js
function generateId() {
  try {
    return crypto.randomUUID();
  } catch (e) {
    // fallback for older browsers / file:// protocol quirks
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Greeting matches hour

*For any* local hour value (0–23), the greeting function SHALL return exactly the greeting string specified for that hour range — "Good Night" for 0–4, "Good Morning" for 5–11, "Good Afternoon" for 12–17, "Good Evening" for 18–20, "Good Night" for 21–23.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

### Property 2: Greeting with name appends correctly

*For any* non-empty name string and any hour value, the greeting with name SHALL equal the base greeting concatenated with `", "` and the name, with no extra whitespace or punctuation.

**Validates: Requirements 2.6, 2.7, 2.8**

### Property 3: Task addition grows the list

*For any* task list state and any valid (non-empty, ≤250 char) task description, calling `addTask` SHALL increase the task list length by exactly one and the new task SHALL appear in the list with `completed = false`.

**Validates: Requirements 4.1**

### Property 4: Whitespace-only and oversized task descriptions are rejected

*For any* string composed entirely of whitespace characters, or any string whose trimmed length exceeds 250 characters, calling `addTask` SHALL return `{ ok: false }` and the task list SHALL remain unchanged.

**Validates: Requirements 4.2, 4.3**

### Property 5: Task round-trip persistence

*For any* sequence of add, edit, complete, and delete operations on the task list, serializing the resulting task list to JSON and immediately deserializing it SHALL produce an array structurally equal to the in-memory task list (same ids, descriptions, and completion statuses).

**Validates: Requirements 4.9, 7.2, 7.3**

### Property 6: Task completion toggle is an involution

*For any* task, toggling its `completed` field twice SHALL return the task to its original `completed` value.

**Validates: Requirements 4.7**

### Property 7: Link addition grows the panel (up to max)

*For any* link panel with fewer than 20 links and any valid link (label 1–50 chars, URL starting with `http://` or `https://`), calling `addLink` SHALL increase the link count by exactly one, and the new link SHALL appear with the submitted label and URL.

**Validates: Requirements 5.1, 5.8**

### Property 8: Invalid link submissions are rejected

*For any* link submission where the label is empty, exceeds 50 characters, or the URL does not start with `http://` or `https://`, calling `addLink` SHALL return `{ ok: false }` and the link list SHALL remain unchanged.

**Validates: Requirements 5.2**

### Property 9: Link round-trip persistence

*For any* sequence of add and delete operations on the link list, serializing to JSON and deserializing SHALL produce an array structurally equal to the in-memory link list (same ids, labels, and URLs).

**Validates: Requirements 5.5, 5.6, 7.2**

### Property 10: localStorage round-trip

*For any* serializable value stored via `StorageModule.set(key, value)`, a subsequent `StorageModule.get(key)` SHALL return a value deeply equal to the original.

**Validates: Requirements 7.1, 7.3, 7.4**

### Property 11: Theme toggle is an involution

*For any* current theme (`'light'` or `'dark'`), calling `ThemeModule.toggle()` twice SHALL return the theme to its original value and the `data-theme` attribute on `<html>` SHALL match.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 12: Timer state machine transitions are deterministic

*For any* valid timer state (`STOPPED`, `RUNNING`, `PAUSED`) and any input command (`start`, `stop`, `reset`), the resulting state SHALL be exactly the state defined by the state machine diagram — no undefined or unexpected state is reachable.

**Validates: Requirements 3.2, 3.3, 3.4**

### Property 13: Duplicate task prevention (when enabled)

*For any* task list with duplicate prevention enabled, if a task description already exists in the list (case-insensitive comparison of trimmed strings), then submitting that same description (in any capitalisation) SHALL return `{ ok: false }` and the list SHALL remain unchanged.

**Validates: Requirements 4.12**

### Property 14: Sort preserves all tasks

*For any* task list, applying the sort toggle SHALL produce a list containing exactly the same tasks (same ids and descriptions) as the original, with all incomplete tasks preceding all completed tasks.

**Validates: Requirements 4.13**

---

## Error Handling

### localStorage Unavailability

Both read and write operations are wrapped in `try/catch`. On read failure, the module logs `console.warn('dashboard: localStorage read failed for key:', key)` and returns `null`, triggering the caller to use its documented default. On write failure, the module returns `false`, the calling module retains in-memory state, and a visible inline warning banner is shown to the user (non-blocking).

### Corrupt Data

`StorageModule.get()` runs `JSON.parse` inside a `try/catch`. On `SyntaxError`, it returns `null` (treated as absent) and logs a console warning. Each consuming module re-initialises from its default value.

### Missing Browser APIs

- **`localStorage`**: Detected once at startup via `try { localStorage.setItem('__test', '1'); localStorage.removeItem('__test'); } catch(e) {}`. If unavailable, a visible banner warns the user and all persistence is silently no-op'd (in-memory only for the session).
- **Web Audio API**: `new AudioContext()` is attempted inside `try/catch` when the timer ends. On failure, the audio beep is skipped silently; the `alert()` still fires.
- **`crypto.randomUUID`**: Falls back to the `Date.now() + Math.random()` ID generator described above.

### Timer Edge Cases

- If the browser tab is backgrounded, `setInterval` may fire less frequently. The timer compensates by recording the absolute `Date.now()` target at start/resume and recalculating remaining seconds on each tick: `remaining = targetTime - Date.now()`. This prevents drift.
- If `remaining ≤ 0` on any tick, the timer completes immediately rather than skipping past 00:00.

### Validation Messages

All inline validation messages are rendered into dedicated `role="alert"` / `aria-live="polite"` elements adjacent to the relevant form. Messages are cleared when the user modifies the associated input field.

---

## Testing Strategy

### Overview

Because this is a Vanilla JavaScript application with no build system, tests are written as plain scripts that can be run in the browser console or via a simple HTML test runner page (e.g., a `tests/` directory with a `test.html` harness). A lightweight property-based testing library — **[fast-check](https://fast-check.dev/)** — is loaded via CDN in the test harness for property tests.

The test harness does not modify `index.html` or `js/app.js`. Instead, each module's pure logic functions (validation, state transitions, storage serialisation) are extracted as testable units by loading `app.js` in the test page.

### Unit Tests

Unit tests cover specific examples, integration points, edge cases, and error conditions:

- **Clock**: Correct greeting string for each hour boundary (0, 5, 12, 18, 21, 23).
- **Timer**: State transitions for all valid command sequences; no-op behaviour for invalid commands; drift-compensation calculation; `MM:SS` formatting for boundary values (0, 59, 1500).
- **Tasks**: Add/edit/delete/toggle with concrete examples; character limit boundary (250 chars valid, 251 invalid); empty string rejection; duplicate detection with mixed-case examples.
- **Links**: Add/delete with valid inputs; URL scheme validation (`ftp://` rejected); label length boundaries (1 valid, 0 and 51 invalid); max-20-links cap enforcement.
- **Storage**: `set` then `get` for string, number, array, and object values; corrupt JSON handling; `null` key handling.
- **Theme**: `data-theme` attribute applied on `toggle()`; persisted value restored on re-init.

### Property-Based Tests

A test HTML file loads `fast-check` from CDN and the application's module logic. Each property-based test runs a minimum of **100 iterations**.

Each test is tagged with a comment in the format:
```
// Feature: todo-life-dashboard, Property N: <property_text>
```

| Property | Test Description | Generators |
|----------|-----------------|------------|
| P1 — Greeting matches hour | Any integer 0–23 maps to the correct greeting string | `fc.integer({ min: 0, max: 23 })` |
| P2 — Greeting with name | Any hour + any non-empty string → correct concatenation | `fc.integer(0,23)`, `fc.string({ minLength: 1 })` |
| P3 — Task add grows list | Any valid description added to any list state → length +1 | `fc.string({ minLength: 1, maxLength: 250 })` |
| P4 — Invalid tasks rejected | Whitespace-only or >250 char strings → rejected, list unchanged | `fc.stringOf(fc.constant(' '))`, `fc.string({ minLength: 251 })` |
| P5 — Task persistence round-trip | Any sequence of mutations → JSON round-trip preserves structure | `fc.array(taskArbitrary)` |
| P6 — Toggle is involution | Any task → double-toggle restores original `completed` | `taskArbitrary` |
| P7 — Link add grows panel | Any valid link + list <20 → count +1 | `linkArbitrary` |
| P8 — Invalid links rejected | Any invalid label or URL → rejected, list unchanged | `fc.string()` with invalid patterns |
| P9 — Link persistence round-trip | Any sequence of link mutations → JSON round-trip preserves structure | `fc.array(linkArbitrary)` |
| P10 — Storage round-trip | Any JSON-serializable value → `set`+`get` returns deeply equal value | `fc.jsonValue()` |
| P11 — Theme toggle involution | Any theme → double toggle returns to original | `fc.constantFrom('light', 'dark')` |
| P12 — Timer state machine determinism | Any state + command → matches state table | `fc.constantFrom('STOPPED','RUNNING','PAUSED')`, `fc.constantFrom('start','stop','reset')` |
| P13 — Duplicate prevention | Any list + existing description in any case → rejected | `fc.string()`, case-varied copies |
| P14 — Sort preserves tasks | Any task array → sorted array has same tasks, correct order | `fc.array(taskArbitrary)` |

### Accessibility Checks

- All interactive elements have accessible labels (`aria-label`, `<label for>`).
- Timer display uses `aria-live="polite"` so screen readers announce updates without interruption.
- Form error messages are in `role="alert"` regions.
- Theme toggle uses `aria-pressed` to convey current state.

> **Note**: Full WCAG compliance requires manual testing with assistive technologies and expert accessibility review beyond automated checks.
