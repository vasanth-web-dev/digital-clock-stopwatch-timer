(() => {
'use strict';
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');

/* Settings */
const settings = { theme: 'dark', sound: true, hour12: true };

function loadSettings() {
  try { Object.assign(settings, JSON.parse(localStorage.getItem('tempo'))); }
  catch { /* storage blocked or corrupt: keep defaults */ }
}
function saveSettings() {
  try { localStorage.setItem('tempo', JSON.stringify(settings)); }
  catch { /* storage blocked: settings last for this visit */ }
}
function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  $('themeBtn').textContent = settings.theme === 'dark' ? 'Light theme' : 'Dark theme';
  $('soundBtn').textContent = settings.sound ? 'Sound on' : 'Sound off';
  $('soundBtn').setAttribute('aria-pressed', settings.sound);
  $('formatBtn').textContent = settings.hour12 ? 'Use 24-hour time' : 'Use 12-hour time';
}
function toggleTheme() {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
  applySettings(); saveSettings();
}
function toggleSound() {
  settings.sound = !settings.sound;
  if (!settings.sound) stopAlertSound();
  else if (countdown.status === 'done') playAlertSound();
  applySettings(); saveSettings();
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { alert('Fullscreen is not available in this browser.'); }
}

/* Clock */
const formatTime = date => new Intl.DateTimeFormat('en-US', {
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: settings.hour12 ? 'h12' : 'h23'
}).format(date);

function updateDate(date) {
  $('clockDate').textContent = new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  }).format(date);
}
function updateClock() {
  const now = new Date();
  $('clockTime').textContent = formatTime(now);
  updateDate(now);
}
function toggleTimeFormat() {
  settings.hour12 = !settings.hour12;
  applySettings(); saveSettings(); updateClock();
}

/* Stopwatch: elapsed = saved time + (now - last start) */
const stopwatch = { status: 'idle', saved: 0, startedAt: 0, interval: null, laps: [] };

const elapsed = () => stopwatch.saved +
  (stopwatch.status === 'running' ? performance.now() - stopwatch.startedAt : 0);

function formatStopwatch(ms) {
  const cs = Math.floor(ms / 10);
  return `${pad(Math.floor(cs / 360000))}:${pad(Math.floor(cs / 6000) % 60)}:${pad(Math.floor(cs / 100) % 60)}.${pad(cs % 100)}`;
}
function updateStopwatchDisplay() {
  const { status } = stopwatch;
  $('swTime').textContent = formatStopwatch(elapsed());
  $('swStart').textContent = status === 'paused' ? 'Resume' : 'Start';
  $('swStart').disabled = status === 'running';
  $('swPause').disabled = $('swLap').disabled = status !== 'running';
  $('swReset').disabled = status === 'idle';
}
function startStopwatch() {
  if (stopwatch.status === 'running') return;
  stopwatch.startedAt = performance.now();
  stopwatch.status = 'running';
  clearInterval(stopwatch.interval);
  stopwatch.interval = setInterval(updateStopwatchDisplay, 31);
  updateStopwatchDisplay();
}
const resumeStopwatch = () => startStopwatch();
function pauseStopwatch() {
  if (stopwatch.status !== 'running') return;
  stopwatch.saved = elapsed();
  stopwatch.status = 'paused';
  clearInterval(stopwatch.interval);
  updateStopwatchDisplay();
}
function resetStopwatch() {
  clearInterval(stopwatch.interval);
  Object.assign(stopwatch, { status: 'idle', saved: 0, laps: [] });
  updateStopwatchDisplay(); renderLapHistory();
}
function recordLap() {
  if (stopwatch.status !== 'running') return;
  // Whole centiseconds, so lap times always add up to the shown total
  const total = Math.floor(elapsed() / 10) * 10;
  const previous = stopwatch.laps.at(-1)?.total ?? 0;
  stopwatch.laps.push({ total, time: total - previous });
  renderLapHistory();
}
function calculateLapStatistics() {
  const times = stopwatch.laps.map(lap => lap.time);
  if (!times.length) return null;
  return {
    fastest: Math.min(...times),
    slowest: Math.max(...times),
    average: times.reduce((a, b) => a + b, 0) / times.length
  };
}
function renderLapHistory() {
  const stats = calculateLapStatistics();
  for (const key of ['fastest', 'slowest', 'average'])
    $(key).textContent = stats ? formatStopwatch(stats[key]) : '–';
  $('lapEmpty').hidden = Boolean(stats);
  $('lapTable').hidden = !stats;
  const differ = stats && stats.fastest !== stats.slowest;
  $('lapBody').replaceChildren(...stopwatch.laps.map((lap, i) => {
    const row = document.createElement('tr');
    const tag = !differ ? '' : lap.time === stats.fastest ? 'fast' : lap.time === stats.slowest ? 'slow' : '';
    row.className = tag;
    const label = `${i + 1}${tag === 'fast' ? ' (fastest)' : tag === 'slow' ? ' (slowest)' : ''}`;
    for (const text of [label, formatStopwatch(lap.time), formatStopwatch(lap.total)])
      row.insertCell().textContent = text;
    return row;
  }).reverse());
}

