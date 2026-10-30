# Delivery validation report — v1.2, 2026-10-30

Environment: Linux container, Node 24.22.1, npm 11.9.0, Python 3.12.14, FFmpeg available. Windows 10/11 is the intended deployment target, not an environment exercised in this delivery. The installation guide specifies Python 3.11 for the optional ML stack. Base Python dependency pins were installed into a project virtual environment for final checks. JavaScript dependencies were installed from npm and package-lock.json is included.

## Executed and passed

- 41 Node/TypeScript unit tests: all 16 speaker masks (including middle neighbors); single-chair-plate schema rejection of legacy arrays; centered default solo views; middle-pair-to-three-speaker scheduling; half-open lookup; overlap persistence; silence holding; single-speaker solo selection; speech mouth priority; emotion disabling and manual expression retention; laughter ends/restores mouth; independent silent neighbor; deterministic state; nonzero window invariance; optional shape fallbacks; manual event/speech/shot overrides; negative/zero/reversed ranges; ordering/shot coverage; shared-set layer configuration; uniform face-distance scaling on both axes; focal point/pan mapping; zoom cap and edge clamping; wide identity; smooth and interrupted transitions; deterministic camera evaluation; nonzero chunk continuity; legacy override migration and invalid camera rejection.
- `tsc --noEmit`, including renderer, orchestration scripts and tests.
- Python compilation of all analysis scripts.
- 10 Python tests: interval crop/shift, zero-overlap boundary, merging, separate visemes, laughter score hysteresis, no-laughter negative case, speech fraction, actionable missing assets, final AAC/video mux, real stereo mixing with +250/-250 ms offsets and duration/peak assertions.
- Demo generation: 20-second, four-track synthetic tone fixture and explicitly geometric PNG art.
- Demo asset validation: 24 unique images, no required image errors; advisory about baked-in facial features.
- Base setup check in demo mode (no Rhubarb/ML requirement).
- Remotion webpack bundle of the React composition.

## Attempted, not completed

`npm run test:smoke`: the source bundled and the render command reached composition selection. This host disallowed the local rendering server's network-interface enumeration:

```
SystemError: uv_interface_addresses returned Unknown system error 1
```

Chrome Headless Shell download was initiated. The 5-second Remotion MP4 was **not produced**. The passing FFmpeg mux test is a separate technical audio/video test; it is not evidence that Remotion rendering passed. No generated MP4 is included as a claimed successful end-to-end preview.

## Not executed here

- Windows installation, PowerShell/Explorer workflow on a Windows desktop.
- Rhubarb against real Serbian speech (the phonetic invocation follows the official CLI).
- Silero / YAMNet / emotion2vec heavyweight inference, model downloads and optional Windows dependency compatibility.
- Real avatar asset alignment, screenshot-level composition QA or multi-hour export/resume under load.
- A listening assessment of the user's recordings (none were provided).

## First local acceptance run

1. Follow README §2.1–2.3 and run `npm run setup:check -- --demo`.
2. `npm run demo` → `npm run preview -- --session demo`; inspect wide, pair and solo using forcedScene. Listen for tones.
3. `npm run test:smoke`; inspect `output/demo-smoke.mp4` and `.validation.json` for video/audio streams and 5-second duration.
4. Install Rhubarb/Silero; copy real assets and four synchronized WAVs; validate and analyze.
5. Inspect diagnostics for optional model availability. Generate a short real-speech sample and assess lip timing near the start and near the end of the episode.
6. Disable emotions, render that sample again, and verify AI expressions disappear while lip sync remains.
7. Run full export only after those checks. For resume testing, use a short test session and `render.chunkSec:5`, interrupt after one completed chunk, then rerun and check the cache-resume message.

## Scope boundaries

This v1 includes runnable implementations, not a placeholder hook for emotion/laughter, but the optional adapters remain unverified against installed model weights here. They fall back with diagnostics rather than making up detections. Rendering has no completed end-to-end QA result in this environment. Full-hour normalized timelines are held in the orchestrator; audio decoding/model windows and browser props are bounded. No infinite-duration memory guarantee is claimed.

Camera target changes use persistence/hold rules, not semantic/pause lookahead. There is no drag editor, waveform inspector, gaze rig, automatic facial unpainting or drift correction. Deterministic blinking includes periodic double blinks; subtle listening movement is procedural. All presets crop the same complete set; no diagonal split or alternate room exists. Camera moves interpolate a uniform parent transform. Precise seating/perspective requires aligning the actual supplied art once in the main set. Optional Python transitive dependencies are not a fully reproducible hash-locked Windows environment.

The v1.2 smoke render was retried and reached the same host network-interface error after successful bundling. No completed Remotion video render is claimed for this revision.
