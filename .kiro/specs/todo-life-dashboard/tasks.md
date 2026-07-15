# Implementation Plan: To-Do Life Dashboard

## Overview

Build a client-side single-page dashboard using only HTML, CSS, and Vanilla JavaScript. Implementation proceeds in dependency order: project scaffold → StorageModule → ThemeModule → ClockModule → TimerModule → TaskModule → LinkModule → CSS styling → App orchestrator → property-based test harness.

## Tasks

- [x] 1. Project scaffold — folder structure and HTML skeleton
  - [x] 1.1 Create `index.html` with full semantic structure
    - Create `css/` and `js/` directories
    - Write `index.html` with `<!DOCTYPE html>`, correct `lang` and `data-theme="light"` on `<html>`
    - Add the FOUC-prevention inline `<script>` in `<head>` that reads `dashboard:theme` from localStorage and sets `data-theme` before paint
    - Add `<link rel="stylesheet" href="css/style.css" />` and `<script src="js/app.js"></script>` references
    - Include all widget sections: `#clock-widget`, `#timer-widget`, `#tasks-widget`, `#links-widget`, and `#theme-toggle` button as specified in the design HTML layout
    - Add `aria-label`, `aria-live`, `role="alert"`, and `aria-pressed` attributes on all relevant elements
    - _Requirements: 8.2, 8.5, 6.4, 1.1_

  - [x] 1.2 Create `css/style.css` and `js/app.js` as empty placeholder files
    - Create `css/style.css` with a single comment `/* To-Do Life Dashboard Styles */`
    - Create `js/app.js` with a single comment `// To-Do Life Dashboard App`
    - _Requirements: 8.1, 8.2_

- [x] 2. StorageModule — namespaced localStorage with error handling
  - [x] 2.1 Implement `StorageModule` IIFE in `js/app.js`
    - Define `StorageModule` as an IIFE exposing `get(key)`, `set(key, value)`, `remove(key)`, and `isAvailable()` (detected once at startup)
    - `get`: wraps `localStorage.getItem` + `JSON.parse` in try/catch; returns `null` on failure or missing key; logs `console.warn` with key on SyntaxError
    - `set`: wraps `localStorage.setItem` + `JSON.stringify` in try/catch; returns `true` on success, `false` on failure
    - `remove`: wraps `localStorage.removeItem` in try/catch
    - `isAvailable()`: performs the `setItem('__test')/removeItem('__test')` probe once and caches the result
    - All keys must be used as-is (callers pass namespaced keys like `'dashboard:theme'`)
    - _Requirements: 7.1, 7.3, 7.4, 7.5, 7.6, 8.6_

  - [x] 2.2 Write property test for StorageModule round-trip (P10)
    - **Property 10: localStorage round-trip**
    - For any JSON-serializable value, `StorageModule.set(key, value)` followed by `StorageModule.get(key)` SHALL return a deeply equal value
    - Use `fc.jsonValue()` generator, run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 10: localStorage round-trip`
    - **Validates: Requirements 7.1, 7.3, 7.4**

- [x] 3. ThemeModule — dark/light toggle with FOUC prevention
  - [x] 3.1 Implement `ThemeModule` IIFE in `js/app.js`
    - Define `ThemeModule` exposing `init()`, `toggle()`, and `getTheme()`
    - `init()`: reads `dashboard:theme` from StorageModule; falls back to `prefers-color-scheme` media query; applies `data-theme` attribute on `document.documentElement`; wires click listener on `#theme-toggle` button; sets `aria-pressed` and button icon (🌙/☀️) to match current theme
    - `toggle()`: flips `data-theme` between `'light'` and `'dark'`; persists via `StorageModule.set('dashboard:theme', …)`; updates `aria-pressed` and button icon
    - `getTheme()`: returns current `data-theme` attribute value
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 3.2 Write property test for ThemeModule toggle involution (P11)
    - **Property 11: Theme toggle is an involution**
    - For any starting theme (`'light'` or `'dark'`), calling `toggle()` twice SHALL return the theme to its original value and `data-theme` on `<html>` SHALL match
    - Use `fc.constantFrom('light', 'dark')` generator, run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 11: Theme toggle is an involution`
    - **Validates: Requirements 6.1, 6.2, 6.3**

- [x] 4. ClockModule — live clock, date, and contextual greeting
  - [x] 4.1 Implement `ClockModule` IIFE in `js/app.js`
    - Define `ClockModule` exposing `init()`
    - Implement a pure `getGreeting(hour)` function (exported on the module) returning the correct greeting string for the hour range: 0–4 → "Good Night", 5–11 → "Good Morning", 12–17 → "Good Afternoon", 18–20 → "Good Evening", 21–23 → "Good Night"
    - `init()`: reads `dashboard:name` from StorageModule; starts `setInterval` (1000 ms) that: formats time as `HH:MM:SS`, formats date as "Day, Month DD, YYYY", computes greeting (appending `", <name>"` if name is non-empty), writes to `#time-display`, `#date-display`, `#greeting`
    - Wrap clock logic in try/catch; display `"--:--:--"` / `"Date unavailable"` on failure
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_

  - [x] 4.2 Write property tests for greeting logic (P1, P2)
    - **Property 1: Greeting matches hour** — for any integer 0–23, `getGreeting(hour)` returns the exact greeting string for that range; use `fc.integer({ min: 0, max: 23 })`
    - **Property 2: Greeting with name appends correctly** — for any hour 0–23 and any non-empty name string, the result equals `getGreeting(hour) + ", " + name`; use `fc.integer(0,23)` + `fc.string({ minLength: 1 })`
    - Run ≥ 100 iterations each
    - Tags: `// Feature: todo-life-dashboard, Property 1: Greeting matches hour` and `// Feature: todo-life-dashboard, Property 2: Greeting with name appends correctly`
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8**