/* Countdown: remaining = target end time - now */
const countdown = { status: 'idle', duration: 0, remaining: 0, endAt: 0, interval: null };
const fields = ['hours', 'minutes', 'seconds'].map($);
let audioContext, alertInterval;

function readDuration() {
  const values = fields.map(f => f.validity.badInput ? NaN : Number(f.value || 0));
  const valid = values.every((v, i) => Number.isInteger(v) && v >= 0 && v <= [99, 59, 59][i]);
  if (!valid) return { error: 'Use whole numbers: hours 0–99, minutes and seconds 0–59.' };
  const ms = (values[0] * 3600 + values[1] * 60 + values[2]) * 1000;
  return ms ? { ms } : { error: 'Enter a duration longer than zero.' };
}
function updateCountdownDisplay() {
  const { status } = countdown;
  if (status === 'running') {
    countdown.remaining = Math.max(0, countdown.endAt - Date.now());
    if (countdown.remaining === 0) return handleTimerCompletion();
  }
  const s = Math.ceil(countdown.remaining / 1000);
  const text = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  $('cdTime').textContent = text;
  document.title = status === 'running' ? `${text} - Tempo` : status === 'done' ? "Time's Up! - Tempo" : 'Tempo: Clock, Stopwatch and Timer';
  const almost = (status === 'running' || status === 'paused') &&
    countdown.remaining <= Math.min(10000, countdown.duration * 0.2);
  $('timer').classList.toggle('almost', almost);
  $('timer').classList.toggle('done', status === 'done');
  $('cdStart').textContent = status === 'paused' ? 'Resume' : 'Start';
  $('cdStart').disabled = status === 'running' || status === 'done';
  $('cdPause').disabled = status !== 'running';
  $('cdDismiss').hidden = status !== 'done';
  fields.forEach(f => f.disabled = status !== 'idle');
}
function run() {
  countdown.endAt = Date.now() + countdown.remaining;
  countdown.status = 'running';
  clearInterval(countdown.interval);
  countdown.interval = setInterval(updateCountdownDisplay, 200);
  updateCountdownDisplay();
}
function startCountdown() {
  if (countdown.status === 'paused') return resumeCountdown();
  if (countdown.status !== 'idle') return;
  const { ms, error } = readDuration();
  $('cdMessage').textContent = error ?? '';
  if (error) return;
  countdown.duration = countdown.remaining = ms;
  prepareAudio();
  // Ask on a user action; refusal or lack of support is fine
  try { if (Notification.permission === 'default') Notification.requestPermission(); } catch {}
  run();
}
function resumeCountdown() { if (countdown.status === 'paused') run(); }
function pauseCountdown() {
  if (countdown.status !== 'running') return;
  countdown.remaining = Math.max(0, countdown.endAt - Date.now());
  if (!countdown.remaining) return handleTimerCompletion();
  countdown.status = 'paused';
  clearInterval(countdown.interval);
  updateCountdownDisplay();
}
function resetCountdown() {
  clearInterval(countdown.interval);
  stopAlertSound();
  countdown.status = 'idle';
  countdown.remaining = countdown.duration;
  $('cdMessage').textContent = '';
  updateCountdownDisplay();
}
function clearCountdown() {
  countdown.duration = 0;
  fields.forEach(f => f.value = '');
  resetCountdown();
}
function handleTimerCompletion() {
  clearInterval(countdown.interval);
  countdown.status = 'done';
  countdown.remaining = 0;
  switchTab('timer');
  $('cdMessage').textContent = "Time's Up!";
  updateCountdownDisplay();
  playAlertSound();
  try { if (Notification.permission === 'granted') new Notification("Time's Up!"); } catch {}
}
function prepareAudio() {
  try { audioContext ??= new AudioContext(); audioContext.resume(); }
  catch { /* no Web Audio: the visual alert still works */ }
}
function beep() {
  if (!audioContext) return;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.frequency.value = 880;
  gain.gain.value = 0.15;
  osc.connect(gain).connect(audioContext.destination);
  osc.start();
  osc.stop(audioContext.currentTime + 0.3);
}
function playAlertSound() {
  stopAlertSound();
  if (!settings.sound) return;
  prepareAudio(); beep();
  alertInterval = setInterval(beep, 800);
}
function stopAlertSound() { clearInterval(alertInterval); }

