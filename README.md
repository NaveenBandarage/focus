## Focus Coach

Minimal, on-device focus aid that uses your webcam and MediaPipe Holistic to provide gentle cues about gaze, posture, and hand presence during a 30‑minute focus session.

### Features

- **On-device only**: Camera frames are processed locally in your browser; nothing is uploaded.
- **Gaze nudge**: Audible beep if your gaze is away for > 2 seconds while the session is running.
- **Posture + hands chips**: Lightweight heuristics summarized in the HUD chips.
- **30‑minute timer**: Break reminder modal at the end of a session.
- **Degraded mode**: Automatic fallback if WebGL issues are detected.

### Quick start

Because browsers require a secure context for camera access, open the app via a local web server (not file://).

Using Python 3:

```sh
cd /Users/naveenbandarage/Developer/focus-coach
python3 -m http.server 8000
```

Then visit `http://localhost:8000` and grant camera permission.

Alternatives:

- `npx serve --single` (Node.js)
- Any static server (e.g., VS Code Live Server)

### Usage

1. Click **Start** to begin a 30‑minute session.
2. If your gaze drifts away for > 2 seconds, a short beep plays (toggle via **Sound: On/Off**).
3. Landmarks render as a minimal overlay for feedback.
4. At 00:00, a **Break** modal appears; click **Resume** to start a new session.

Controls:

- **Pause/Resume**: Temporarily halts processing and timer.
- **Reset**: Stops and resets the timer to 30:00.
- **Sound**: Toggles audio nudges.

### Project layout

- `index.html` — UI shell and layout
- `styles.css` — Visual design
- `main.js` — Timer logic, MediaPipe Holistic setup, heuristics, and audio cues

### Privacy

- Processing is entirely on-device using MediaPipe in the browser.
- No network requests are made with camera frames.

### Browser support

- Recent Chrome, Edge, and Safari should work. Camera permission is required.
- getUserMedia requires HTTPS or `http://localhost`.

### Troubleshooting

- **Black video / permission prompt missing**: Ensure the page is served from `http://localhost` and camera permission is granted in the browser/site settings.
- **WebGL errors**: The app switches to a lighter configuration automatically. Try restarting the tab or lowering GPU load.
- **No sound**: Some browsers suspend audio until user interaction. Click Start once; if needed, toggle the Sound button.
- **Performance**: Close other tabs/apps using the camera; reduce resolution by switching tabs away from fullscreen.

### Deploy

This is a static site. Host the three files on any static host (Netlify, Vercel, GitHub Pages). Ensure the site is served over HTTPS so camera access is allowed.

### License

Add the license of your choice (e.g., MIT) if you intend to share the project publicly.