- [x] 5. TimerModule — state machine countdown with drift compensation
  - [x] 5.1 Implement `TimerModule` IIFE in `js/app.js`
    - Define `TimerModule` exposing `init()`, `start()`, `stop()`, `reset()`
    - Internal state: `state` (STOPPED/RUNNING/PAUSED), `configuredDuration` (seconds), `remaining` (seconds), `targetTime` (Date.now() target), `intervalId`
    - `init()`: reads `dashboard:timer_duration` from StorageModule (default 25); sets `remaining = configuredDuration * 60`; renders `#timer-display` in MM:SS; wires `#timer-start`, `#timer-stop`, `#timer-reset` click listeners; wires `#timer-set-duration` + `#timer-duration` input for custom duration (validates 1–60, persists)
    - `start()`: if STOPPED or PAUSED, set `targetTime = Date.now() + remaining * 1000`, start `setInterval` calling tick every 1000 ms, transition to RUNNING; no-op if RUNNING
    - `stop()`: if RUNNING, clear interval, transition to PAUSED; no-op otherwise
    - `reset()`: clear interval, restore `remaining = configuredDuration * 60`, transition to STOPPED, update display
    - Tick function: `remaining = Math.ceil((targetTime - Date.now()) / 1000)`; if `remaining <= 0`, complete (clear interval → STOPPED → `alert()` → Web Audio beep in try/catch); else update display
    - Format MM:SS helper: pad minutes and seconds to 2 digits
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [x] 5.2 Write property test for timer state machine determinism (P12)
    - **Property 12: Timer state machine transitions are deterministic**
    - For any valid state (`STOPPED`, `RUNNING`, `PAUSED`) and any command (`start`, `stop`, `reset`), the resulting state SHALL exactly match the state machine diagram; no undefined state is reachable
    - Use `fc.constantFrom('STOPPED','RUNNING','PAUSED')` + `fc.constantFrom('start','stop','reset')`
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 12: Timer state machine transitions are deterministic`
    - **Validates: Requirements 3.2, 3.3, 3.4**

- [x] 6. Checkpoint — verify scaffold, Storage, Theme, Clock, and Timer
  - Ensure all previous modules are wired to the DOM and produce visible output when `index.html` is opened in a browser
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. TaskModule — full CRUD with validation, dedup, sort, and persistence
  - [x] 7.1 Implement `TaskModule` IIFE in `js/app.js`
    - Define `TaskModule` exposing `init()`, `addTask(description)`, `editTask(id, description)`, `toggleTask(id)`, `deleteTask(id)`, `getTasks()`
    - Implement `generateId()` using `crypto.randomUUID()` with `Date.now().toString(36) + Math.random().toString(36).slice(2)` fallback
    - Data model: `{ id, description, completed: false, createdAt: Date.now() }`
    - `init()`: loads `dashboard:tasks` via StorageModule (default `[]`); renders task list; wires `#task-form` submit, `#task-sort-toggle` checkbox, `#task-dedup-toggle` checkbox
    - `addTask(description)`: trim input; reject if empty or trimmed length > 250 (return `{ ok: false, error: '…' }`); reject duplicate if dedup enabled (case-insensitive); push task, persist, re-render; return `{ ok: true }`
    - `editTask(id, description)`: same trim/length/dedup validation; update in-memory array, persist, re-render
    - `toggleTask(id)`: flip `completed`, persist, re-render
    - `deleteTask(id)`: filter out by id, persist, re-render
    - `getTasks()`: return copy of in-memory array
    - Render function: when sort enabled, incomplete tasks first (by `createdAt`), then completed (by `createdAt`); otherwise insertion order; each task renders as `<li>` with complete toggle, edit control, delete button, inline edit field; validation errors go to `#task-form-error` `role="alert"`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13_

  - [x] 7.2 Write property test for task addition grows the list (P3)
    - **Property 3: Task addition grows the list**
    - For any valid description (non-empty, ≤250 chars), `addTask` SHALL increase list length by exactly 1 and the new task SHALL have `completed = false`
    - Use `fc.string({ minLength: 1, maxLength: 250 })` (filtered to non-whitespace-only)
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 3: Task addition grows the list`
    - **Validates: Requirements 4.1**

  - [x] 7.3 Write property test for invalid task rejection (P4)
    - **Property 4: Whitespace-only and oversized task descriptions are rejected**
    - For any whitespace-only string or any string with trimmed length > 250, `addTask` SHALL return `{ ok: false }` and list length SHALL be unchanged
    - Use `fc.stringOf(fc.constant(' '))` and `fc.string({ minLength: 251 })`
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 4: Whitespace-only and oversized task descriptions are rejected`
    - **Validates: Requirements 4.2, 4.3**

  - [x] 7.4 Write property test for task persistence round-trip (P5)
    - **Property 5: Task round-trip persistence**
    - For any sequence of mutations, `JSON.stringify` then `JSON.parse` on the task array SHALL produce a structurally equal array (same ids, descriptions, completion statuses)
    - Use `fc.array(taskArbitrary)` where `taskArbitrary` generates valid Task objects
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 5: Task round-trip persistence`
    - **Validates: Requirements 4.9, 7.2, 7.3**

  - [x] 7.5 Write property test for toggle involution (P6)
    - **Property 6: Task completion toggle is an involution**
    - For any task, calling `toggleTask(id)` twice SHALL return `completed` to its original value
    - Use a `taskArbitrary` generator
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 6: Task completion toggle is an involution`
    - **Validates: Requirements 4.7**

  - [x] 7.6 Write property test for duplicate prevention (P13)
    - **Property 13: Duplicate task prevention (when enabled)**
    - With dedup enabled, submitting an existing description in any capitalisation SHALL return `{ ok: false }` and list length SHALL be unchanged
    - Use `fc.string()` with case-varied copies
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 13: Duplicate task prevention`
    - **Validates: Requirements 4.12**

  - [x] 7.7 Write property test for sort preserving all tasks (P14)
    - **Property 14: Sort preserves all tasks**
    - For any task array, enabling the sort toggle SHALL produce a list with the same tasks (same ids and descriptions) and all incomplete tasks preceding all completed tasks
    - Use `fc.array(taskArbitrary)`
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 14: Sort preserves tasks`
    - **Validates: Requirements 4.13**

