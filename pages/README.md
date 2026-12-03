# Code → Video — GitHub Pages Edition

This is a static, browser-only edition of Code → Video. It does not require the Node.js server or FFmpeg backend.

## Features in this first migration
- Original Canvas animation templates (including 2D and 3D examples).
- JavaScript composition editor and live preview.
- Duration, FPS, aspect ratio, output resolution, and bitrate-quality controls.
- MP4 export in the browser using WebCodecs (H.264) and mp4-muxer.
- Project draft saved in localStorage.
- Rendered videos stored in IndexedDB, with download and delete controls.

## Browser requirements
Use a current Chromium-based browser (Chrome or Edge) with WebCodecs and an available H.264 encoder. The MP4 muxer library is loaded from esm.sh, so the first load requires an internet connection.

## Deploy
The workflow at `.github/workflows/deploy-pages.yml` deploys the `pages/` directory to GitHub Pages after changes are pushed to `main`.

After merging this branch:
1. Open repository Settings → Pages.
2. Under Build and deployment, choose **GitHub Actions** as the source.
3. Run the **Deploy Code Video to GitHub Pages** workflow, or push a change under `pages/`.
4. The site will be published at `https://ajayback.github.io/code-video/`.

## Current limitations
- The first browser edition exports silent MP4 video. The original server-side audio mixing, synthetic sound-effect timeline, and Groq transcription are not yet migrated.
- Some browsers/devices do not expose an H.264 WebCodecs encoder. In that case MP4 export is unavailable on that device.
- Rendering is CPU/GPU and memory intensive. Start with 720p and short durations on phones.
- JavaScript compositions execute locally in the page. Only run code you trust.
