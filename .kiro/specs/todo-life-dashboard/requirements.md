# Requirements Document

## Introduction

The To-Do Life Dashboard is a client-side web application that serves as a personal productivity homepage. It presents the current time and date with a contextual greeting, a Pomodoro-style focus timer, a task management list, and a quick-links panel for favorite websites. All user data is persisted exclusively in the browser's Local Storage. The application must run without a backend server and be compatible with modern browsers. Optional enhancements include light/dark mode, a custom name in the greeting, configurable Pomodoro duration, duplicate task prevention, and task sorting.

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **Timer**: The Pomodoro-style countdown timer widget.
- **Task**: A single to-do item managed by the to-do list widget.
- **Task_List**: The collection of all Tasks displayed and managed by the Dashboard.
- **Quick_Links**: The panel of user-defined shortcut buttons that open external URLs.
- **Link**: A single entry in the Quick_Links panel consisting of a label and a URL.
- **Local_Storage**: The browser's `localStorage` API used for all client-side data persistence.
- **Session**: A single browser tab or window lifecycle from page load to page unload.
- **Theme**: The visual color scheme of the Dashboard (light or dark).
- **User**: The person interacting with the Dashboard in a browser.

---

## Requirements

### Requirement 1: Display Current Time and Date

**User Story:** As a User, I want to see the current time and date on the Dashboard, so that I always know what time it is without switching windows.

#### Acceptance Criteria

1. THE Dashboard SHALL display the current local time in HH:MM:SS (24-hour) format on the screen.
2. WHEN one second has elapsed since the last display update, THE Dashboard SHALL update the time display without requiring a page reload.
3. THE Dashboard SHALL display the current date in the format "Day, Month DD, YYYY" (e.g., "Wednesday, July 15, 2026").
4. WHEN the Dashboard loads, THE Dashboard SHALL display the correct time within 1 second of page initialisation.
5. IF the system clock is unavailable, THEN THE Dashboard SHALL display "--:--:--" for the time and "Date unavailable" for the date, and log a console warning.

---

### Requirement 2: Contextual Greeting

**User Story:** As a User, I want to see a greeting that reflects the time of day, so that the Dashboard feels personalized and relevant.

#### Acceptance Criteria

1. WHEN the current local hour is between 05:00 and 11:59, THE Dashboard SHALL display the greeting "Good Morning".
2. WHEN the current local hour is between 12:00 and 17:59, THE Dashboard SHALL display the greeting "Good Afternoon".
3. WHEN the current local hour is between 18:00 and 20:59, THE Dashboard SHALL display the greeting "Good Evening".
4. WHEN the current local hour is between 21:00 and 23:59, THE Dashboard SHALL display the greeting "Good Night".
5. WHEN the current local hour is between 00:00 and 04:59, THE Dashboard SHALL display the greeting "Good Night".
6. WHERE a custom name is configured, THE Dashboard SHALL append the stored name to the greeting string with a comma and a space separator (e.g., "Good Morning, Alex").
7. WHEN the Dashboard loads, BEFORE rendering the greeting, THE Dashboard SHALL retrieve the custom name from Local_Storage.
8. IF Local_Storage contains no custom name or an empty string, THEN THE Dashboard SHALL display the greeting without any name suffix.

---

### Requirement 3: Focus Timer

**User Story:** As a User, I want a countdown timer, so that I can work in focused Pomodoro-style intervals.

#### Acceptance Criteria

1. THE Timer SHALL initialise to a default duration of 25 minutes (1500 seconds) in STOPPED state on page load.
2. WHEN the User activates the Start control AND the Timer is in STOPPED or PAUSED state, THE Timer SHALL begin counting down by one second per real-world second. IF the Timer is already in RUNNING state, THEN THE Timer SHALL ignore the Start command.
3. WHEN the Timer is in RUNNING state AND the User activates the Stop control, THE Timer SHALL pause the countdown and retain the remaining time. IF the Timer is not in RUNNING state AND the User activates the Stop control, THEN THE Timer SHALL ignore the Stop command.
4. WHEN the User activates the Reset control, THE Timer SHALL stop any active countdown and restore the display to the configured session length (custom duration if set, otherwise 25 minutes).
5. WHEN the Timer reaches 00:00, THE Timer SHALL transition to STOPPED state, and notify the User with both a browser alert and an audible signal.
6. THE Timer SHALL display the remaining time in MM:SS format at all times.
7. WHERE a custom Pomodoro duration is configured, THE Timer SHALL accept integer values between 1 and 60 minutes inclusive, and initialise to that configured duration instead of the default 25 minutes.
8. WHEN the User confirms a custom Pomodoro duration, THE Dashboard SHALL immediately persist the configured duration in Local_Storage.

---

### Requirement 4: Task Management

**User Story:** As a User, I want to add, edit, complete, and delete tasks, so that I can track what I need to accomplish during the day.

#### Acceptance Criteria

