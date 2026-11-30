# Animated Podcast — four speakers, Serbian phonetic lip sync

A local Python + React/TypeScript + Remotion project that turns **four already synchronized, cleaned WAV files** and **your existing PNG artwork** into an animated MP4. No transcription, translation, word interpretation, or cloud audio uploads. Rhubarb is explicitly invoked with `-r phonetic` for Serbian and mixed-language recordings.

**Updated v1.4: one horizontal row, one four-chair plate, and proportional cameras.** Camera configuration is in §5. **For this update start with [docs/UPGRADE_1_4.md](docs/UPGRADE_1_4.md): install instructions, no body motion, instant cuts, two-second speaker grace and calmer scene selection.**

**Start here:** install the base tools (§2), run the geometric demo (§3), copy your artwork/audio (§4), align the scene (§5), then analyze and export (§7). Do not run directly inside the ZIP: right-click → **Extract All** first.

**Emotion is enabled by default**, as requested. To turn it off, change `analysis.emotion.enabled` to `false` in `config/project.json`. This stops future inference **and hides previously generated AI emotion expressions when you next preview/render**. It leaves phonetic lip sync, blinking, emphasis, camera direction, laughter, and manually authored expressions available. See §6 for the independent controls.

This is a source-code delivery, not a bundled Windows executable. Third-party programs, Python/Node packages and optional model weights are installed using the steps below; your artwork/recordings are not included. The included demo is labeled synthetic geometry and tones.

## 1. What is implemented and what was verified

- Four independent speaker timelines; multiple mouths animate simultaneously.
- One shared set: solo for one speaker, pair for two neighbors, wide for nonadjacent overlap; instant camera cuts with proportional framing.
- Whole-avatar motion with a flattened base, or separate body/head art with facial layers attached to the head.
- Phonetic A–H/X mouth cues, deterministic blinks, quiet idle/listening motion, speech bob, emphasis, laughter and expression presets.
- Optional local Silero, YAMNet and emotion2vec adapters; raw results, timestamped editable events, cached chunk analysis.
- Configuration and override validation, asset validation, bounded preview/render windows, resumable video chunks, a single final AAC encode after video concatenation.
- Final audio mix from original synchronized WAVs, per-track offsets/faders, silence padding and a limiter with latency compensation. Original WAVs are never edited.

**Verification:** 38 TypeScript unit tests plus TypeScript compilation and 10 Python/unit/media tests passed in the delivery environment. Demo asset generation, asset validation, stereo mixing, positive/negative audio offsets, FFmpeg AAC/video mux and duration checks passed. Remotion bundling succeeded. The full Remotion MP4 smoke test was attempted but blocked by this host's network-interface permissions (`uv_interface_addresses`); it did not complete. Windows execution, real Serbian lip-sync accuracy and heavyweight ML inference have **not** been tested here. See `docs/TEST_REPORT.md` for the precise scope. Run `npm run test:smoke` on your PC before spending time on the full episode.

## 2. Install on Windows 10/11 x64

Windows 11 x64 is recommended; scripts target Windows 10/11 x64 PowerShell. Keep the project somewhere simple, such as `C:\Podcast\animated-podcast`, outside OneDrive. Administrator rights are not needed for ordinary project commands. Allow several GB for software/models and much more for long video exports; 16 GB RAM is a reasonable starting point, 32 GB is useful for optional ML. CPU-only is supported; CUDA is not required.

### 2.1 Node.js

1. Open <https://nodejs.org/en/download> and select the **24.x LTS Windows x64 installer**. Use 24.x for this package's tested Node major, even if the site promotes a newer LTS.
2. Install with the normal defaults, including PATH. Open a **new** PowerShell window.
3. Check:

```powershell
node --version
npm.cmd --version
```

The delivery environment used Node 24.22.1 / npm 11.9.0. Package versions are fixed in `package.json`; `package-lock.json` pins the resolved JavaScript dependency tree. All Remotion packages use the same version, 4.0.539. Do not update just one Remotion package.

### 2.2 Python 3.11 and a project virtual environment

Install the **Python install manager** from <https://www.python.org/downloads/> (official Windows instructions: <https://docs.python.org/3/using/windows.html>). Open a new terminal and install the 3.11 runtime:

```powershell
pymanager install 3.11
py -3.11 --version
cd C:\Podcast\animated-podcast
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r analysis\requirements.txt
npm.cmd ci
```

If you already have Python 3.11 and the older Python launcher, skip `pymanager install`; `py -3.11` should work. If it does not, install the manager or run your Python 3.11 executable by its full path.

**No virtual-environment activation is needed.** The launcher automatically uses `.venv\Scripts\python.exe`. This avoids PowerShell activation-policy errors. Likewise, use `npm.cmd` if Windows refuses `npm.ps1`; do not disable your machine's script policy. All `npm run ...` commands below can be written as `npm.cmd run ...`.

For an existing different environment, you may explicitly set:

```powershell
$env:PYTHON_PATH = 'C:\MyEnvironments\podcast\Scripts\python.exe'
```

This setting lasts only in that terminal. Otherwise leave it unset.

### 2.3 FFmpeg and ffprobe

1. Open <https://ffmpeg.org/download.html> → **Windows EXE Files** → the linked gyan.dev Windows builds.
2. Download the **release essentials ZIP**. Extract it; find the folder containing `ffmpeg.exe`, `ffprobe.exe` and `ffplay.exe` (normally `bin`).
3. Copy the extracted distribution into `C:\Tools\ffmpeg`, so the executable paths are `C:\Tools\ffmpeg\bin\ffmpeg.exe` and `...\ffprobe.exe`.
4. Start menu → search **Edit environment variables for your account** → select your user `Path` → Edit → New → add `C:\Tools\ffmpeg\bin` → OK.
5. Open a new terminal and check:

```powershell
ffmpeg -version
ffprobe -version
```

Alternative without PATH: set `ffmpeg` and `ffprobe` in `config/project.json` to absolute paths using forward slashes, for example `C:/Tools/ffmpeg/bin/ffmpeg.exe`. Base media tests use the PATH commands, so adding PATH is simplest. Use a modern build with libx264, AAC, FLAC and the `alimiter` latency option.

