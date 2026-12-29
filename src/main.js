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

  const updatePointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    scene.setPointer(event.clientX - rect.left, event.clientY - rect.top, true);
  };

  canvas.addEventListener("pointermove", updatePointer);
  canvas.addEventListener("pointerdown", updatePointer);
  canvas.addEventListener("pointerleave", () => scene.setPointer(null, null, false));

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

  window.addEventListener("beforeunload", () => {
    loop.stop();
    canvasManager.destroy();
  });
}

bootstrap();
