import {
  SILHOUETTES,
  TONE_STOPS,
  type Silhouette,
  type Tone,
} from "@/lib/demo/silhouettes";

/**
 * Minimal line-art stand-in for product photography: a soft pink gradient
 * with a garment outline. Used for demo cards and for real products that
 * don't have a photo yet (or whose photo failed to load).
 */
export function LingeriePlaceholder({
  silhouette,
  tone,
  className,
}: {
  silhouette: Silhouette;
  tone: Tone;
  className?: string;
}) {
  const [from, via, to] = TONE_STOPS[tone];

  return (
    <div
      aria-hidden="true"
      className={`flex h-full w-full items-center justify-center ${className ?? ""}`}
      style={{ backgroundImage: `linear-gradient(to bottom right, ${from}, ${via}, ${to})` }}
    >
      <div className="h-2/5 w-2/5 text-foreground/35">
        <svg
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {SILHOUETTES[silhouette].map((part, index) => (
            <path
              key={index}
              d={part.d}
              transform={
                part.scale
                  ? `translate(${part.dx ?? 0} ${part.dy ?? 0}) scale(${part.scale})`
                  : undefined
              }
              // Keep the line weight constant when a part is scaled down.
              strokeWidth={part.scale ? 1.5 / part.scale : undefined}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