/* Tabs and keyboard */
let activeTab = 'clock';
function switchTab(name) {
  activeTab = name;
  document.querySelectorAll('[role="tab"]').forEach(tab => {
    const on = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', on);
    $(tab.dataset.tab).hidden = !on;
  });
}
function handleKeyboardShortcuts(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select')) return;
  const key = e.key.toLowerCase();
  // Let Enter activate a focused button as usual
  if (key === 'enter' && e.target.closest('button')) return;
  const actions = {
    clock: {},
    stopwatch: {
      ' ': () => stopwatch.status === 'running' ? pauseStopwatch() : startStopwatch(),
      l: recordLap, r: resetStopwatch
    },
    timer: { enter: startCountdown, p: pauseCountdown, r: resetCountdown }
  };
  const action = key === 'c' ? () => switchTab('clock') : actions[activeTab][key];
  if (!action) return;
  e.preventDefault(); // also stops Space scrolling or clicking a focused button
  if (!e.repeat) action();
}

/* Start up */
const clicks = {
  themeBtn: toggleTheme, soundBtn: toggleSound, fullBtn: toggleFullscreen, formatBtn: toggleTimeFormat,
  swStart: () => stopwatch.status === 'paused' ? resumeStopwatch() : startStopwatch(),
  swPause: pauseStopwatch, swLap: recordLap, swReset: resetStopwatch,
  cdStart: startCountdown, cdPause: pauseCountdown, cdReset: resetCountdown,
  cdClear: clearCountdown, cdDismiss: resetCountdown
};
Object.entries(clicks).forEach(([id, fn]) => $(id).addEventListener('click', fn));
document.querySelectorAll('[role="tab"]').forEach(tab =>
  tab.addEventListener('click', () => switchTab(tab.dataset.tab)));
document.addEventListener('keydown', handleKeyboardShortcuts);
document.addEventListener('visibilitychange', () => {
  updateClock(); updateStopwatchDisplay(); updateCountdownDisplay();
});

loadSettings(); applySettings(); switchTab('clock');
updateClock(); setInterval(updateClock, 250);
updateStopwatchDisplay(); updateCountdownDisplay();
})();
