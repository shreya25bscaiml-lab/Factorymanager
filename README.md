# HTML5 Canvas Project

A clean, dependency-free HTML5 Canvas and JavaScript starter using ES modules, a responsive HiDPI single-screen canvas, and a fixed-timestep `requestAnimationFrame` animation loop.

## Project Structure

```
.
├── index.html                 # Entry HTML document
├── styles/
│   └── main.css               # Full-viewport responsive layout
└── src/
    ├── main.js                # Application bootstrap & event wiring
    ├── core/
    │   ├── CanvasManager.js   # ResizeObserver + DPR-aware canvas sizing
    │   └── AnimationLoop.js   # Fixed-step rAF loop with delta clamping & visibility handling
    └── scene/
        └── Scene.js           # Sample interactive canvas scene (update / render / resize)
```

## Running Locally

Because the project uses native ES modules (`type="module"`), serve it over a local HTTP server rather than opening `index.html` via `file://`:

```powershell
# Using Python
python -m http.server 8080

# Or using Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.
