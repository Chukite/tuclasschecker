# Study Report — In focus

**Kinetic cut 02.** A complete rebuild following the user's attached *Apple
Business Essential Ads (Alight Motion)* reference: short verbal beats, oversized
type, moving text walls, whip-pans, scale changes, circular wipes, and an original
electronic score with sound accents at the visual edit points.

The user's supplied `icon_1.png` is preserved unchanged in `assets/logo.png`.
The film remains English and 16:9.

## Deliverables

- `renders/study-report-kinetic-v2.mp4` — 30 seconds, 1920 × 1080, 60 fps,
  H.264 High, stereo AAC at 48 kHz / 256 kbps, web-streamable MP4.
- `renders/poster.jpg` — the Study Report reveal.
- `renders/storyboard.jpg` — nine representative chapter frames.
- `renders/scene-01.png` through `scene-09.png` — full-resolution stills.
- `renders/soundtrack.wav` — original 120-BPM electronic score and sound design.
- `index.html` — interactive local preview with seeking, chapter navigation,
  playback, audio, fullscreen, transcript, and final-video download.

The full render averages four temporal samples per output frame using a
187-degree shutter. Stationary type stays sharp; fast moves have natural motion
blur. The browser preview runs the same scene code without temporal sampling.

## Run

This standalone project requires Node.js 20+ and leaves the web app untouched.

```powershell
cd ads/study-report
npm install
npm run preview
# Open http://127.0.0.1:4188

npm run render
# Faster 1280 × 720 / 30 fps draft, without temporal motion blur:
node render.mjs --draft
```

Playback starts only on request. Space toggles playback; left/right arrows seek
five seconds. Paused chapter selection shows a settled frame, which also works
with reduced-motion preferences. Native controls keep their usual keyboard
behavior.

## Edit

- `film.mjs`: all copy, chapter timing, layout, colors, and deterministic motion.
- `soundtrack.mjs`: drums, bass, musical motif, transitions, and final logo notes.
- `render.mjs`: font loading, exposure sampling, stills, and MP4 encoding.
- `player.mjs`: interactive controls; the film source is shared with the renderer.

| Time | Sequence |
| --- | --- |
| 0–3.5 s | One degree. A lot of moving parts. |
| 3.5–6 s | Courses. Credits. Choices. |
| 6–10 s | And one big question. Am I on track? Let's make it clear. |
| 10–13 s | Introducing Study Report. |
| 13–16.5 s | Completed, in-progress, and planned credit numbers sweep past. |
| 16.5–19 s | A segmented ring reveals 6 credits still to plan. |
| 19–21 s | Know what's next: two three-credit gaps. |
| 21–23.5 s | Print. Meet. Plan. Ready for your advisor. |
| 23.5–26 s | Less guesswork. More clarity. |
| 26–30 s | Supplied logo, Study Report, and the call to action. |

## Assets and feature accuracy

Inter is from the [official Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/inter)
under the bundled SIL Open Font License (`assets/Inter-OFL.txt`). Static
400/500/600/700/800-weight display instances at optical size 32 are named
**Inter Film** and included so browser and native rendering use the same font
metrics. No Apple font, logo, audio, footage, or text is included in the output.
The reference informed timing and motion vocabulary. All music and effects are
synthesized by `soundtrack.mjs`; no third-party samples are used.

Claims were checked against `StudyReportPage.tsx`, `GraduationProgress.tsx`, and
`StudyPlanGaps.tsx` in the app: credit progress, plan gaps, and Print advisor report.
The visuals are motion artwork with illustrative student data, not a recording
of an account. The print artwork is simplified for the film.

The sample plan is internally consistent: 120 required credits, 72 completed,
18 in progress, 24 planned, and 6 still to plan. Completion is 60%. Each ring
segment represents 6 credits. Its dashed red segment is still to plan. The two
three-credit gaps represent general education and free electives. Curriculum
coverage varies with the selected program. The final frame states the sign-in
requirement; the hostname comes from the project documentation.

Generated media, dependencies, reference-analysis files, and the preserved first
cut live in ignored folders. Source and assets are kept in this standalone folder.
