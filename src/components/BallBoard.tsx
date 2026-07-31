import { cn } from "@/lib/utils";

export function BallBoard({ drawn }: { drawn: number[] }) {
  const set = new Set(drawn);
  return (
    <div className="grid grid-cols-10 gap-1.5">
      {Array.from({ length: 90 }, (_, i) => i + 1).map((n) => (
        <div
          key={n}
          className={cn(
            "flex aspect-square items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors sm:text-sm",
            set.has(n)
              ? "bg-accent text-accent-foreground ring-2 ring-primary"
              : "bg-muted/40 text-muted-foreground",
          )}
        >
          {n}
        </div>
      ))}
    </div>
  );
}

export function BigBall({ value }: { value: number | null }) {
  return (
    <div className="relative flex size-40 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_0_60px_-10px_var(--color-primary)] sm:size-56">
      <span className="text-6xl font-black tabular-nums sm:text-8xl">{value ?? "--"}</span>
    </div>
  );
}