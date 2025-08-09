/*
  Focus Coach — camera-based posture, hand, and gaze cues
  - Uses MediaPipe Holistic in the browser (on-device)
  - 30-minute timer with break reminder
  - Sound alert when gaze is off-screen
*/

const state = {
  running: false,
  paused: false,
  startTimestampMs: null,
  accumulatedPausedMs: 0,
  pauseStartedAtMs: null,
  durationMs: 30 * 60 * 1000, // 30 minutes
  soundOn: true,
  lastGazeAwayAtMs: null,
  degradedMode: false,
};

// Elements
const videoEl = document.getElementById("inputVideo");
const canvasEl = document.getElementById("overlay");
const ctx = canvasEl.getContext("2d");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");
const timerDisplay = document.getElementById("timerDisplay");
const breakModal = document.getElementById("breakModal");
const resumeBtn = document.getElementById("resumeBtn");
const soundToggle = document.getElementById("soundToggle");

const gazeChip = document.getElementById("gazeChip");
const postureChip = document.getElementById("postureChip");
const handsChip = document.getElementById("handsChip");

// Audio for alerts
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playBeep({
  frequency = 880,
  durationMs = 120,
  type = "sine",
  volume = 0.04,
} = {}) {
  if (!state.soundOn) return;
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gainNode.gain.value = volume;
  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  oscillator.start();
  setTimeout(() => oscillator.stop(), durationMs);
}

// Utility
function formatMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function updateTimerUI() {
  if (!state.running) return;
  const now = performance.now();
  const elapsedActiveMs =
    now -
    state.startTimestampMs -
    state.accumulatedPausedMs -
    (state.pauseStartedAtMs ? now - state.pauseStartedAtMs : 0);
  const remainingMs = state.durationMs - elapsedActiveMs;
  timerDisplay.textContent = formatMs(remainingMs);
  if (remainingMs <= 0) {
    completeSession();
  } else {
    requestAnimationFrame(updateTimerUI);
  }
}

function startSession() {
  if (state.running) return;
  state.running = true;
  state.paused = false;
  state.accumulatedPausedMs = 0;
  state.pauseStartedAtMs = null;
  state.startTimestampMs = performance.now();
  pauseBtn.textContent = "Pause";
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  resetBtn.disabled = false;
  requestAnimationFrame(updateTimerUI);
}

function pauseSession() {
  if (!state.running || state.paused) return;
  state.paused = true;
  state.pauseStartedAtMs = performance.now();
}

function resumeSession() {
  if (!state.running || !state.paused) return;
  const now = performance.now();
  state.accumulatedPausedMs += now - (state.pauseStartedAtMs || now);
  state.pauseStartedAtMs = null;
  state.paused = false;
  requestAnimationFrame(updateTimerUI);
}

function resetSession() {
  state.running = false;
  state.paused = false;
  state.startTimestampMs = null;
  state.accumulatedPausedMs = 0;
  state.pauseStartedAtMs = null;
  timerDisplay.textContent = formatMs(state.durationMs);
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  resetBtn.disabled = true;
}

function completeSession() {
  state.running = false;
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  pauseBtn.textContent = "Pause";
  resetBtn.disabled = false;
  timerDisplay.textContent = "00:00";
  showBreak();
  playBeep({ frequency: 660, durationMs: 160, type: "triangle" });
  setTimeout(
    () => playBeep({ frequency: 550, durationMs: 220, type: "square" }),
    180
  );
}

function showBreak() {
  breakModal.hidden = false;
  breakModal.style.display = "grid";
}
function hideBreak() {
  breakModal.hidden = true;
  breakModal.style.display = "none";
}

// Sound toggle
soundToggle.addEventListener("click", () => {
  state.soundOn = !state.soundOn;
  soundToggle.textContent = `Sound: ${state.soundOn ? "On" : "Off"}`;
  soundToggle.setAttribute("aria-pressed", String(state.soundOn));
});

