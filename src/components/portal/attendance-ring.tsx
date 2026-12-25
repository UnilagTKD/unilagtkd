const RADIUS = 46;
const LENGTH = 2 * Math.PI * RADIUS;

/** Attendance as a ring, with a notch at the threshold that keeps you active. */
export function AttendanceRing({ pct, threshold }: { pct: number | null; threshold: number }) {
  const value = pct ?? 0;
  const color = pct === null || value >= threshold ? "var(--brand-blue)" : "var(--brand-red)";
  return (
    <div className="relative h-32 w-32 flex-none">
      <svg aria-hidden viewBox="0 0 112 112" className="h-full w-full -rotate-90">
        <circle cx="56" cy="56" r={RADIUS} fill="none" stroke="var(--ui-tint)" strokeWidth="10" />
        {value > 0 && (
          <circle cx="56" cy="56" r={RADIUS} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" className="ui-ring"
            strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - value / 100)} style={{ "--ring-length": LENGTH } as React.CSSProperties} />
        )}
        <line x1="96" x2="108" y1="56" y2="56" stroke="var(--brand-black)" strokeWidth="2" transform={`rotate(${threshold * 3.6} 56 56)`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="ui-stat-value">{pct === null ? "–" : `${pct}%`}</span>
      </div>
    </div>
  );
}
