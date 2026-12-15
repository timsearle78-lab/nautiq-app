/** A small drawing of a GPS track ([lat, lon] pairs), north up. No map tiles. */
export function TrackSketch({ track, height = 120 }: { track: [number, number][]; height?: number }) {
  if (track.length < 2) return null;
  const lat0 = track.reduce((s, p) => s + p[0], 0) / track.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = track.map((p) => p[1] * k);
  const ys = track.map((p) => -p[0]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = Math.max(maxX - minX, 1e-6), h = Math.max(maxY - minY, 1e-6);
  const pad = 6;
  const size = 100;
  const scale = (size - 2 * pad) / Math.max(w, h);
  const ox = pad + ((size - 2 * pad) - w * scale) / 2;
  const oy = pad + ((size - 2 * pad) - h * scale) / 2;
  const pts = xs.map((x, i) => [ox + (x - minX) * scale, oy + (ys[i] - minY) * scale] as const);
  const d = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const [sx, sy] = pts[0];
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ height, width: height }} role="img" aria-label="Race track">
      <rect x="0" y="0" width={size} height={size} rx="8" fill="#F4F7FA" stroke="#DBE3EA" />
      <path d={d} fill="none" stroke="#0B7EB8" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={sx} cy={sy} r="2.6" fill="#0E7A3D" />
      <circle cx={ex} cy={ey} r="2.6" fill="#E0342A" />
    </svg>
  );
}