1. WHEN the User submits a non-empty task description of 250 characters or fewer, THE Task_List SHALL add a new Task with a unique identifier, the provided description, and a completion status of false.
2. IF the User submits an empty task description, THEN THE Task_List SHALL reject the submission and display an inline validation message indicating the description is required.
3. IF the User submits a task description exceeding 250 characters, THEN THE Task_List SHALL reject the submission and display an inline validation message indicating the character limit.
4. WHEN the User activates the edit control for a Task, THE Task_List SHALL present an editable field pre-populated with the Task's current description.
5. WHEN the User confirms an edited Task description that is non-empty and 250 characters or fewer, THE Task_List SHALL save the updated description and re-render the Task.
6. IF the User attempts to save an edited Task with an empty description, THEN THE Task_List SHALL reject the update and display an inline validation message.
7. WHEN the User activates the complete control for a Task, THE Task_List SHALL toggle the Task's completion status between true and false.
8. WHEN the User activates the delete control for a Task, THE Task_List SHALL remove that Task from the list permanently.
9. THE Task_List SHALL persist all Tasks to Local_Storage after every add, edit, complete, or delete operation.
10. WHEN the Dashboard loads AND Local_Storage contains persisted Tasks, THE Task_List SHALL restore all previously persisted Tasks from Local_Storage before accepting user interactions.
11. IF Local_Storage is unavailable or contains corrupt Task data, THEN THE Task_List SHALL initialise with an empty list and display a console warning.
12. WHERE duplicate prevention is enabled, IF the User submits a task description that matches an existing Task description (case-insensitive), THEN THE Task_List SHALL reject the submission and display a duplicate-warning message.
13. WHERE task sorting is enabled, THE Task_List SHALL provide a control that re-orders Tasks so that incomplete Tasks appear before completed Tasks, preserving original insertion order within each group.

---

### Requirement 5: Quick Links

**User Story:** As a User, I want to save and access shortcut buttons to my favorite websites, so that I can navigate to them quickly from the Dashboard.

#### Acceptance Criteria

1. WHEN the User submits a label of 1–50 characters and a URL beginning with "http://" or "https://", THE Quick_Links panel SHALL add a new Link storing the label and URL, and display it as a clickable button showing the submitted label.
2. IF the User submits a Link with an empty label, a label exceeding 50 characters, or a URL not beginning with "http://" or "https://", THEN THE Quick_Links panel SHALL reject the submission, preserve the entered field values, and display a per-field inline validation message identifying the failing field.
3. WHEN the User activates a Link button, THE Dashboard SHALL open the associated URL in a new browser tab without navigating away from the Dashboard.
4. WHEN the User activates the delete control for a Link, THE Quick_Links panel SHALL remove that Link from the displayed list permanently.
5. THE Quick_Links panel SHALL persist all Links (label and URL) to Local_Storage after every add or delete operation.
6. WHEN the Dashboard loads, THE Quick_Links panel SHALL restore all previously persisted Links from Local_Storage before accepting user interactions.
7. IF Local_Storage is unavailable or contains corrupt Quick Links data, THEN THE Quick_Links panel SHALL initialise with an empty list and display a console warning.
8. WHEN the Quick_Links panel contains 20 Links, THE Quick_Links panel SHALL disable the add control and display a message indicating the maximum number of Links has been reached.

---

### Requirement 6: Light / Dark Mode

**User Story:** As a User, I want to switch between a light and dark visual theme, so that the Dashboard is comfortable to use in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a toggle control that switches the Theme between light and dark, and SHALL display the current active Theme state on the toggle control at all times.
2. WHEN the User activates the theme toggle, THE Dashboard SHALL apply the selected Theme within 100 milliseconds without a page reload.
3. THE Dashboard SHALL persist the selected Theme to Local_Storage. IF Local_Storage is unavailable or full, THEN THE Dashboard SHALL still apply the theme change for the current Session without persisting it.
4. WHEN the Dashboard loads, THE Dashboard SHALL restore the previously persisted Theme from Local_Storage before rendering any visible content.
5. IF no Theme preference is stored in Local_Storage, THEN THE Dashboard SHALL apply the dark Theme if `prefers-color-scheme` is "dark", otherwise SHALL apply the light Theme.

---

### Requirement 7: Data Persistence and Storage

**User Story:** As a User, I want my settings and data to be saved automatically, so that I do not lose my tasks, links, or preferences when I close and reopen the browser tab.

#### Acceptance Criteria

1. THE Dashboard SHALL use Local_Storage as the sole persistence mechanism for all user data.
2. THE Dashboard SHALL store Tasks, Links, custom name, Pomodoro duration, and Theme preference each under a distinct, namespaced Local_Storage key.
3. WHEN the User performs an action that modifies data, THE Dashboard SHALL persist the updated data to Local_Storage before the next user interaction is accepted.
4. WHEN the Dashboard initialises, THE Dashboard SHALL read all namespaced Local_Storage keys and restore persisted values before rendering any interactive element.
5. IF a Local_Storage read operation returns null or unparseable data for a given key, THEN THE Dashboard SHALL fall back to the documented default value for that setting, log a console warning, and not throw an unhandled exception.
6. IF a Local_Storage write operation fails, THEN THE Dashboard SHALL retain the data in memory for the current Session, notify the User with an inline warning message, and not throw an unhandled exception.
7. THE Dashboard SHALL NOT require any backend server, database, or network request to store or retrieve user data.

---

### Requirement 8: Technology and Compatibility

**User Story:** As a User, I want the Dashboard to work reliably in my browser, so that I can use it as my homepage across devices and browsers.

#### Acceptance Criteria

1. THE Dashboard SHALL be implemented using HTML, CSS, and Vanilla JavaScript with no external frameworks or libraries.
2. THE Dashboard SHALL be contained in a single HTML file that references exactly one CSS file located in a `css/` directory and exactly one JavaScript file located in a `js/` directory.
3. THE Dashboard SHALL function correctly in the current stable releases of Chrome, Firefox, Edge, and Safari, such that all interactive features respond, all data persists across sessions, and no unhandled errors appear in the browser console.
4. WHEN the Dashboard is opened in a browser, THE Dashboard SHALL become interactive within 3 seconds as measured from the DOMContentLoaded event.
5. THE Dashboard SHALL operate as a standalone local file opened via the `file://` protocol in a browser without requiring a web server.
6. IF a required browser API (such as localStorage or Web Audio) is unavailable, THEN THE Dashboard SHALL display a visible warning message to the User, disable the affected feature, and continue operating all other features normally.
