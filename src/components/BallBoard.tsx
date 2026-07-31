import { cn } from "@/lib/utils";
import { ballNickname } from "@/lib/bingo-calls";

/** Painel compacto 1–90 (usado em telas menores / POS). */
export function BallBoard({ drawn }: { drawn: number[] }) {
  const set = new Set(drawn);
  const last = drawn.length ? drawn[drawn.length - 1] : null;
  return (
    <div className="grid grid-cols-10 gap-1.5">
      {Array.from({ length: 90 }, (_, i) => i + 1).map((n) => (
        <div
          key={n}
          className={cn(
            "flex aspect-square items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all sm:text-sm",
            set.has(n)
              ? "bg-[image:var(--gradient-gold)] text-primary-foreground shadow-[0_0_14px_oklch(0.83_0.16_87/45%)]"
              : "bg-muted/40 text-muted-foreground ring-1 ring-border",
            n === last && "ring-2 ring-accent",
          )}
        >
          {n}
        </div>
      ))}
    </div>
  );
}

/** Bola gigante do locutor, com queda animada e apelido da casa. */
export function BigBall({ value, showNickname = false }: { value: number | null; showNickname?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        key={value ?? "empty"}
        className="animate-ball-drop animate-vegas-pulse relative flex size-40 items-center justify-center rounded-full bg-[image:var(--gradient-gold)] text-primary-foreground ring-4 ring-accent/60 sm:size-56"
      >
        <span className="absolute inset-3 rounded-full ring-2 ring-primary-foreground/25" />
        <span className="absolute left-6 top-6 size-10 rounded-full bg-primary-foreground/15 blur-md" />
        <span className="font-display text-6xl tabular-nums sm:text-8xl">{value ?? "--"}</span>
      </div>
      {showNickname && value && (
        <p className="max-w-[16rem] text-center font-display text-xl uppercase tracking-widest text-accent">
          “{ballNickname(value)}”
        </p>
      )}
    </div>
  );
}
