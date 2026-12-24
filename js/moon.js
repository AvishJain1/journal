// The moon on any night, from the main terms of its orbit (Meeus, Astronomical Algorithms, chapter 48).
const rad = Math.PI / 180;
/** Returns { lit: 0..1, waxing, angle: 0..360 } where 0 is new and 180 is full. */
export function moon(date) {
  const T = (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
  const D = (297.8501921 + 445267.1114034 * T) % 360;
  const M = (357.5291092 + 35999.0502909 * T) % 360;
  const A = (134.9633964 + 477198.8675055 * T) % 360;
  const s = (x) => Math.sin(x * rad);
  const angle = (((D + 6.289 * s(A) - 2.1 * s(M) + 1.274 * s(2 * D - A) + 0.658 * s(2 * D) + 0.214 * s(2 * A) + 0.11 * s(D)) % 360) + 360) % 360;
  return { angle, lit: (1 - Math.cos(angle * rad)) / 2, waxing: angle < 180 };
}
const NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
/** The four named moments last about a day each; the rest of the month is crescent or gibbous. */
export function moonName({ angle }) {
  for (let q = 0; q < 4; q++) if (Math.abs(((angle - q * 90 + 540) % 360) - 180) <= 7) return NAMES[q * 2];
  return NAMES[Math.floor(angle / 90) * 2 + 1];
}
/** The lit part as an SVG path on a circle of radius 45 around 50,50. Seen from the south it's mirrored. */
export function moonPath({ lit, waxing }, south = false) {
  const right = waxing !== south;
  const rx = Math.abs(1 - 2 * lit) * 45;
  const bulge = lit > 0.5;
  return `M50 5A45 45 0 0 ${right ? 1 : 0} 50 95A${rx.toFixed(2)} 45 0 0 ${right === bulge ? 1 : 0} 50 5Z`;
}
export const moonSvg = (m, south, cls = '') => `<svg class="moon ${cls}" viewBox="0 0 100 100" role="img" aria-label="${moonName(m)}"><circle class="dark" cx="50" cy="50" r="${cls ? 44 : 45}"/><path class="lit" d="${moonPath(m, south)}"/></svg>`;
