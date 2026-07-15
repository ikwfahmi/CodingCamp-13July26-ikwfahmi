# Life Dashboard

A personal productivity homepage built with pure HTML, CSS, and Vanilla JavaScript — no frameworks, no backend, no setup required.

## Features

- **Clock & Greeting** — live clock (HH:MM:SS), current date, and a contextual greeting that changes based on time of day
- **Focus Timer** — Pomodoro-style countdown timer with Start, Stop, and Reset controls; configurable duration (1–60 min); audible beep on completion
- **Task List** — add, edit, complete, and delete tasks; supports duplicate prevention and sorting (incomplete first)
- **Quick Links** — save shortcut buttons to your favorite websites; opens in a new tab; up to 20 links
- **Light / Dark Mode** — toggle between themes; preference saved automatically
- **Persistent Storage** — all data saved in `localStorage`; survives page reload with no account or server needed

## Tech Stack

| Layer | Technology |
|---|---|
| Structure | HTML5 |
| Styling | CSS3 (custom properties, CSS Grid, Flexbox) |
| Logic | Vanilla JavaScript (ES6+) |
| Storage | Browser `localStorage` |

## Project Structure

```
├── index.html        # Single-page app shell
├── css/
│   └── style.css     # All styles (design tokens, layout, widgets, responsive)
├── js/
│   └── app.js        # All modules (Storage, Theme, Clock, Timer, Task, Link, App)
└── .kiro/
    └── specs/        # Project specification & implementation plan
```

## Getting Started

No build step or server needed. Just open the file:

```bash
# Option 1 — double-click index.html in your file manager

# Option 2 — open from terminal
xdg-open index.html        # Linux
open index.html            # macOS

# Option 3 — local server (optional)
python3 -m http.server 8080
# then visit http://localhost:8080
```

## Live Demo

Deployed via GitHub Pages: [https://ikwfahmi.github.io/CodingCamp-13July26-ikwfahmi](https://ikwfahmi.github.io/CodingCamp-13July26-ikwfahmi)