// Timer button wiring
startBtn.addEventListener("click", async () => {
  // Some browsers need a gesture to resume audio context
  if (audioCtx.state === "suspended") await audioCtx.resume();
  startSession();
});
pauseBtn.addEventListener("click", () => {
  if (!state.paused) {
    pauseSession();
    pauseBtn.textContent = "Resume";
  } else {
    resumeSession();
    pauseBtn.textContent = "Pause";
  }
});
resetBtn.addEventListener("click", resetSession);
resumeBtn.addEventListener("click", async () => {
  if (audioCtx.state === "suspended") await audioCtx.resume();
  hideBreak();
  pauseBtn.textContent = "Pause";
  startSession();
});

// MediaPipe Holistic setup
let holistic = null;
let camera = null;

function onResults(results) {
  // Resize canvas to match video
  if (videoEl.videoWidth && videoEl.videoHeight) {
    canvasEl.width = videoEl.videoWidth;
    canvasEl.height = videoEl.videoHeight;
  }
  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

  // Draw landmarks minimally in a TE-inspired outline
  const colorAccent = "#00ffc2";
  const colorMuted = "#ffffff22";

  if (results.poseLandmarks) {
    drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, {
      color: colorMuted,
      lineWidth: 2,
    });
    drawLandmarks(ctx, results.poseLandmarks, {
      color: colorAccent,
      radius: 1.5,
    });
  }
  if (results.leftHandLandmarks) {
    drawConnectors(ctx, results.leftHandLandmarks, HAND_CONNECTIONS, {
      color: colorMuted,
      lineWidth: 2,
    });
    drawLandmarks(ctx, results.leftHandLandmarks, {
      color: colorAccent,
      radius: 2,
    });
  }
  if (results.rightHandLandmarks) {
    drawConnectors(ctx, results.rightHandLandmarks, HAND_CONNECTIONS, {
      color: colorMuted,
      lineWidth: 2,
    });
    drawLandmarks(ctx, results.rightHandLandmarks, {
      color: colorAccent,
      radius: 2,
    });
  }
  if (results.faceLandmarks) {
    // draw only key face outline points for minimal look
    const face = results.faceLandmarks;
    // nose tip, eyes, ears
    const indices = [1, 33, 263, 61, 291, 199];
    ctx.fillStyle = colorAccent;
    indices.forEach((i) => {
      const p = face[i];
      if (!p) return;
      ctx.beginPath();
      ctx.arc(p.x * canvasEl.width, p.y * canvasEl.height, 2.0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Compute simple gaze and posture heuristics
  const { gazeOnScreen, postureQuality, handPresence } = analyze(results);

  gazeChip.textContent = `Gaze: ${gazeOnScreen ? "On" : "Away"}`;
  postureChip.textContent = `Posture: ${postureQuality}`;
  handsChip.textContent = `Hands: ${handPresence}`;

  // Alert if gaze is away for > 2 seconds while running and not paused
  const nowMs = performance.now();
  if (!state.running || state.paused) {
    state.lastGazeAwayAtMs = null;
  } else {
    if (!gazeOnScreen) {
      if (state.lastGazeAwayAtMs == null) state.lastGazeAwayAtMs = nowMs;
      const awayMs = nowMs - state.lastGazeAwayAtMs;
      if (awayMs > 2000) {
        playBeep({ frequency: 1046, durationMs: 120, type: "square" });
        state.lastGazeAwayAtMs = nowMs; // rate limit
      }
    } else {
      state.lastGazeAwayAtMs = null;
    }
  }
}

function analyze(results) {
  let gazeOnScreen = true;
  let postureQuality = "—";
  let handPresence = "—";

  const pose = results.poseLandmarks || [];
  const face = results.faceLandmarks || [];
  const leftHand = results.leftHandLandmarks || [];
  const rightHand = results.rightHandLandmarks || [];

  // Gaze heuristic: relative position of irises or eyes vs nose direction.
  // Fallback: if no face, consider away.
  if (face.length === 0) {
    gazeOnScreen = false;
  } else {
    // Use eye corner spread as proxy for frontal vs profile
    const leftEyeOuter = face[33];
    const rightEyeOuter = face[263];
    const nose = face[1];
    if (leftEyeOuter && rightEyeOuter && nose) {
      const eyeDx = Math.abs(leftEyeOuter.x - rightEyeOuter.x);
      const noseToCenterX = Math.abs(
        nose.x - (leftEyeOuter.x + rightEyeOuter.x) / 2
      );
      gazeOnScreen = noseToCenterX < eyeDx * 0.25; // centered
    }
  }

  // Posture heuristic: shoulder alignment and neck angle
  const leftShoulder = pose[11];
  const rightShoulder = pose[12];
  const leftEar = face[234];
  const rightEar = face[454];
  const hipLeft = pose[23];
  const hipRight = pose[24];
  if (leftShoulder && rightShoulder && hipLeft && hipRight) {
    const shoulderSlope = Math.abs(leftShoulder.y - rightShoulder.y);
    const torsoLean = Math.abs(
      (leftShoulder.y + rightShoulder.y) / 2 - (hipLeft.y + hipRight.y) / 2
    );
    let score = 100;
    score -= shoulderSlope * 400; // penalize tilt
    score -= torsoLean * 200; // penalize lean
    // neck forward if ears are far forward vs shoulders
    if (leftEar && rightEar) {
      const neckForward = Math.abs(
        (leftEar.x + rightEar.x) / 2 - (leftShoulder.x + rightShoulder.x) / 2
      );
      score -= Math.max(0, neckForward - 0.03) * 1500;
    }
    score = Math.max(0, Math.min(100, Math.round(score)));
    postureQuality = score >= 70 ? "Good" : score >= 45 ? "OK" : "Poor";
  }

  // Hand presence
  const handsCount =
    (leftHand.length > 0 ? 1 : 0) + (rightHand.length > 0 ? 1 : 0);
  handPresence = handsCount === 0 ? "None" : handsCount === 1 ? "One" : "Two";

  return { gazeOnScreen, postureQuality, handPresence };
}

async function initCameraAndModel() {
  holistic = new Holistic({
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`,
  });
  holistic.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: false,
    refineFaceLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  holistic.onResults(onResults);

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  videoEl.srcObject = stream;
  await videoEl.play();

  camera = new Camera(videoEl, {
    onFrame: async () => {
      if (state.paused) return; // pause processing while paused
      // Only send when video has dimensions
      if (!videoEl.videoWidth || !videoEl.videoHeight) return;
      try {
        await holistic.send({ image: videoEl });
      } catch (err) {
        const message = String(err && err.message ? err.message : err);
        if (message.toLowerCase().includes("webgl")) {
          handleWebGLFailure(message);
        } else {
          // eslint-disable-next-line no-console
          console.warn("Holistic send error:", err);
        }
      }
    },
    width: 960,
    height: 540,
  });
  camera.start();
}

async function handleWebGLFailure(message) {
  if (!state.degradedMode) {
    state.degradedMode = true;
    // Try lighter settings and smaller video
    try {
      holistic.setOptions({
        modelComplexity: 0,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    } catch (_) {}
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 } },
        audio: false,
      });
      videoEl.srcObject = stream;
      await videoEl.play();
    } catch (_) {}
    try {
      playBeep({ frequency: 440, durationMs: 100, type: "sine" });
    } catch (_) {}
    console.warn(
      "WebGL issue detected; switched to compatibility mode:",
      message
    );
  }
}

// Resize observer to keep overlay in sync
function syncCanvasSize() {
  const rect = videoEl.getBoundingClientRect();
  canvasEl.style.width = `${rect.width}px`;
  canvasEl.style.height = `${rect.height}px`;
}
window.addEventListener("resize", syncCanvasSize);

// Init on load
window.addEventListener("DOMContentLoaded", async () => {
  timerDisplay.textContent = formatMs(state.durationMs);
  try {
    await initCameraAndModel();
  } catch (e) {
    console.error(e);
    alert("Camera permission is required for Focus Coach.");
  }
  syncCanvasSize();
});
