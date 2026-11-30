# Delivery validation report — v1.4, 2026-10-30

Passed for this revision:

- 51 Node/TypeScript tests and TypeScript compilation (npm test).
- Configurable inactivity grace with exact expiry and merged speech gaps; indefinite silence freeze; short replies rejected for solos; solo lookahead stops at interruptions and counts actual speech; direct solo-to-pair changes; no intermediate wide flash; minimum shot hold; brief outside-speaker confirmation filtering; all 16 activity masks; 80 deterministic noisy timelines with contiguous shot coverage and no cuts during silence.
- Existing motion-disable, viseme/expression, uniform camera geometry, timing, overrides and transition regressions retained.
- director:report against the demo, including speakingNow versus recentlyActive and grace-expiry row boundaries.
- Remotion webpack bundle build.
- Project positions/framing, instant cuts and motionEnabled=false preserved from v1.3.

Ten Python analysis/media tests are rerun with this delivery; their log is docs/python-tests.txt. No Python analysis or inference logic changed in v1.4.

Automatic shot coverage is now deliberately delayed by confirmation to avoid jitter. Confirmed broadening may bypass the minimum hold; there is no absolute promise of a 3-second gap between every cut. Manual overrides and forcedScene supersede the automatic director.

No episode recordings or analyzed episode timeline were supplied. VAD accuracy, track identity/synchronization and actual episode framing remain unverified. Full Remotion video rendering remains unverified due to the earlier host local rendering-server restriction. This revision verified bundling, not end-to-end rendering. Windows and heavyweight inference are unverified here. Follow UPGRADE_1_4.md for a local preview and sample.
