/* Startar spelet och förklarar på svenska om webbläsaren inte klarar det. */
/* Spelet hette Snöspurten till och med 4.1. Det som datorn har sparat under det gamla namnet följer med. */
try { for (const old of Object.keys(localStorage).filter(k => k.startsWith('snospurten.'))) { const key = 'skutt.' + old.slice(11); if (localStorage.getItem(key) === null) localStorage.setItem(key, localStorage.getItem(old)); localStorage.removeItem(old); } } catch { /* privat läge */ }
try { document.body.dataset.varld = localStorage.getItem('skutt.miljo') ?? 'vinter'; } catch { /* privat läge: vintern visas så länge */ }
import('./main.js').catch(e => {
  console.error(e); delete document.body.dataset.byter;
  const p = document.getElementById('vemFel');
  p.textContent = /webgl/i.test(e?.message) ? 'Webbläsaren kan inte visa 3D. Slå på maskinvaruacceleration i inställningarna eller prova en annan webbläsare.' : 'Spelet gick inte att ladda. Ladda om sidan.';
  p.hidden = false; document.getElementById('spelare').hidden = document.getElementById('gast').hidden = true;
});
