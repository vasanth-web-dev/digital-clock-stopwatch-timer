# Tempo: Digital Clock, Stopwatch and Countdown Timer

A responsive time dashboard built with HTML5, CSS3 and vanilla JavaScript. No dependencies or build step.

## Features
- Live clock and date, 12 or 24 hour
- Stopwatch with laps, fastest, slowest and average
- Countdown with validation, sound, notification and dismissal
- Dark and light themes, sound toggle (both saved), fullscreen

## Technologies
HTML, CSS, JavaScript; Date, Intl, performance, Web Audio, Notifications, Fullscreen and localStorage APIs.

## Screenshots
Add your captures to `assets/` and link them here, for example `![Clock](assets/clock.png)`.

## Structure
    digital-clock-stopwatch/
    ├── index.html
    ├── style.css
    ├── script.js
    ├── assets/
    └── README.md

## Run locally
Open `index.html` in a browser.

## Publish on GitHub Pages
1. Create a repository and upload these files to its root.
2. Go to Settings, then Pages.
3. Choose "Deploy from a branch", then `main` and `/ (root)`, and save.

## Keyboard shortcuts
| Tab | Key | Action |
|---|---|---|
| Any | C | Open Clock |
| Stopwatch | Space / L / R | Start or pause / Lap / Reset |
| Timer | Enter / P / R | Start or resume / Pause / Reset |

Shortcuts are ignored while typing in a field. Open the Stopwatch or Timer tab by clicking it, or with Tab and Enter.

## How accuracy works
- The clock reads `new Date()` on every refresh.
- Stopwatch elapsed time is saved time plus `performance.now()` minus the last start.
- The countdown stores an end timestamp and subtracts `Date.now()` from it.

Intervals only repaint the screen, so delays do not accumulate.

## Browser compatibility
Current Chrome, Edge, Firefox and Safari. Limits:
- Background tabs may delay the alert; the time is still calculated correctly.
- A sleeping device cannot sound the alert until it wakes.
- Changing the system clock affects a running countdown.
- Some mobile browsers lack fullscreen or page notifications.
- Reloading clears the stopwatch and countdown.

## Future improvements
Timer presets, lap export, offline install.

## License
MIT License. Copyright (c) 2026 [Your Name]. Add a `LICENSE` file with the full MIT text before publishing.