### 2.4 Rhubarb (required for real speech, not the demo)

1. Open <https://github.com/DanielSWolf/rhubarb-lip-sync/releases>.
2. Download the Windows ZIP (not the source-code ZIP); 1.14.0 is a suitable known release.
3. Extract **the entire release**, preserving its companion files/folders.
4. Put the extracted contents inside `animated-podcast\tools\rhubarb\` so this exact file exists:

```text
tools/rhubarb/rhubarb.exe
```

5. Check from the project folder:

```powershell
.\tools\rhubarb\rhubarb.exe --version
.\tools\rhubarb\rhubarb.exe --help
```

The configured default is `tools/rhubarb/rhubarb.exe`. If installed elsewhere, edit `rhubarb` in `config/project.json`, or use:

```powershell
$env:RHUBARB_PATH = 'C:\Tools\Rhubarb\rhubarb.exe'
```

The pipeline checks that `--help` advertises `phonetic`. It runs:

```text
rhubarb.exe -r phonetic -f json --extendedShapes GHX -o output.json analysis-copy.wav
```

There is deliberately no transcript option or English-recognizer setting in this project.

### 2.5 Install speech detection

Use the same terminal in the project root:

```powershell
.\.venv\Scripts\python.exe -m pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r analysis\requirements-vad.txt
npm.cmd run setup:check
```

Silero's model is distributed with its Python package and loaded through ONNX. Missing Silero is an actionable error, rather than quietly substituting poor VAD. For an explicit lightweight fallback, set `analysis.vad.engine` to `"energy"`; it will work without Silero, but will confuse some noise/bleed with speech. It is not equivalent to speech recognition. `setup:check` checks Silero for the standard setup; use `-- --demo` for base-tool checks only.

### 2.6 Optional AI emotions and laughter (enabled in config by default)

Install these **after the base demo works**. They are independent add-ons; neither is necessary for phonetic mouth movement. Missing dependencies/weights result in a recorded warning and neutral/no-laughter fallback, not fabricated model output.

For local emotion inference:

```powershell
.\.venv\Scripts\python.exe -m pip install -r analysis\requirements-emotion.txt
npm.cmd run models:download -- --emotion
```

For automatic laughter:

```powershell
.\.venv\Scripts\python.exe -m pip install -r analysis\requirements-laughter.txt
npm.cmd run models:download -- --laughter
```

These are explicit online download commands. emotion2vec+ large is a substantial model; allow several GB of disk space and time. Check its model-specific license before commercial use (see §11). TensorFlow/ML packages may require the Microsoft Visual C++ x64 redistributable: <https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist>.

Weights go to `models/emotion2vec_plus_large/` and `models/yamnet/`. Analysis loads those **local paths**. If downloads fail, fix the connection and rerun the download command; don't copy an HTML download error page into the model directory. Install/download first, then rerun `analyze` to populate detections. Optional package pins are supplied but have not been exercised as a full Windows ML stack here; dependency conflicts are a limitation to check before a long recording. There is no requirement to install GPU packages.

## 3. Prove the base installation with the demo

After §2.1–2.3 (Python base requirements, Node and FFmpeg):

```powershell
npm.cmd run setup:check -- --demo
npm.cmd run demo
npm.cmd run preview -- --session demo
```

Open the local URL printed by Remotion Studio, select **Podcast**, and press Play. You should see colored geometric avatars and hear synthetic tones. This tests independent timing and layering, **not Serbian speech quality**. Stop Studio in PowerShell with Ctrl+C.

Then:

```powershell
npm.cmd run test:smoke
```

This renders seconds 9–14 of the demo and writes `output/demo-smoke.mp4` plus its `.validation.json`. It checks that the MP4 contains audio and has the expected duration. The first render may download Chrome Headless Shell; allow the download. Subsequent renders reuse it. Test both picture and sound in a normal video player.

`demo` uses `config/demo.json`, `public/demo-assets/`, `public/sessions/demo/` and `data/demo/`. It **never fills in missing production artwork**. Re-running it regenerates synthetic assets and timing; it preserves existing demo overrides. To make lasting demo layout changes, edit `config/demo.json` after generating it, then preview without re-running `demo`.

## 4. Put your files in these exact places

In Explorer enable **View → Show → File name extensions**. Avoid accidental names such as `speaker1.wav.wav` or `base.png.png`. PNG means a real PNG, not a JPEG renamed to `.png`.

```text
animated-podcast/
  config/
    project.json                <- art mappings, scene X/Y, audio settings, AI switches
    animation.json              <- motion strengths and display switches
    director.json               <- camera timing
  public/
    assets/
      background.png            <- the ONE complete room view
      table.png                 <- ONE transparent foreground table
      chair.png                 <- ONE transparent image containing ALL FOUR chairs
      avatars/
        p1/
          base.png
          eyes/normal.png       <- REQUIRED
          eyes/closed.png       <- REQUIRED blink art
          eyes/half.png         <- optional
          eyes/happy.png        <- optional
          eyes/wide.png         <- optional
          eyebrows/normal.png   <- REQUIRED
          eyebrows/raised.png   <- optional
          eyebrows/one_raised.png
          eyebrows/furrowed.png
          eyebrows/relaxed.png
          mouth/A.png           <- REQUIRED, plus B/C/D/E/F
          mouth/B.png
          mouth/C.png
          mouth/D.png
          mouth/E.png
          mouth/F.png
          mouth/X.png           <- recommended resting mouth; falls back to A
        p2/                     <- same structure
        p3/
        p4/
    sessions/
      day01-session01/
        speaker1.wav
        speaker2.wav
        speaker3.wav
        speaker4.wav
        session.json            <- optional per-session audio mappings/offsets/faders
  tools/rhubarb/rhubarb.exe
  models/                       <- downloaded separately
  data/                         <- generated analysis and your overrides
  output/                       <- exported MP4s
