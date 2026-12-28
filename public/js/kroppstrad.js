/* Kroppsspårningen i en egen tråd, så att spelet kan rita medan kamerabilden tolkas. Bilderna stannar i webbläsaren.
   Processorn räknar här. Då tävlar spårningen inte med bilden om grafikkortet, och figuren följer med även när grafikkortet har mycket att göra.
   In: { start: { urls, wasm, model } } en gång, sedan { frame, at }. Ut: { ready }, { points, world, ms } eller { error }. */
import { startPose } from './kropp.js';

let landmarker = null;
self.onmessage = async ({ data }) => {
  try {
    if (data.start) { const { urls, wasm, model } = data.start, pose = await startPose(urls, wasm, model, ['CPU', 'GPU']); landmarker = pose.landmarker; return self.postMessage({ ready: pose.delegate }); }
    const t0 = performance.now(), res = landmarker.detectForVideo(data.frame, data.at);
    self.postMessage({ points: res.landmarks[0] ?? null, world: res.worldLandmarks[0] ?? null, ms: performance.now() - t0 });
  } catch (e) { self.postMessage({ error: String(e?.message ?? e) }); } finally { data.frame?.close(); }
};
