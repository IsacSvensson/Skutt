/* Kopplingen mellan träningen och resten av spelet. Filen har inga egna beroenden, så att spelloopen, kameran och kalibreringen kan läsa den utan att ladda träningen.
   on = ett pass pågår, från starten till att man lämnar sista skärmen. Allt fylls i av pass.js.
   tick = en bild, seen och lost = det kameran ser, blind = kameran slutade fungera, key = en tangent, stop = lämna läget. view = tagningen, ljud = hur mycket av världens ljud som hörs. */
export const traning = { on: false, view: null, ljud: 0, tick() {}, seen() {}, lost() {}, blind() {}, key() {}, stop() {} };