- [ ] 8. LinkModule — add/delete with validation, max cap, and persistence
  - [-] 8.1 Implement `LinkModule` IIFE in `js/app.js`
    - Define `LinkModule` exposing `init()`, `addLink(label, url)`, `deleteLink(id)`
    - Data model: `{ id, label, url }`; use same `generateId()` helper
    - `init()`: loads `dashboard:links` via StorageModule (default `[]`); renders links panel; wires `#link-form` submit; if links.length >= 20, disables `#link-add-btn` and shows `#link-max-msg`
    - `addLink(label, url)`: trim both; reject if label empty or trimmed > 50; reject if url doesn't start with `'http://'` or `'https://'`; reject if already at 20 links; push link, persist, re-render; return `{ ok: true }` or `{ ok: false, error: '…' }`
    - `deleteLink(id)`: filter out by id, persist, re-render; re-enable add button if count drops below 20
    - Render function: each link rendered in `#links-list` as a `role="listitem"` div containing an `<a>` with `target="_blank" rel="noopener noreferrer"` and a delete button; validation errors go to `#link-form-error` `role="alert"` preserving entered field values on error
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8_

  - [~] 8.2 Write property test for link addition grows the panel (P7)
    - **Property 7: Link addition grows the panel (up to max)**
    - For any link panel with fewer than 20 links and any valid link (label 1–50 chars, URL starting with `http://` or `https://`), `addLink` SHALL increase count by exactly 1
    - Use a `linkArbitrary` generator (valid labels + URLs)
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 7: Link addition grows the panel`
    - **Validates: Requirements 5.1, 5.8**

  - [~] 8.3 Write property test for invalid link rejection (P8)
    - **Property 8: Invalid link submissions are rejected**
    - For any link where label is empty, exceeds 50 chars, or URL doesn't start with `http://` or `https://`, `addLink` SHALL return `{ ok: false }` and list length SHALL be unchanged
    - Use `fc.string()` with invalid patterns
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 8: Invalid link submissions are rejected`
    - **Validates: Requirements 5.2**

  - [~] 8.4 Write property test for link persistence round-trip (P9)
    - **Property 9: Link round-trip persistence**
    - For any sequence of add/delete operations, `JSON.stringify` then `JSON.parse` SHALL produce an array structurally equal to the in-memory link list (same ids, labels, URLs)
    - Use `fc.array(linkArbitrary)`
    - Run ≥ 100 iterations
    - Tag: `// Feature: todo-life-dashboard, Property 9: Link round-trip persistence`
    - **Validates: Requirements 5.5, 5.6, 7.2**

