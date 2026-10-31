import { FILM, CHAPTERS, createFilm } from './film.mjs';

const canvas = document.querySelector('#film');
const ctx = canvas.getContext('2d');
const audio = document.querySelector('#audio');
const timeline = document.querySelector('#timeline');
const playButton = document.querySelector('#play');
const centerPlay = document.querySelector('#center-play');
const notice = document.querySelector('#notice');
const logo = new Image();
logo.src = './assets/logo.png';
await logo.decode();
await Promise.all([400, 500, 600, 700, 800].map((weight) => document.fonts.load(`${weight} 48px Inter`)));
await document.fonts.ready;
const film = createFilm({ logo });
let time = 0;
let playing = false;
let startedAt = 0;
let startTime = 0;
let animation = 0;

const format = (s) => `0:${String(Math.floor(s)).padStart(2, '0')}`;
const chapterButtons = CHAPTERS.map((chapter) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chapter';
  const stamp = document.createElement('small'); stamp.textContent = format(chapter.time);
  const title = document.createElement('span'); title.textContent = chapter.title;
  button.append(stamp, title);
  button.setAttribute('aria-label', `Preview ${chapter.title}`);
  // When paused, show a readable pose instead of an empty entrance frame.
  button.addEventListener('click', () => seek(playing ? chapter.time + 0.01 : chapter.poster));
  document.querySelector('#chapters').append(button);
  return button;
});

function draw() {
  film.render(ctx, time);
  timeline.value = String(time);
  timeline.setAttribute('aria-valuetext', `${time.toFixed(1)} seconds of ${FILM.duration} seconds`);
  document.querySelector('#time').textContent = `${format(time)} / 0:30`;
  chapterButtons.forEach((button, i) => button.setAttribute('aria-current', String(time >= CHAPTERS[i].time && time < CHAPTERS[i].end)));
}

function updatePlayback() {
  playButton.setAttribute('aria-label', playing ? 'Pause film' : time >= FILM.duration ? 'Replay film' : 'Play film');
  centerPlay.classList.toggle('hidden', playing);
  centerPlay.setAttribute('aria-label', time >= FILM.duration ? 'Replay film' : 'Play film');
  document.querySelector('#play-icon').setAttribute('d', playing ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M8 4.5v15l12-7.5z');
}

function tick(now) {
  if (!playing) return;
  time = Math.min(FILM.duration, startTime + (now - startedAt) / 1000);
  if (!audio.paused && Math.abs(audio.currentTime - time) > 0.12) audio.currentTime = time;
  draw();
  if (time >= FILM.duration) { pause(); return; }
  animation = requestAnimationFrame(tick);
}

async function play() {
  if (playing) return;
  if (time >= FILM.duration) time = 0;
  playing = true; startedAt = performance.now(); startTime = time;
  updatePlayback();
  audio.currentTime = time;
  audio.play().catch(() => { notice.textContent = 'Soundtrack is unavailable. The film will continue silently.'; });
  animation = requestAnimationFrame(tick);
}

function pause() {
  playing = false; cancelAnimationFrame(animation); audio.pause(); updatePlayback();
}

function seek(value) {
  time = Math.max(0, Math.min(FILM.duration, value));
  startTime = time; startedAt = performance.now(); audio.currentTime = time; draw();
}

playButton.addEventListener('click', () => playing ? pause() : play());
centerPlay.addEventListener('click', play);
document.querySelector('#restart').addEventListener('click', () => { seek(0); play(); });
timeline.addEventListener('input', () => seek(Number(timeline.value)));
document.querySelector('#sound').addEventListener('click', () => {
  audio.muted = !audio.muted;
  const button = document.querySelector('#sound');
  button.setAttribute('aria-label', audio.muted ? 'Unmute soundtrack' : 'Mute soundtrack');
  button.setAttribute('aria-pressed', String(audio.muted));
  document.querySelector('#sound-icon').setAttribute('d', audio.muted ? 'm16 9 6 6m0-6-6 6' : 'M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14');
});
document.querySelector('#fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      const stage = document.querySelector('#stage');
      await stage.requestFullscreen();
      stage.tabIndex = -1;
      stage.focus();
    }
  } catch { notice.textContent = 'Fullscreen is unavailable in this preview. Open the MP4 for fullscreen playback.'; }
});
document.addEventListener('fullscreenchange', () => {
  document.querySelector('#fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
});
canvas.addEventListener('click', () => { if (document.fullscreenElement) playing ? pause() : play(); });
document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement) return;
  if (event.code === 'Space') { event.preventDefault(); playing ? pause() : play(); }
  if (event.code === 'ArrowRight') { event.preventDefault(); seek(time + 5); }
  if (event.code === 'ArrowLeft') { event.preventDefault(); seek(time - 5); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  notice.textContent = 'Motion is paused. Choose a chapter or press Play when you’re ready.';
}
// An informative static frame is shown before intentional playback.
film.render(ctx, FILM.posterTime);
updatePlayback();
