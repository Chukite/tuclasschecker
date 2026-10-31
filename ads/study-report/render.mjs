import { mkdir, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import ffmpeg from 'ffmpeg-static';
import { FILM, CHAPTERS, createFilm } from './film.mjs';
import { createSoundtrack } from './soundtrack.mjs';

const directory = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(directory, 'renders');
await mkdir(output, { recursive: true });

// System Arial is used only in the storyboard captions. Film typography is
// supplied as static Inter Film instances for consistent preview/export metrics.
if (process.platform === 'win32') {
  for (const filename of ['arial.ttf', 'arialbd.ttf']) {
    const font = path.join(process.env.WINDIR ?? 'C:/Windows', 'Fonts', filename);
    if (existsSync(font)) GlobalFonts.registerFromPath(font, 'Arial');
  }
}
for (const weight of [400, 500, 600, 700, 800]) {
  const registered = GlobalFonts.registerFromPath(path.join(directory, 'assets', `InterFilm-${weight}.ttf`), 'Inter');
  if (!registered) throw new Error(`Missing film font: InterFilm-${weight}.ttf`);
}
const logo = await loadImage(path.join(directory, 'assets', 'logo.png'));
const film = createFilm({ logo });
const draft = process.argv.includes('--draft');
const width = draft ? 1280 : FILM.width;
const height = draft ? 720 : FILM.height;
const fps = draft ? 30 : FILM.fps;
const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');
const exposure = createCanvas(width, height);
const exposureCtx = exposure.getContext('2d');
function renderFrame(seconds, motionBlur = false) {
  const samples = motionBlur ? 4 : 1;
  for (let sample = 0; sample < samples; sample++) {
    const time = Math.max(0, seconds - (sample / samples) * (0.52 / fps));
    film.render(exposureCtx, time);
    ctx.globalAlpha = 1 / (sample + 1);
    ctx.drawImage(exposure, 0, 0);
  }
  ctx.globalAlpha = 1;
}

const stillTimes = CHAPTERS.map((chapter) => chapter.poster);
for (let i = 0; i < stillTimes.length; i++) {
  film.render(ctx, stillTimes[i]);
  await writeFile(path.join(output, `scene-${String(i + 1).padStart(2, '0')}.png`), await canvas.encode('png'));
}
film.render(ctx, FILM.posterTime);
await writeFile(path.join(output, 'poster.jpg'), await canvas.encode('jpeg', 94));

// True 16:9 thumbnails preserve every scene's composition.
const sheet = createCanvas(1440, Math.ceil(stillTimes.length / 2) * 434 + 14);
const sheetCtx = sheet.getContext('2d');
sheetCtx.fillStyle = '#151519'; sheetCtx.fillRect(0, 0, sheet.width, sheet.height);
for (let i = 0; i < stillTimes.length; i++) {
  film.render(ctx, stillTimes[i]);
  const x = (i % 2) * 720 + 16;
  const y = Math.floor(i / 2) * 434 + 15;
  sheetCtx.drawImage(canvas, x, y, 688, 387);
  sheetCtx.font = '18px Arial'; sheetCtx.fillStyle = '#c9c9d0';
  sheetCtx.fillText(`${stillTimes[i].toFixed(1)}s  /  ${CHAPTERS[i].title}`, x + 2, y + 416);
}
await writeFile(path.join(output, 'storyboard.jpg'), await sheet.encode('jpeg', 90));
const audio = path.join(output, 'soundtrack.wav');
await createSoundtrack(audio, FILM.duration);
console.log(`${stillTimes.length} chapter stills, storyboard, poster and original score saved in ${output}`);
if (process.argv.includes('--stills')) process.exit(0);

if (!ffmpeg || !existsSync(ffmpeg)) throw new Error('FFmpeg is missing. Run npm install in ads/study-report.');
const videoName = draft ? 'study-report-kinetic-draft.mp4' : 'study-report-kinetic-v2.mp4';
const video = path.join(output, videoName);
const args = [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${width}x${height}`,
  '-framerate', String(fps), '-i', 'pipe:0', '-i', audio,
  '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-profile:v', 'high',
  '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
  '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=9',
  '-movflags', '+faststart', '-t', String(FILM.duration),
  '-metadata', `title=${FILM.title}`, '-metadata', 'artist=TU Class Check', video,
];
const encoder = spawn(ffmpeg, args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
let encoderError = '';
encoder.stderr.on('data', (chunk) => { encoderError += chunk.toString(); });
const finished = new Promise((resolve, reject) => {
  encoder.once('error', reject);
  encoder.once('close', (code) => code === 0 ? resolve() : reject(new Error(`FFmpeg failed (${code}): ${encoderError}`)));
});
finished.catch(() => {});
encoder.stdin.on('error', () => {});
const started = Date.now();
for (let frame = 0; frame < FILM.duration * fps; frame++) {
  renderFrame(frame / fps, !draft);
  // Keep only one native pixel buffer in flight until the encoder consumes it.
  await new Promise((resolve, reject) => {
    const pixels = canvas.data();
    encoder.stdin.write(pixels, (error) => error ? reject(error) : resolve());
  });
  if (frame % 20 === 0 && global.gc) global.gc();
  if (frame % (fps * 3) === 0) console.log(`Rendered ${(frame / fps).toFixed(0)} / ${FILM.duration}s · elapsed ${Math.round((Date.now() - started) / 1000)}s`);
}
encoder.stdin.end();
await finished;
const info = await stat(video);
await writeFile(path.join(output, 'manifest.json'), JSON.stringify({
  title: FILM.title, file: videoName, width, height, fps, seconds: FILM.duration,
  revision: FILM.revision, frames: FILM.duration * fps, bytes: info.size,
  motionBlur: draft ? 'None in draft' : '4 temporal samples, 187-degree shutter',
  audio: 'Original percussion-led stereo score, AAC 48 kHz / 256 kbps',
  logo: 'User-supplied icon_1.png, preserved without alteration',
  illustrativeData: { required: 120, completed: 72, inProgress: 18, planned: 24, stillToPlan: 6 },
  chapters: CHAPTERS,
}, null, 2) + '\n');
console.log(`Finished ${video} (${(info.size / 1048576).toFixed(1)} MB)`);
