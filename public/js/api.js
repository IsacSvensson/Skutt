/* Samtal med servern. Rundor som inte går att spara läggs i kö och skickas senare.
   Den statiska versionen har ingen server och byter ut filen mot statisk/api.js, som svarar likadant men sparar i webbläsaren. */
import { store } from './util.js';

/* Det spelaren får läsa när något inte går att spara eller hämta */
export const TEXT = { players: 'Servern svarar inte, så poäng kan inte sparas just nu. Det går att spela som gäst.', retry: 'Servern svarar inte. Försök igen om en stund.', round: 'Servern svarar inte. Rundan sparas så fort den är tillbaka.', pass: 'Servern svarar inte. Passet sparas så fort den är tillbaka.', where: 'Passen sparas på din egen server. Den som väljer din spelare kan se dem.' };

export async function api(method, path, body) {
  const res = await fetch('api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error ?? 'Servern svarade inte.'), { status: res.status });
  return data;
}

/* Versionen som är publicerad nu, se ui/uppdatering.js */
export const publishedVersion = async () => (await api('GET', 'health')).version;

const readQueue = () => { try { return JSON.parse(store.get('ko')) ?? []; } catch { return []; } };
const writeQueue = list => store.set('ko', list.length ? JSON.stringify(list.slice(-30)) : null);

/* Sparar en runda. Svarar med placeringen, eller null om servern inte nås just nu. */
export async function saveRound(round) {
  try { return await api('POST', 'rounds', round); } catch (e) {
    if (!(e.status >= 400 && e.status < 500)) writeQueue([...readQueue(), round]); else console.warn('Rundan avvisades:', e.message);
    return null;
  }
}
/* Träningspassen har en egen kö, för de går till ett annat ställe */
const passQueue = () => { try { return JSON.parse(store.get('passko')) ?? []; } catch { return []; } }, writePasses = list => store.set('passko', list.length ? JSON.stringify(list.slice(-30)) : null);
const refused = e => e.status >= 400 && e.status < 500;
/* Sparar ett pass. Svarar med kvittot på mynten, eller false om det fick läggas i kön. Skickas samma pass igen byts det i kön, så att svaret på hur det kändes följer med. */
export async function savePass(pass) {
  try { return await api('POST', 'passes', pass); } catch (e) { if (refused(e)) console.warn('Passet avvisades:', e.message); else writePasses([...passQueue().filter(p => p.id !== pass.id), pass]); return false; }
}
export const dropPasses = id => writePasses(passQueue().filter(p => p.profileId !== id));
async function sendPasses() { let n = 0; for (const p of passQueue()) { try { await api('POST', 'passes', p); n++; } catch (e) { if (!refused(e)) return n; } writePasses(passQueue().filter(q => q.id !== p.id)); } return n; }
/* Skickar det som har legat i kön. Svarar med hur många som kom fram, för då har spelarna fått nya mynt. */
export async function sendQueue() {
  let n = await sendPasses();
  for (const round of readQueue()) {
    try { await api('POST', 'rounds', round); n++; } catch (e) { if (!(e.status >= 400 && e.status < 500)) return n; }
    writeQueue(readQueue().filter(r => r.id !== round.id));
  }
  return n;
}
