const PAD = 6;

export function VocabSpark({
  history,
  width = 100,
  height = 40,
}: {
  history: { date: string; percent: number | null }[];
  width?: number;
  height?: number;
}) {
  const n = history.length;
  const usableWidth = width - PAD * 2;
  const usableHeight = height - PAD * 2;

  const points = history
    .map((h, i) => {
      if (h.percent === null) {
        return null;
      }
      const x = n <= 1 ? width / 2 : PAD + (i * usableWidth) / (n - 1);
      const y = PAD + usableHeight - (h.percent / 100) * usableHeight;
      return { x, y };
    })
    .filter((p): p is { x: number; y: number } => p !== null);

  if (points.length === 0) {
    return null;
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="최근 어휘 성취도 추이"
    >
      <polyline
        points={points.map((p) => `${p.x},${p.y}`).join(" ")}
        fill="none"
        stroke="var(--blue-600)"
        strokeWidth={2}
      />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={2.5} fill="var(--blue-600)" />
      ))}
    </svg>
  );
}
