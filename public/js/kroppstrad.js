/* Kroppsspårningen i en egen tråd, så att spelet kan rita medan kamerabilden tolkas. Bilderna stannar i webbläsaren.
   Både grafikkortet och processorn kan räkna. Med all startas båda, så att de kan jämföras (se sparval.js), annars den första i order som fungerar.
   In: { start: { urls, wasm, model, order, all } } en gång, sedan { frame, at, use } och { keep } när valet är gjort. Ut: { ready: [namn] }, { points, world, ms } eller { error }. */
import { startPose } from './kropp.js';

const ready = {};
self.onmessage = async ({ data }) => {
  try {
    if (data.start) {
      const { urls, wasm, model, order, all } = data.start; let failed;
      for (const some of all ? order.map(d => [d]) : [order]) try { const pose = await startPose(urls, wasm, model, some); ready[pose.delegate] = pose.landmarker; } catch (e) { failed = e; }
      if (!Object.keys(ready).length) throw failed; return self.postMessage({ ready: Object.keys(ready) });
    }
    if (data.keep) { for (const d in ready) if (d !== data.keep) { ready[d].close(); delete ready[d]; } return; }
    const t0 = performance.now(), res = ready[data.use].detectForVideo(data.frame, data.at);
    self.postMessage({ points: res.landmarks[0] ?? null, world: res.worldLandmarks[0] ?? null, ms: performance.now() - t0 });
  } catch (e) { self.postMessage({ error: String(e?.message ?? e) }); } finally { data.frame?.close(); }
};
