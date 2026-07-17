import { useId } from "react";

interface StarRatingProps {
  value?: number | null;
  onChange?: (value: number) => void;
  readOnly?: boolean;
}

const STARS = [1, 2, 3, 4, 5];

export default function StarRating({ value, onChange, readOnly }: StarRatingProps) {
  const rating = value ?? 0;

  function handleClick(event: React.MouseEvent<HTMLButtonElement>, star: number) {
    if (readOnly || !onChange) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickedHalf = event.clientX - rect.left < rect.width / 2;
    onChange(clickedHalf ? star - 0.5 : star);
  }

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-0.5" role={readOnly ? undefined : "radiogroup"} aria-label="Rating">
        {STARS.map((star) => {
          const fillPercent = rating >= star ? 1 : rating >= star - 0.5 ? 0.5 : 0;
          return (
            <button
              key={star}
              type="button"
              disabled={readOnly}
              onClick={(e) => handleClick(e, star)}
              className="h-6 w-6 text-amber-400 disabled:cursor-default"
              aria-label={`${star} star${star > 1 ? "s" : ""}`}
            >
              <Star fillPercent={fillPercent} />
            </button>
          );
        })}
      </div>
      {value != null && <span className="text-sm text-stone-400">{value.toFixed(1)}</span>}
    </div>
  );
}

function Star({ fillPercent }: { fillPercent: number }) {
  const gradientId = useId();
  return (
    <svg viewBox="0 0 20 20" className="h-full w-full">
      <defs>
        <linearGradient id={gradientId}>
          <stop offset={`${fillPercent * 100}%`} stopColor="currentColor" />
          <stop offset={`${fillPercent * 100}%`} stopColor="transparent" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
        d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1.99 5.8L10 14.9l-5.2 2.73.99-5.8-4.21-4.1 5.82-.85L10 1.5z"
      />
    </svg>
  );
}
