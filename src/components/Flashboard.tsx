import { cn } from "@/lib/utils";

/**
 * Flashboard 90 bolas no padrão das casas de bingo (9 linhas de 10),
 * com destaque da última bola chamada e contadores por dezena.
 */
export function Flashboard({ drawn }: { drawn: number[] }) {
  const set = new Set(drawn);
  const last = drawn.length ? drawn[drawn.length - 1] : null;
  const decades = Array.from({ length: 9 }, (_, d) =>
    Array.from({ length: 10 }, (_, i) => d * 10 + i + 1),
  );

  return (
    <div className="felt-surface gold-frame rounded-2xl p-4 sm:p-5">
      <div className="space-y-1.5">
        {decades.map((row, idx) => {
          const hits = row.filter((n) => set.has(n)).length;
          return (
            <div key={idx} className="flex items-center gap-2">
              <div className="grid flex-1 grid-cols-10 gap-1.5">
                {row.map((n) => {
                  const on = set.has(n);
                  return (
                    <div
                      key={n}
                      className={cn(
                        "flex aspect-square items-center justify-center rounded-md text-sm font-bold tabular-nums transition-all duration-300 sm:rounded-lg sm:text-lg",
                        on
                          ? "bg-[image:var(--gradient-gold)] text-primary-foreground shadow-[0_0_16px_oklch(0.83_0.16_87/45%)]"
                          : "bg-background/45 text-muted-foreground/55 ring-1 ring-border",
                        n === last && "animate-flash-hit ring-2 ring-accent",
                      )}
                    >
                      {n}
                    </div>
                  );
                })}
              </div>
              <span className="w-8 shrink-0 text-right font-display text-sm text-primary/70 tabular-nums">
                {hits}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