```

The ZIP includes the empty production directories. Copy files into them; don't move your only originals. All asset paths in JSON are relative to `public/`, without an initial slash. Example: `"base": "assets/avatars/p1/base.png"`.

**Existing filenames are fine:** change the path strings in `config/project.json` instead of renaming art. For example, `speakers.p1.face.mouth.sprites.A` can be `"assets/avatars/p1/mouth/closed-lips.png"`. Case must match exactly for portability. Use forward slashes in JSON even on Windows.

To add optional `G.png`, `H.png`, `smile.png` or `laugh.png`, copy the files into the mouth folder **and add their mappings** in `speakers.pN.face.mouth.sprites`. Files are not discovered just from their names. Example additions:

```json
"G": "assets/avatars/p1/mouth/G.png",
"H": "assets/avatars/p1/mouth/H.png",
"smile": "assets/avatars/p1/mouth/smile.png",
"laugh": "assets/avatars/p1/mouth/laugh.png"
```

Add these inside the existing `sprites` object, with commas between entries. Missing G→F, H→C, laugh→D, smile→X/A, missing eyes/brows presets→normal. A–F, normal eyes, closed eyes and normal brows are mandatory.

Mouth drawings represent sound shapes, not particular letters in Serbian spelling:

| Cue | Draw this | Practical idea |
|---|---|---|
| A | Closed/compressed lips | M/B/P-like closure |
| B | Slightly parted, teeth close | Small speech opening |
| C | Moderately open | Mid-open vowel |
| D | Wide vertical opening | Large open vowel |
| E | Rounded opening | O-like shape |
| F | Puckered/protruding lips | U/W-like rounded shape |
| G | Upper teeth near lower lip | F/V-like contact; optional |
| H | Tongue visible near upper teeth | L-like articulation; optional |
| X | Relaxed resting mouth | Silence; can reuse A |

Your four WAVs are **parallel tracks**, not four consecutive parts. Keep their shared zero point. Do not remove leading silence, silence-trim, or independently time-stretch them. Different sample rates/bit depths are fine; FFmpeg reads them correctly. Shorter tails are padded. The software cannot prove alignment from durations: listen to shared transients/interruptions near the beginning and end. Existing Auphonic exports that removed different stretches of silence must be re-exported in sync.

Supply the four-chair image as one transparent layer at `set.chairs`. Use a separate transparent table layer to occlude the seated avatars. All shots reuse these same assets; see §5.

## 5. One set; configure camera pan and zoom here

**Version 1.4 uses exactly one world layout.** There are no separate pair backgrounds, diagonal seams, per-scene avatars, or duplicate face rigs. Every shot is a camera crop of the same `set`. This preserves positions, furniture perspective and facial proportions.

Everything is edited in **`config/project.json`**. Use a text editor such as VS Code; JSON does not allow comments or trailing commas.

### Asset dimensions: full canvas or cropped?

**You do not need all PNGs to be 1920×1080.** That is the virtual set coordinate system. Both formats work, but their placement settings differ.

| Asset | Recommended export | Configuration |
|---|---|---|
| Background | Opaque 1920×1080 | `set.background`: x=0, y=0, width=1920, height=1080 |
| Four chairs together | One transparent 1920×1080 PNG aligned with the background | `set.chairs`: x=0, y=0, width=1920, height=1080 (new default) |
| Table | Transparent 1920×1080 PNG aligned with the background | `set.table`: x=0, y=0, width=1920, height=1080 (new default) |
| Avatar | Transparent avatar-sized canvas; defaults use 600×800 | Match `speakers.pN.canvas` to your art; place with `set.avatars.pN` |
| Mouth, eyes, brows | Aligned overlays on the SAME canvas as that avatar, or cropped feature canvases | Full canvas: anchor x/y=0 and width/height=avatar canvas; cropped: set feature-local x/y/width/height |

Cropped chairs/table also work: for a 1600×500 crop intended to begin at world (160,580), set x=160, y=580, width=1600, height=500, fit="contain". Those coordinates are examples, not measured from your artwork. Keep width/height proportional to the original image. A cropped image retains no knowledge of its former canvas offset; enter that offset yourself. Do not independently tight-crop each mouth/eye variant: preserve a consistent feature canvas and alignment across variants.

If your avatars and facial overlays are all 1920×1080 already, keep them: set each speaker canvas to 1920×1080 and full-canvas face anchors to (0,0,1920,1080). If these are scene-aligned exports, start avatar placement at x=0,y=0,scale=1. Recenter `headPivot` over the actual head, then tune cameras. Animation rotates/scales around configured pivots, so a full-scene avatar canvas requires particular care. Never shrink a full-scene overlay into the default cropped mouth box. Avatar-local exports are easier to move independently.

Draw order is **background → four-chair plate → all avatars with faces → table**. The camera uniformly transforms this entire stack. The chair plate is never repeated. Table and chairs need real alpha transparency, not a baked checkerboard or white backdrop.

The default solo zoom is 3.2 with a maximum of 3.4. For the sample seat spacing it leaves a modest part of a neighbor visible; **20% is a visual preference, not a guaranteed automatic crop percentage**. Your actual body widths and transparent margins determine visibility. Adjust each preset by 0.1 and preview; camera clamping can limit centering near an edge.

### 5.1 Three room assets, one seating layout

Copy your files here:

```text
public/assets/background.png
public/assets/table.png
public/assets/chair.png
```

Their mappings are `set.background.path`, `set.table.path` and `set.chairs.path`. The four-chair image is drawn exactly ONCE using the rectangle in `set.chairs`. The table is drawn once above the avatars; chairs are behind them. The background is drawn once underneath everything. Keep table/chair transparency. Do not use the old array of four chair placements.

Place each person **once**, under `set.avatars`:

```json
"p1": {"x":90,"y":70,"scale":0.65,"flipX":false,"zIndex":10}
```

Repeat for p2–p4. Seat p1, p2, p3, p4 from LEFT TO RIGHT in a single horizontal row behind the table. Adjacency is based on these IDs, not inferred from X coordinates; keep that order when positioning them. Defaults are starting coordinates; the software cannot infer perspective from an unseen table image or rotate a flat front-facing avatar into a side view. A camera crop preserves your artwork's existing perspective; it does not invent another angle.

The virtual world is always **1920×1080**, including when output is 1280×720. X increases rightward, Y downward. `x/y` are the avatar canvas position before its uniform scale about its bottom center. To move p1 right by 20 px, add 20 to `set.avatars.p1.x`. To move him up by 20 px, subtract 20 from `.y`. `scale:0.72` uniformly reduces the assembled avatar to 72%. `flipX` mirrors the whole avatar and all attached features. Keep avatar `zIndex` in 3–99; chairs use 2, table 100.

`set.background`, `set.table` and `set.chairs` have `x`, `y`, `width`, `height`, `fit` and optional `flipX`. Use `fit:"contain"` to preserve image aspect ratio, or `cover` for a background that should fill its rectangle while cropping excess. `fill` can intentionally distort a furniture plate and should only be used if desired. These rectangles are art placement, not camera settings.

### 5.2 Camera presets: pan, centering and zoom

All camera values live under **`cameras`** in the same JSON:

```json
"cameras": {
  "WIDE": {
    "centerX": 960,
    "centerY": 540,
    "zoom": 1,
    "panX": 0,
    "panY": 0
  },
  "PAIR_12": {
    "centerX": 580,
    "centerY": 500,
    "zoom": 2,
    "panX": 0,
    "panY": 0
  },
  "PAIR_23": {
    "centerX": 960,
    "centerY": 500,
    "zoom": 2,
    "panX": 0,
    "panY": 0
  },
  "PAIR_34": {
    "centerX": 1340,
    "centerY": 500,
    "zoom": 2,
    "panX": 0,
    "panY": 0
  },
  "SOLO_1": {
    "centerX": 390,
    "centerY": 500,
    "zoom": 3.2,
    "panX": 0,
    "panY": 0
  },
  "SOLO_2": {
    "centerX": 770,
    "centerY": 500,
    "zoom": 3.2,
    "panX": 0,
    "panY": 0
  },
  "SOLO_3": {
    "centerX": 1150,
    "centerY": 500,
    "zoom": 3.2,
    "panX": 0,
    "panY": 0
  },
  "SOLO_4": {
    "centerX": 1530,
    "centerY": 500,
    "zoom": 3.2,
    "panX": 0,
    "panY": 0
  }
}
```

| Setting | Exact meaning | Example adjustment |
|---|---|---|
| `centerX` | World X point the camera aims at | Increase by 20 to look 20 world pixels farther right; scenery moves left |
| `centerY` | World Y point the camera aims at | Decrease by 20 to aim higher; scenery moves down |
| `zoom` | Uniform magnification of the **entire set** | 1 = whole world; 2 = twice the size; 2.5 = two-and-a-half times |
| `panX` | Fine horizontal screen-content offset, in virtual output pixels | +30 moves the entire image right by 30 px |
| `panY` | Fine vertical screen-content offset | −30 moves the entire image up by 30 px |

Use `centerX/centerY` for the subject you want centered; leave `panX/panY` at zero until you need a small composition correction. These two controls have intentionally different units: a 20-unit center change moves the image by `20 × zoom` screen pixels, while `panX:20` always moves it by 20 virtual screen pixels. At 720p those screen distances are uniformly reduced by 2/3.

The exact mapping, before edge clamping, is:

```text
screenX = (worldX - centerX) × zoom + 960 + panX
screenY = (worldY - centerY) × zoom + 540 + panY
```

Camera framing does not automatically follow a relocated avatar: if you move a person in `set.avatars`, retune that solo preset and the relevant pair preset.

### 5.3 How much should I zoom?

Tune using the **real assets**, not only these defaults:

| View | Starting zoom | What to frame |
|---|---:|---|
| WIDE | 1.0 | All four people and one table |
| Pair | 1.7–2.1 | Center between the two people; both heads completely visible |
| Solo | 2.8–3.4 | Center on the speaker's head/upper torso; a neighbor's shoulder is fine |

At zoom 2, the visible world rectangle is 960×540 pixels. At 2.5 it is 768×432. If two neighbors' centers are 370 world pixels apart, a solo centered on one can still show part of the other. That is normal and preferable to pushing zoom too far. Adjust each solo independently; you do **not** need a perfectly isolated talking head.

For a solo: start at zoom 3.2, center the face, check the top of the hair/headphones, then adjust centerY to retain enough upper torso/table. If too much neighbor is visible, increase zoom by **0.1** at a time; stop before cropping your speaker or making the image blurry. If the whole neighbor's face still remains at your chosen maximum, accept a wider composition or space the seats farther apart in the main set. A flat crop cannot simultaneously remove every neighbor and retain an arbitrarily wide view of the main person.

For a pair: aim halfway between their faces, increase zoom in **0.05–0.1** steps until people outside the selected pair are out of view. Check both heads at the final scale. There is no automatic face/shoulder detection; the camera respects your configured crop.

### 5.4 Zoom ceiling, edge protection and animated pans

Find the separate **`camera`** settings:

```json
"camera": {
  "maxZoom": 3.4,
  "clampToSet": true,
  "transitionSec": 0
}
```

- `maxZoom` is a global ceiling. A preset requesting zoom 4 is actually capped at 3.4. Raise it only if your source art supports that detail. Zoom below 1 is rejected.
- `clampToSet:true` prevents revealing space beyond the 1920×1080 world rectangle. Near the edge it can override your requested centering/pan. This is why an outer speaker may be slightly off-center even with the correct centerX.
- If edge clamping interferes, shift the seating inward in the main set, use a little more zoom within your limit, or disable clamping deliberately. With `false`, centering is exact but empty space can appear outside the background. The background must cover the whole world for edge protection to be useful.
- `transitionSec:0` (new default) cuts instantly between camera presets. Values above 0 enable smooth pan/zoom again.
- An interruption during a camera move starts the next move from the actual in-flight position. Camera position is derived from absolute timestamps, so sample renders and resumed chunks do not restart a pan.
- Forced scene preview jumps straight to the preset for easy alignment. Use `AUTO` to watch animated camera direction.

### 5.5 Your eyes, eyebrows and mouths remain proportional

You still need **only one facial asset set per avatar**. If several avatars share the same drawings, point their sprite mappings at those same files. There are no solo or pair copies of mouth/eye/brow PNGs.

The parent hierarchy is: output-resolution scale → **one camera transform** → complete set → avatar uniform scale/mirror → head/base animation → facial overlays. All facial layers therefore receive the exact same camera zoom, pan and avatar scale as their head. The renderer never calculates a separate camera scale for the mouth, eyes or eyebrows. It also preserves the natural aspect ratio of the base and facial sprites using `contain` sizing.

Effective feature size = its local size × avatar scale × animated avatar scale × camera zoom × output-resolution scale. For example, a 100 px feature on an avatar at scale 0.72 becomes 180 px at camera zoom 2.5, and 120 px in 720p output. Its distance from the eyes scales by exactly the same factor. Zoom changes sharpness if source resolution is insufficient, **not facial geometry**.

Configure facial alignment once at `speakers.p1.face.mouth`, `.eyes`, `.eyebrows` (and p2–p4):

```json
"mouth": {
  "x":245,"y":325,"width":110,"height":75,
  "sprites":{"A":"assets/avatars/p1/mouth/A.png"}
}
```

Keep your complete sprites map; this fragment only illustrates the anchor fields.

- **Cropped sprites:** x/y locate the top-left of the feature's display rectangle in avatar-local pixels. Width/height define a containing box; the natural sprite aspect ratio is preserved and centered inside it.
- **Full-canvas overlays:** if the overlay is already aligned on the same 600×800 transparent canvas as the base, use x=0, y=0, width=600, height=800. Do not add a second mouth offset.
- All variants of one feature should share the same transparent canvas size and alignment. Otherwise the drawing can jump when shapes change even though zoom itself remains proportional.
- Match `speakers.pN.canvas.width/height` to the base image's aspect ratio and coordinate system. If you change that canvas, retune local anchors once.
- Erase baked-in facial features from a flattened base, or supply a full-canvas face-colored opaque patch via `faceMask`. Transparency alone does not erase the original mouth.
- Optional `head` and `body` must be full-canvas aligned layers. With both supplied, head and facial overlays animate together; otherwise leave them null and the complete base/face assembly moves together.

**Do not multiply face x/y or width/height by the camera zoom manually.** That would apply scaling twice.

### 5.6 Preview and adjust without running audio analysis

After installing base dependencies and copying the art:

```powershell
npm.cmd run assets:validate
npm.cmd run preview:layout -- --scene WIDE
```

This opens a silent 30-second layout preview; WAV files, Rhubarb, speech analysis and optional AI models are not required. Select **Podcast** in Studio. The props panel's `forcedScene` dropdown selects WIDE, PAIR_12, PAIR_23, PAIR_34 or SOLO_1–4. Debug boxes identify the avatars and local facial anchors. This layout preview has no talking/emotion events; use the analyzed audio preview to inspect every viseme.

Recommended sequence:

1. Set WIDE. Position background/table/chairs and all four people once under `set`.
2. Align each face once under `speakers.pN.face`.
3. Inspect PAIR_12, PAIR_23 and PAIR_34. Adjust only their camera centers/zoom.
4. Inspect SOLO_1 through SOLO_4. Keep the speaker central, allowing a neighbor's shoulder.
5. Stop Studio with Ctrl+C, save configuration edits, and rerun `preview:layout` to apply them. Studio prop edits alone are temporary; browser refresh alone does not reload prepared project JSON.
6. Analyze your audio, then run normal preview with `forcedScene:AUTO` to inspect camera motion and all mouth shapes.

Set `motionEnabled:false` in `config/animation.json` to disable all body movement (the included default). Facial animation stays active. Alternatively set `talkBobPixels`, `idlePixels`, `laughBobPixels`, `emphasisPixels` to 0 and `activeScale` to 1 in `config/animation.json`. Restore afterward. Don't move individual face layers to compensate for camera framing.

### 5.7 Director behavior and upgrade from v1.0/v1.1

| Active speakers | Target camera |
|---|---|
| Exactly one | That person's SOLO_1–4 |
| p1+p2 | PAIR_12 |
| p2+p3 | PAIR_23 |
| p3+p4 | PAIR_34 |
| p1+p3, p1+p4, p2+p4, any three, all four | WIDE |
| Nobody | Hold current framing indefinitely |

The director retains each speaker for `inactivityHoldSec:2` after their last speech. Silence freezes the current shot. A solo needs 1.2 seconds of target confirmation and at least 2 seconds of genuine speech remaining before the next interruption. Minimum shot hold is 3 seconds, with a confirmed new participant allowed to broaden the view earlier. Pair changes confirm for .6 seconds and wide changes for .4 seconds. See docs/UPGRADE_1_4.md for every parameter and examples.

**Upgrading an existing extracted project:** back up your folder, then extract this ZIP to a new folder. Copy your existing `public/assets/avatars`, `public/sessions/<id>`, `data/<id>` (especially overrides) and `public/generated/<id>/mix.flac`. Reuse your `.venv`/installed tools where appropriate, or follow installation again. Copy your customized **`speakers`** values from old project.json, plus analysis/audio preferences, into the new project.json. Do not replace the whole new file with the old one: the new layout is schemaVersion **3** with `set`, `camera`, `cameras`; old `scenes` layouts are gone. The former `chairAsset` plus `chairs:[]` configuration is replaced by one `set.chairs` object. Add the new `PAIR_23` camera. Old project configs are rejected instead of silently duplicating your four-chair plate. Keep the new director settings. Old scene-placement values are not automatically convertible to a coherent shared world.

Analysis timeline/overrides remain schemaVersion 1. Existing `DIAGONAL_4` shot overrides are automatically interpreted as **WIDE**; no split-screen is created. Existing phonetic analysis and mix can be reused without rerunning AI. Camera schedules are recalculated on the next preview/render. New exports use a new render-cache fingerprint.


## 6. Emotion, laughter and animation controls

### Disable emotional interpretation elegantly

In `config/project.json`:

```json
"emotion": {
  "enabled": false,
  "modelPath": "models/emotion2vec_plus_large",
  "threshold": 0.8,
  "windowSec": 4,
  "minSpeechFraction": 0.6
}
```

Change **only `enabled`** in the existing `analysis.emotion` object. No deletion of files or code editing is needed. Restart preview or render. Existing detected emotion events remain in the analysis JSON for later re-enabling but are ignored visually. Manual expression overrides still work. Re-enable with `true`; if previously analyzed with emotion off, run analysis again to generate suggestions.

Alternative: `config/animation.json` → `emotionEnabled:false` hides AI emotions in rendering while leaving the analysis switch on. Both switches must be true to display AI expressions.

Laughter is a separate sound classification, not “the AI thinks this person is happy.” Disable it independently with `analysis.laughter.enabled:false` or `animation.laughterEnabled:false`. This display toggle hides all laughter events, including manual laughs; manual **expression** overrides remain independent.

Emotions are conservative suggestions from vocal acoustics, not claims about genuine mood, jokes or sarcasm. Serbian-specific classifier accuracy is not established here. Four-second windows with sufficient speech and score ≥0.8 can yield happy/sad/angry/surprised expressions. Skeptical is manual-only. Missing/unsupported labels become neutral. YAMNet uses named laughter classes from its class map, smoothed with thresholds; its scores are not calibrated probabilities.

### Tune motion and detection

| File / setting | Default | Effect |
|---|---:|---|
| `animation.json` → `motionEnabled` | false | Disable all procedural body movement |
| `animation.json` → `talkBobPixels` | 0 | Speech head/whole-avatar bob |
| `laughBobPixels` | 0 | Laugh bounce |
| `emphasisPixels` | 0 | Brief accent nod/hop |
| `maxTiltDegrees` | 0 | Subtle rotation bound factor |
| `activeScale` | 1 | Gentle speaking emphasis |
| `idlePixels` | 0 | Quiet idle motion |
| `blinkPeriodSec` | 4.6 | Seeded per-speaker timing variation |
| `project.json` → `analysis.emphasis.ratio` | 1.8 | Relative energy threshold; raise to reduce accents |
| `analysis.emphasis.cooldownSec` | 3 | Minimum gap between accent events |
| `analysis.laughter.threshold` | 0.5 | Raise to reduce false laughs |
| `analysis.laughter.releaseThreshold` | 0.3 | Lower threshold to end an event |
| `analysis.vad.threshold` | 0.5 | Silero threshold; raise to reduce false speech |
| `director.json` → `inactivityHoldSec` | 2 | Keep speaker active after last speech ends |
| `soloConfirmSec` | 1.2 | Confirm a solo target |
| `soloMinRemainingSpeechSec` | 2 | Required genuine upcoming speech before an interruption |
| `minShotSec` | 3 | Minimum shot hold before narrowing |
| `switchDelaySec` | 0.6 | Adjacent-pair target confirmation |
| `overlapDelaySec` | 0.4 | Wide-target confirmation |
| `project.json` → `camera.transitionSec` | 0 | Instant cuts |
| `camera.maxZoom` | 4 | Uniform zoom ceiling |

Detection settings require `analyze` again; motion, camera, position and display switches need only a new preview/render. Cached analysis is keyed on source contents, analysis configuration, source code, package versions and local model file metadata. `--force` bypasses it. A recording-wide median speech-energy baseline is used; Auphonic compression may reduce emphasis variation.

Animation precedence: manually authored expression wins over automatic expression/laugh mouth; otherwise laughter may use the laugh mouth, speech uses phonetic cues, emotions affect eyes/brows and idle mouth, blinks override eye drawings. Emphasis combines with the pose. Speech is still required to gate ordinary mouth cues; a manual `speech` override can correct activity mistakes.

## 7. Analyze, preview, sample, export

From the extracted project root:

```powershell
npm.cmd run assets:validate
npm.cmd run analyze -- --session day01-session01
npm.cmd run preview -- --session day01-session01 --start 0 --duration 120
```

`assets:validate` reports missing required files as errors, missing optional images as fallback warnings, and opaque “transparent” layers as warnings. It cannot recognize duplicate facial features semantically. Analysis checks media metadata, reports lengths/offsets, near-full-scale samples and first sound, then creates the mix and timeline.

Preview defaults to a 120-second window to keep the browser lightweight. `--start 3900 --duration 60` inspects the minute beginning at 1h05. The debug clock is absolute session time even though the Studio's composition scrubber starts at zero for the selected window. Stop preview with Ctrl+C before rendering.

**First 30-second test:**

```powershell
npm.cmd run render:sample -- --session day01-session01 --start 0 --duration 30 --scale 0.6666666667
```

This gives a roughly 1280×720 preview from the 1920×1080 composition. To guarantee exact 1280×720, set project `width:1280`, `height:720` and use `--scale 1` (layout coordinates remain 1920×1080). Restore 1920×1080 before the final render.

**Inspect a meaningful later segment in full resolution:**

```powershell
npm.cmd run render:sample -- --session day01-session01 --start 3900 --duration 20
```

**Full session:**

```powershell
npm.cmd run render -- --session day01-session01
```

Outputs: `output/day01-session01.mp4`, or `output/day01-session01-sample-3900.00.mp4`. Format: H.264 video, 30 fps by default, AAC stereo 48 kHz. Frame rate can be 24/25/30/60. Times are snapped to output frame boundaries; duration is rounded up by at most one frame, with tail audio silence if required.

Rendering uses 120-second internal video chunks by default (`render.chunkSec`). It writes a completion marker only after a successful chunk and verifies frame count before reuse. Rerun the **same command** after a failure; valid chunks with matching source/config/art fingerprints are reused. If a chunk is corrupted, delete that chunk and its `.done` marker. Editing layout/art invalidates the relevant rendering cache; analyzing unchanged audio does not re-run cached model chunks. Final audio is encoded once after concatenation to avoid per-chunk AAC priming gaps. Keep the computer awake; Ctrl+C safely stops a render, with completed chunks preserved.

Do not run two exports of the same session at the same time: they share the concat workspace. Render/sample commands support `--scene PAIR_12` and `--debug` for tests; omit these on the final production export.

### Audio faders and alignment

Global settings are `speakers.p1.gainDb`, etc., and `audio.masterGainDb` (default −6 dB). Start with the existing Auphonic levels, listen, and only adjust if needed. The final limiter prevents summed peaks from clipping; there is no second denoising stage. Lower master gain if overlap sounds compressed; raise cautiously if too quiet. Audio changes require `analyze` again to rebuild the mix (inference can reuse cache).

`offsetMs` applies to **both analysis and output audio**:

- `+250`: delay this recording by 250 ms, adding leading silence.
- `-250`: remove its first 250 ms to move it earlier.
- `0`: preserve the shared start exactly (normal case).

Use offsets for a known recording alignment error, not to adjust a mouth sprite's position. Different drifts over an hour cannot be fixed with a constant offset. Preview a clear P/B/M closure, such as a naturally occurring “Petar” or “pivo”, near the beginning and the end; compare audible onset with the mouth frame. No text/transcript is fed into analysis. Test on more than one speaker.

## 8. Correct a false event or camera cut

Edit `data/day01-session01/overrides.json`. Analysis creates it once and never overwrites it. Keep `schemaVersion:1`. Times are absolute seconds, half-open `[start,end)`; exactly at `end` the event is over.

```json
{
  "schemaVersion": 1,
  "removeEventIds": ["p2-yamnet-000003"],
  "events": [
    {"speaker":"p2","id":"manual-laugh-1","type":"laughing","start":35.2,"end":48.0,"confidence":1,"source":"manual"},
    {"speaker":"p1","id":"manual-skeptical-1","type":"expression","expression":"skeptical","start":42.0,"end":44.0,"confidence":1,"source":"manual"},
    {"speaker":"p3","id":"manual-neutral-1","type":"expression","expression":"neutral","start":50.0,"end":54.0,"confidence":1,"source":"manual"}
  ],
  "shots": [
    {"start":123.1,"end":131.0,"scene":"WIDE"}
  ],
  "speech": [
    {"speaker":"p4","start":15.0,"end":16.0,"active":false}
  ]
}
```

This is an example for a session longer than 131 seconds. Do not paste it into the 20-second demo unchanged; out-of-range overrides are rejected. Copy actual false-event IDs from `timeline.json`. Automatic IDs can change after detection settings change, so revisit ID removals after substantive reanalysis. Use stable unique IDs for your own events.

- Removal happens first; manual events are added afterward.
- Manual expressions take precedence over inferred expression and laughing mouth; a forced neutral expression is an easy correction without changing audio.
- Later overlapping shot/speech overrides replace earlier ones. Shot coverage outside the override stays intact.
- For overlapping manual expressions, the event with the latest start wins; equal-start events use file order.
- `speech.active:false` closes the ordinary talking mouth and updates the director; it does **not mute audio** or remove a separate laugh event.
- `speech.active:true` enables existing phonetic cues; it does not invent missing cues.
- Audio offset belongs in the project/session configuration, not this file.

Restart preview or rerun render to apply overrides. No model inference is needed. `resolved-timeline.json` is regenerated; edit `overrides.json`, not that generated file.

## 9. Second episode, file outputs and storage

Create `public/sessions/day02-session01/`, copy the next four synchronized WAVs there, and run the same commands with `--session day02-session01`. Art/placements are reused. Session IDs allow letters, digits, hyphens and underscores.

Optional `public/sessions/day02-session01/session.json`:

```json
{
  "speakers": {
    "p1": {"audio":"Denijal-clean.wav","offsetMs":0,"gainDb":0},
    "p2": {"audio":"Speaker-two.wav","offsetMs":0,"gainDb":-1.5}
  }
}
```

Unmentioned speakers inherit global settings. Only audio/offset/fader overrides are intended here; keep artwork/layout in project.json. Update `defaultSession` if you want to omit `--session` in future commands.

| Location | Contents / ownership |
|---|---|
| `public/sessions/<id>/` | Your original WAVs, optional session.json; never modified by real analysis |
| `data/<id>/timeline.json` | Raw normalized analysis, before manual overrides/director |
| `data/<id>/mouth-p1.json` etc. | Exported normalized phonetic cues |
| `data/<id>/cache/<p>/<hash>/` | Per-minute cached analysis including raw Rhubarb/model results |
| `data/<id>/diagnostics.json` | Input metadata, hashes, alignment cautions, model fallback warnings |
| `data/<id>/overrides.json` | **Your manual decisions — back this up** |
| `data/<id>/shots.json` | Latest final director schedule |
| `data/<id>/resolved-timeline.json` | Latest timeline after overrides and camera direction |
| `data/assets-validation.json` | Latest asset inspection |
| `public/generated/<id>/mix.flac` | Derived final stereo mix; original WAVs unchanged |
| `output/.chunks/<id>/` | Resumable video chunks, concat work files |
| `output/<id>.mp4` | Final video with audio |
| `output/<id>.mp4.validation.json` | Stream/duration verification |
| `src/preview-props.json` | Generated bounded preview props; do not hand-edit |

Analysis decodes at most roughly a minute plus overlap at once. Browser render props include only the relevant timeline window; timestamps remain absolute and deterministic. The Python/Node orchestrators still retain the normalized, low-rate whole-session timeline in memory, so this is not unlimited-duration streaming. Multi-hour sessions are the target, but very long days can need considerable timeline/cache RAM/disk. Split into logical sessions if memory is tight. Video rendering is usually the slowest step; benchmark a 30-second sample on your hardware rather than assuming real time. Lower `render.concurrency` to 1 for low RAM and optional ML memory pressure.

After approving the final MP4, you may delete `.chunks` to free space; that removes render resume ability. Deleting model cache results forces reanalysis. Keep originals, configs and overrides backed up. No proprietary scenery, stock avatars or vendor audio is bundled.

## 10. Troubleshooting

| Symptom | Action |
|---|---|
| `npm.ps1 cannot be loaded` | Use `npm.cmd`; no blanket execution-policy change needed. |
| Python installs into wrong environment | Use the exact `.venv\Scripts\python.exe -m pip ...` commands; check `PYTHON_PATH`. |
| `ffmpeg` or `ffprobe` not found | Fix user PATH, reopen terminal, verify both commands; or configure absolute executable paths. |
| Rhubarb not found | Ensure no extra release subfolder between `tools/rhubarb` and `rhubarb.exe`; keep companion files. |
| Silero import/DLL error | Confirm Python 3.11 x64, matching CPU torch/torchaudio 2.6.0, requirements-vad, and VC++ runtime. |
| Emotion/laughter not detected at all | Read diagnostics: missing package/model means fallback. Install/download the corresponding add-on, then analyze again. |
| TensorFlow conflicts | Keep base environment working; uninstall optional TensorFlow packages if necessary and turn laughter off. Manual laughs still work when display is enabled. |
| Face appears twice | Erase baked-in features or supply an opaque face-color mask before overlays. |
| Face jumps between mouth shapes | Standardize transparent sprite canvases, or align each drawing before exporting; variants share one anchor rectangle. |
| Avatar has a colored box | Export base/chair/table/features with transparency; JPEG cannot provide it. |
| All speakers seem active | Check microphone bleed, VAD threshold and cleaned source tracks. The optional bleed heuristic is conservative and imperfect; use speech overrides. |
| One quiet speaker disappears | Disable `analysis.bleed.enabled` (default false), lower VAD threshold cautiously, then reanalyze. |
| Laugh appears during speech/cough | Raise laughter threshold or remove that event ID; keep real overlap. |
| Happy/angry expressions look wrong | Set `analysis.emotion.enabled:false` and restart preview/render; no reanalysis needed. |
| Camera changes too often | Increase switch/overlap delays and minShotSec; inspect speech intervals before changing animation. |
| Mouth doesn't move although audio plays | Check `speech`, mouth cues, source track ownership and A–F mappings. Rhubarb cues are gated by VAD. |
| Wrong person moves | Fix p1–p4 audio/art mapping; track identity is not inferred automatically. |
| Solo/pair crops a face | Reduce that camera zoom or adjust its centerX/centerY; use preview:layout. |
| Perspective looks wrong | Fix the single main set's avatar/chair/table placements. Camera presets only crop it; they cannot create a new perspective. |
| Preview change didn't stick | Save project JSON, stop/restart launcher; Studio edits alone do not save config. |
| Browser sound is silent | Press Play/click player first (autoplay rules), check Studio mute, then listen to mix.flac separately. |
| Long render fails / runs out of memory | Concurrency 1, shorter render chunks, close ML/other applications, rerun identical command to resume. |
| First render wants Internet | Chrome download is expected; prepare one successful test before offline use. |
| Constant sync offset | Check track offset signs and mix; compare a nonzero sample with full-session timing. |
| Sync drifts over time | Fix source recording alignment/drift upstream; a static offset cannot correct different playback speeds. |

The bleed filter is an optional cross-track energy heuristic, **disabled by default** to avoid deleting genuine quiet overlaps. It cannot reliably distinguish a quiet participant from leaked speech in all conditions. Speaker identities always come from the configured files.

## 11. Architecture, licenses and references

`analysis/pipeline.py` uses FFmpeg analysis copies, Rhubarb phonetic cues, speech activity, optional model events, recording-wide energy normalization and original-source mixing. `analysis/models.py` contains local adapters. `src/timeline.ts`, `director.ts` and `animation.ts` are data-only temporal/state functions. `camera.ts` computes deterministic uniform camera transforms; `Avatar.tsx`, `Scenes.tsx` and `Podcast.tsx` render the one shared set. `scripts/engine.ts` validates, prepares bounded props, launches Studio and coordinates resumable rendering/audio mux. Runtime schemas are in `src/model.ts` and `src/config-schema.ts`; exported JSON Schemas are in `schemas/`.

Run tests:

```powershell
npm.cmd test
npm.cmd run test:python
npm.cmd run test:smoke
```

Python direct requirements are pinned; heavyweight transitive Python dependencies are resolved by pip, not provided as a fully hashed Windows lock. After a successful local install, record it with `.\.venv\Scripts\python.exe -m pip freeze > installed-python.txt`. Don't interpret the delivery's base tests as validation of every optional model.

Project source is MIT-licensed; see LICENSE. Third-party packages/models retain their own terms:

- Rhubarb recognizer/options: <https://github.com/DanielSWolf/rhubarb-lip-sync>.
- Silero API/license: <https://github.com/snakers4/silero-vad>.
- YAMNet score timing/class vocabulary: <https://www.tensorflow.org/hub/tutorials/yamnet>.
- emotion2vec+ large usage and model-specific license: <https://huggingface.co/emotion2vec/emotion2vec_plus_large>. Do not assume its weights inherit this project's MIT license.
- Remotion renderer API: <https://www.remotion.dev/docs/renderer/render-media>.
- Remotion eligibility/terms: <https://www.remotion.dev/docs/license/pricing>. Its free license has eligibility limits; four people on screen alone does not determine company/team eligibility. Review your actual organization before commercial use. No Remotion cloud-rendering service is required.
- FFmpeg builds/licenses: <https://ffmpeg.org/download.html> and <https://ffmpeg.org/legal.html>.

Inference is local. Downloads retrieve public software/model weights, not upload your recordings. Once dependencies, models and browser are cached, the analysis/render path is designed for offline use. Optional libraries may have their own update/telemetry behavior; emotion initialization disables FunASR update checking and Hugging Face offline flags are set during analysis. For strict air-gapped operation, test the entire installed workflow disconnected before the production session.

Known v1 limits: no automatic asset rigging or face removal, no semantic/sarcasm recognition, no drag editor, no automatic drift correction, no waveform UI, and no verified Windows/heavy-model/end-to-end render result in the delivery environment. See the test report rather than treating these as completed QA.
