/* Sidan får bara hämta saker från sin egen adress. Därför kan kamerabilden inte skickas någonstans. Används av servern och av den statiska versionen. */
export const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'";
