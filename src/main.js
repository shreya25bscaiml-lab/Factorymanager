import { CanvasManager } from "./core/CanvasManager.js";
import { AnimationLoop } from "./core/AnimationLoop.js";
import { Scene } from "./scene/Scene.js";
import { GAME_CONFIG } from "./config/gameConfig.js";

function bootstrap() {
  const canvas = document.getElementById("app-canvas");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Could not find #app-canvas element.");
  }

  const scene = new Scene();
  const canvasManager = new CanvasManager(canvas, {
    maxDpr: GAME_CONFIG.canvas.maxDpr,
    onResize: (viewport) => scene.resize(viewport),
  });

  canvasManager.init();

  const getCanvasPoint = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const syncCursor = () => {
    canvas.style.cursor = scene.getCursor();
  };

  canvas.addEventListener("pointermove", (event) => {
    const { x, y } = getCanvasPoint(event);
    scene.onPointerMove(x, y);
    syncCursor();
  });

  canvas.addEventListener("pointerdown", (event) => {
    const { x, y } = getCanvasPoint(event);
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
    scene.onPointerDown(x, y);
    syncCursor();
  });

  canvas.addEventListener("pointerup", (event) => {
    const { x, y } = getCanvasPoint(event);
    if (canvas.releasePointerCapture && canvas.hasPointerCapture?.(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    scene.onPointerUp(x, y);
    syncCursor();
  });

  canvas.addEventListener("pointercancel", () => {
    scene.onPointerLeave();
    syncCursor();
  });

  canvas.addEventListener("pointerleave", () => {
    scene.onPointerLeave();
    syncCursor();
  });

  const loop = new AnimationLoop(
    {
      update: (dt, elapsed) => scene.update(dt, elapsed),
      render: (alpha, fps) => scene.render(canvasManager.ctx, alpha, fps),
    },
    {
      fixedStep: 1 / 60,
      maxDelta: 0.1,
    }
  );

  loop.start();

  window.addEventListener("keydown", (event) => {
    if (event.key === "r" || event.key === "R") {
      scene.restartLevel();
    } else if (event.key === "h" || event.key === "H" || event.key === "?") {
      scene.showHelp = !scene.showHelp;
    }
  });

  window.addEventListener("beforeunload", () => {
    loop.stop();
    canvasManager.destroy();
  });
}

bootstrap();
