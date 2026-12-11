// Numeri casuali "riproducibili": stessa richiesta = stessa playlist; "Rigenera" cambia variante.
export function casualeDa(seme: string): () => number {
  let h = 1779033703 ^ seme.length;
  for (let i = 0; i < seme.length; i++) {
    h = Math.imul(h ^ seme.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** true se il testo usa solo l'alfabeto latino (accenti compresi): niente cirillico, arabo, ecc. */
export function soloLatino(s: string): boolean {
  for (const ch of s.match(/\p{L}/gu) ?? [])
    if (!/\p{Script=Latin}/u.test(ch)) return false;
  return true;
}
