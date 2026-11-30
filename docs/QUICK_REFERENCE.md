# Daily commands and placement (v1.4)

After installation, copy background.png, table.png, chair.png into public/assets/.
Keep the existing avatars/p1 through p4 folders.

```powershell
npm run assets:validate
npm run preview:layout -- --scene WIDE
npm run analyze -- --session day01-session01
npm run preview -- --session day01-session01 --start 0 --duration 120
npm run render:sample -- --session day01-session01 --start 30 --duration 30
npm run render -- --session day01-session01
```

Use npm.cmd on PowerShell if npm.ps1 is blocked. Stop Studio with Ctrl+C before editing/restarting or exporting.

All placement/camera settings: config/project.json.

- Place avatars ONCE: set.avatars.p1 (x, y, scale, flipX); same for p2–p4.
- Place furniture ONCE: set.chairs (ONE image of four chairs), set.table.
- Frame a shot: cameras.WIDE / PAIR_12 / PAIR_23 / PAIR_34 / SOLO_1–4.
- Center camera: centerX/centerY = world point to aim at.
- Fine pan: panX/panY = output-content pixel offset; +X right, +Y down.
- Zoom: zoom = uniform magnification. Start pairs ~2.05, solos ~2.5.
- Ceiling: camera.maxZoom = 4. Transition: camera.transitionSec = 0 (0 = cuts).
- Edge protection: camera.clampToSet = true; may shift off-edge centering.
- Face anchors: speakers.pN.face.mouth/eyes/eyebrows. Configure ONCE; NEVER rescale for different shots.
- Disable emotions: analysis.emotion.enabled=false. Restart preview/render.
- Camera timing: config/director.json. A single speaker now selects SOLO automatically.
- Manual fixes: data/<session>/overrides.json. Use WIDE instead of old DIAGONAL_4 (legacy alias accepted).

One uniform parent transform moves/scales the whole set and every facial layer.
The layout preview needs artwork only, no audio analysis. See README §5 for examples and upgrade steps.

- Disable all body motion: config/animation.json → motionEnabled=false.
- Diagnose camera: npm run director:report -- --session day01-session01
- See UPGRADE_1_4.md before applying this update.

Camera pacing: config/director.json → inactivityHoldSec=2, soloConfirmSec=1.2, soloMinRemainingSpeechSec=2, minShotSec=3. Silence holds the current scene.
