import { cn } from "@/lib/utils";
import { PATTERN_LABEL } from "@/lib/bingo";

const SHAPES: Record<string, number[]> = {
  line: [0],
  double_line: [0, 1],
  full_house: [0, 1, 2],
};

/** Mini cartela 3x9 mostrando o padrão que está valendo agora. */
export function PatternPreview({ pattern }: { pattern: string }) {
  const rows = SHAPES[pattern] ?? SHAPES.full_house;
  return (
    <div className="space-y-2">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Valendo agora</p>
      <p className="font-display text-2xl text-primary">{PATTERN_LABEL[pattern] ?? "Cartela cheia"}</p>
      <div className="grid gap-1">
        {[0, 1, 2].map((r) => (
          <div key={r} className="grid grid-cols-9 gap-1">
            {Array.from({ length: 9 }, (_, c) => (
              <span
                key={c}
                className={cn(
                  "aspect-square rounded-[3px]",
                  rows.includes(r) ? "bg-primary" : "bg-muted/50",
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
