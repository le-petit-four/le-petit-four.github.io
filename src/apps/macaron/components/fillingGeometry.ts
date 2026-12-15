// Interpolate matching cubic path segments. At full pressure the curve is
// the brand's 62×10, radius-5 filling band; its base never leaves y=33.
export function fillingPath(pressure: number): string {
  const p = Math.max(0, Math.min(1, pressure));
  const mix = (from: number, to: number) => from + (to - from) * p;
  const top = mix(15, 23), right = mix(60, 71), left = mix(20, 9);
  const shoulder = mix(40, 66), base = mix(57, 66), mid = mix(27, 28);
  const corner = 5 * 0.5522847498;
  return [
    'M', 40, top, 'L', shoulder, top,
    'C', mix(51, 66 + corner), top, right, mix(21, 28 - corner), right, mid,
    'C', right, mix(31, 28 + corner), mix(60, 66 + corner), 33, base, 33,
    'L', 80 - base, 33,
    'C', mix(20, 14 - corner), 33, left, mix(31, 28 + corner), left, mid,
    'C', left, mix(21, 28 - corner), mix(29, 14 - corner), top, 80 - shoulder, top,
    'Z',
  ].join(' ');
}