- [ ] 9. CSS styling — design tokens, grid layout, widget cards, responsive
  - [~] 9.1 Implement CSS custom properties and base reset in `css/style.css`
    - Define `:root[data-theme="light"]` and `:root[data-theme="dark"]` with `--bg`, `--surface`, `--text`, `--accent`, `--border`, `--shadow` tokens
    - Write CSS reset (box-sizing, margin/padding 0, font inheritance)
    - Apply base `body` styles using `--bg` and `--text`
    - Add `transition: background-color 150ms, color 150ms` on `body` and widget elements for smooth theme switch
    - _Requirements: 6.1, 6.2, 8.1_

  - [~] 9.2 Implement dashboard layout, widget cards, clock, and timer styles
    - Style `.dashboard-header` as a flex row with clock left and theme toggle right
    - Style `.dashboard-grid` with CSS Grid `auto-fill` columns (min 280px) and `gap`
    - Style `.widget` as a card: `background: var(--surface)`, border-radius, padding, box-shadow
    - Style `#clock-widget`: large time display, muted date line, bold greeting
    - Style `#timer-widget`: large `#timer-display` in monospace, centered controls row
    - _Requirements: 8.1, 1.1, 3.6_

  - [~] 9.3 Implement task list, quick links, form, button, and validation styles
    - Style `#tasks-widget`: task list items with checkbox-like toggle, edit/delete icon buttons, strikethrough for completed tasks
    - Style `#links-widget`: link buttons as pill-shaped chips with delete icon; `#link-max-msg` in muted warning color
    - Style form inputs, `<button>` (primary and secondary variants), focus rings for accessibility
    - Style `#task-form-error` and `#link-form-error` with warning/error colors
    - Add responsive breakpoint: at `max-width: 600px`, grid becomes single-column; header stacks vertically
    - _Requirements: 4.2, 4.3, 4.6, 4.12, 5.2, 5.8, 8.1_

