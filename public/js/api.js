/* Samtal med servern. Rundor som inte går att spara läggs i kö och skickas senare.
   Den statiska versionen har ingen server och byter ut filen mot statisk/api.js, som svarar likadant men sparar i webbläsaren. */
import { store } from './util.js';

/* Det spelaren får läsa när något inte går att spara eller hämta */
export const TEXT = { players: 'Servern svarar inte, så poäng kan inte sparas just nu. Det går att spela som gäst.', retry: 'Servern svarar inte. Försök igen om en stund.', round: 'Servern svarar inte. Rundan sparas så fort den är tillbaka.' };

export async function api(method, path, body) {
  const res = await fetch('api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error ?? 'Servern svarade inte.'), { status: res.status });
  return data;
}

const readQueue = () => { try { return JSON.parse(store.get('ko')) ?? []; } catch { return []; } };
const writeQueue = list => store.set('ko', list.length ? JSON.stringify(list.slice(-30)) : null);

/* Sparar en runda. Svarar med placeringen, eller null om servern inte nås just nu. */
export async function saveRound(round) {
  try { return await api('POST', 'rounds', round); } catch (e) {
    if (!(e.status >= 400 && e.status < 500)) writeQueue([...readQueue(), round]); else console.warn('Rundan avvisades:', e.message);
    return null;
  }
}
export async function sendQueue() {
  for (const round of readQueue()) {
    try { await api('POST', 'rounds', round); } catch (e) { if (!(e.status >= 400 && e.status < 500)) return; }
    writeQueue(readQueue().filter(r => r.id !== round.id));
  }
}
