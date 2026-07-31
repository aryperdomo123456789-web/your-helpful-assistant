import { cn } from "@/lib/utils";
import type { BingoCard } from "@/lib/bingo";

export function BingoCardGrid({
  card,
  drawn,
  compact,
}: {
  card: BingoCard;
  drawn: number[];
  compact?: boolean;
}) {
  const set = new Set(drawn);
  return (
    <div className="grid grid-cols-9 gap-1 rounded-xl bg-card p-2 ring-1 ring-border">
      {card.flat().map((n, i) => (
        <div
          key={i}
          className={cn(
            "flex aspect-square items-center justify-center rounded-md font-bold tabular-nums",
            compact ? "text-[11px]" : "text-base sm:text-lg",
            n === null
              ? "bg-muted/40"
              : set.has(n)
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_-2px_var(--color-primary)]"
                : "bg-secondary text-secondary-foreground",
          )}
        >
          {n ?? ""}
        </div>
      ))}
    </div>
  );
}