- [ ] 10. App orchestrator — DOMContentLoaded init sequence
  - [~] 10.1 Implement `App` init orchestrator in `js/app.js`
    - Define `App` object with `init()` method called inside a `DOMContentLoaded` listener
    - `init()` sequence (in order): check `StorageModule.isAvailable()`; if unavailable, render a visible warning banner; then call `ThemeModule.init()`, `ClockModule.init()`, `TimerModule.init()`, `TaskModule.init()`, `LinkModule.init()`
    - Wrap the entire init sequence in try/catch; log any uncaught errors to console
    - _Requirements: 7.4, 8.4, 8.6_

- [~] 11. Checkpoint — full integration test
  - Open `index.html` via `file://` protocol in Chrome, Firefox, Edge, and Safari
  - Verify clock ticks, greeting updates, timer state machine works, tasks and links persist across page reload, theme toggle works without FOUC
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 12. Property-based test harness — `tests/test.html`
  - [~] 12.1 Create `tests/test.html` test runner with fast-check from CDN
    - Create `tests/` directory and `tests/test.html`
    - Load `fast-check` via CDN: `<script src="https://cdn.jsdelivr.net/npm/fast-check/lib/bundle/fast-check.min.js"></script>`
    - Load `../js/app.js` so all modules are accessible
    - Write a minimal test runner that collects pass/fail results and renders them to the DOM (no external test framework needed)
    - Define `taskArbitrary` and `linkArbitrary` generators used across property tests
    - _Requirements: 8.1_

  - [~] 12.2 Implement unit tests for ClockModule, StorageModule, and ThemeModule
    - ClockModule: assert correct greeting string for each hour boundary (0, 5, 12, 18, 21, 23); assert name appended correctly; assert no name suffix when name is empty
    - StorageModule: `set` then `get` for string, number, array, and object values; corrupt JSON returns `null`; `isAvailable()` returns boolean
    - ThemeModule: `data-theme` attribute reflects `toggle()` result; restores persisted value on re-init; falls back to `prefers-color-scheme` when no stored value
    - _Requirements: 1.1, 2.1–2.8, 6.1–6.5, 7.1_

  - [~] 12.3 Implement unit tests for TimerModule, TaskModule, and LinkModule
    - TimerModule: all valid state→command→state transitions from the state machine table; no-op commands (start when RUNNING, stop when STOPPED); MM:SS format for 0, 59, 1500 seconds; custom duration validation (1 valid, 0 invalid, 60 valid, 61 invalid)
    - TaskModule: add/edit/delete/toggle with concrete examples; 250-char description valid, 251-char rejected; empty/whitespace rejected; duplicate detection with mixed-case pairs; sort places incomplete before completed
    - LinkModule: add valid link increases count; `ftp://` URL rejected; label length boundaries (1 valid, 0 and 51 invalid); 20-link cap blocks 21st add
    - _Requirements: 3.1–3.8, 4.1–4.13, 5.1–5.8_

- [~] 13. Final checkpoint — all tests green
  - Open `tests/test.html` in a browser and confirm all unit tests and property-based tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints (tasks 6, 11, 13) ensure incremental validation
- Property tests P1–P14 map directly to the Correctness Properties in the design document
- Unit tests complement property tests by covering specific boundary examples
- All modules use the Revealing Module Pattern (IIFE) and are defined in a single `js/app.js` file

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1"] },
    { "id": 3, "tasks": ["3.2", "4.1"] },
    { "id": 4, "tasks": ["4.2", "5.1"] },
    { "id": 5, "tasks": ["5.2", "7.1"] },
    { "id": 6, "tasks": ["7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "8.1"] },
    { "id": 7, "tasks": ["8.2", "8.3", "8.4", "9.1"] },
    { "id": 8, "tasks": ["9.2"] },
    { "id": 9, "tasks": ["9.3"] },
    { "id": 10, "tasks": ["10.1"] },
    { "id": 11, "tasks": ["12.1"] },
    { "id": 12, "tasks": ["12.2", "12.3"] }
  ]
}
```
