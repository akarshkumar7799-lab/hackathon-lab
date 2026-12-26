interface AccuracyRingProps {
  accuracy: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function AccuracyRing({
  accuracy,
  size = 112,
  strokeWidth = 9,
  label = 'Accuracy',
}: AccuracyRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(accuracy)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const tone =
    clamped === 100
      ? { stroke: '#34d399', text: 'text-emerald-400', glow: 'rgba(52,211,153,0.35)' }
      : clamped >= 60
        ? { stroke: '#38bdf8', text: 'text-sky-400', glow: 'rgba(56,189,248,0.35)' }
        : clamped > 0
          ? { stroke: '#fbbf24', text: 'text-amber-400', glow: 'rgba(251,191,36,0.3)' }
          : { stroke: '#fb7185', text: 'text-rose-400', glow: 'rgba(251,113,133,0.3)' };

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
            filter: `drop-shadow(0 0 8px ${tone.glow})`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`font-display font-bold tabular-nums leading-none ${tone.text}`} style={{ fontSize: size * 0.24 }}>
          {clamped}%
        </span>
        <span className="text-[11px] text-[#8b9bb8] mt-1">{label}</span>
      </div>
    </div>
  );
}

export function AccuracyBar({ accuracy }: { accuracy: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(accuracy)));
  const fillClass =
    clamped === 100
      ? 'from-emerald-500 to-teal-400'
      : clamped >= 60
        ? 'from-[#3b82f6] to-[#38bdf8]'
        : clamped > 0
          ? 'from-amber-500 to-yellow-400'
          : 'from-rose-500 to-red-400';

  return (
    <div className="w-full h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${fillClass} transition-all duration-500`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
