/* Startar MediaPipes kroppsspårning. Används av den egna tråden (kroppstrad.js) och, om den inte går att använda, av sidan själv (tracker.js).
   Filen rör därför varken sidan eller spelet. */

/* order = vad som ska räkna, det första som fungerar används. urls = CONFIG.mediapipe, wasm och model = de hämtade filerna. Svarar med { landmarker, delegate }. */
export async function startPose(urls, wasm, model, order) {
  const [{ PoseLandmarker }, { default: factory }] = await Promise.all([import(urls.bundle), import(urls.loader)]);
  for (const delegate of order) {
    let landmarker;
    try {
      // MediaPipe läser de här två. Då används WASM-koden vi redan har hämtat.
      self.ModuleFactory = factory; self.Module = { wasmBinary: wasm };
      landmarker = await PoseLandmarker.createFromOptions(
        { wasmBinaryPath: urls.wasm },
        { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
      // Provkörning på en tom bild: vissa grafikkort säger ja först men klarar inte modellen
      const blank = self.document ? document.createElement('canvas') : new OffscreenCanvas(64, 64); blank.width = blank.height = 64; blank.getContext('2d').fillRect(0, 0, 64, 64);
      landmarker.detectForVideo(blank, performance.now());
      return { landmarker, delegate };
    } catch (e) {
      try { landmarker?.close(); } catch {}
      if (delegate === order.at(-1)) throw e;
      console.info(`Spårningen gick inte att starta med ${delegate}.`, e);
    }
  }
}
