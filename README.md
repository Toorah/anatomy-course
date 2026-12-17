# Anatomy for practice

Interactive anatomy course: bones → joints → muscles and tendons → nerves → organs and circulation → lymphatic system → applied to the Kurikara Ryu Tanren Kata.

## Run it
- **Mac:** double-click `Start Anatomy (Mac).command` (first time: right-click → Open, because it is not from the App Store). Your browser opens at http://localhost:8765.
- **Windows:** double-click `Start Anatomy (Windows).bat`.
- **Android:** needs the folder hosted on an https address (see below). Then open it in Chrome and use "Add to Home screen"; it works offline after the first visit.

Opening `index.html` directly (file://) does not work: browsers block the 3D model loading from local files.

## Progress
Stored in the browser on each device. Use **Progress backup** in the sidebar to copy a code from one device and restore it on another.

## Files
- `js/course.js`: all lesson content (edit text, order, highlights here)
- `js/diagrams.js`: animated 2D diagrams
- `js/viewer.js`: 3D viewer (three.js)
- `models/`: 3D model, one file per system, loaded on demand

## Credits
- 3D model: Z-Anatomy (https://www.z-anatomy.com), based on BodyParts3D © The Database Center for Life Science. CC BY-SA 4.0. Converted and simplified for the web.
- three.js (MIT).
- Lesson text is a simplified educational summary, not medical advice.

## Rebuilding the 3D model
`tools/export.py` (run with Blender's `bpy` module on Z-Anatomy's `Startup.blend`) exports one GLB per system; `tools/optimize.mjs` (gltf-transform + meshoptimizer) compresses them into `models/`.
