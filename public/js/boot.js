/* Startar spelet och förklarar på svenska om webbläsaren inte klarar det. */
try { document.body.dataset.varld = localStorage.getItem('snospurten.miljo') ?? 'vinter'; } catch { /* privat läge: vintern visas så länge */ }
import('./main.js').catch(e => {
  console.error(e); delete document.body.dataset.byter;
  const p = document.getElementById('vemFel');
  p.textContent = /webgl/i.test(e?.message) ? 'Webbläsaren kan inte visa 3D. Slå på maskinvaruacceleration i inställningarna eller prova en annan webbläsare.' : 'Spelet gick inte att ladda. Ladda om sidan.';
  p.hidden = false; document.getElementById('spelare').hidden = document.getElementById('gast').hidden = true;
});
