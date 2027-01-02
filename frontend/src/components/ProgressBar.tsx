interface ProgressBarProps {
  current: number;
  total: number;
}

export default function ProgressBar({ current, total }: ProgressBarProps) {
  const percent = Math.min(100, Math.max(0, Math.round((current / total) * 100)));
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label="Reading progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12"
      >
        <div
          className="h-full rounded-full bg-amber-500 transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-xs text-stone-300 tabular-nums">{percent}%</span>
    </div>
  );
}
