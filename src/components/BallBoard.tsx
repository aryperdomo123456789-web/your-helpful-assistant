import { cn } from "@/lib/utils";

export function BallBoard({ drawn }: { drawn: number[] }) {
  const set = new Set(drawn);
  return (
    <div className="grid grid-cols-10 gap-1.5">
      {Array.from({ length: 90 }, (_, i) => i + 1).map((n) => (
        <div
          key={n}
          className={cn(
            "flex aspect-square items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all sm:text-sm",
            set.has(n)
              ? "bg-accent text-accent-foreground shadow-[0_0_14px_var(--color-accent)] ring-2 ring-primary"
              : "bg-muted/40 text-muted-foreground ring-1 ring-border",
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
    <div className="animate-vegas-pulse relative flex size-40 items-center justify-center rounded-full bg-[image:var(--gradient-gold)] text-primary-foreground ring-4 ring-accent/60 sm:size-56">
      <span className="absolute inset-3 rounded-full ring-2 ring-primary-foreground/25" />
      <span className="font-display text-6xl tabular-nums sm:text-8xl">{value ?? "--"}</span>
    </div>
  );
}