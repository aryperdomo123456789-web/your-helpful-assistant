import { formatMoney, PATTERN_LABEL } from "@/lib/bingo";

export type WinnerBanner = {
  id: string;
  pattern: string;
  prize: number | string;
  serial?: string | null;
};

/** Tela cheia de "BINGO!" — o momento alto da casa. */
export function WinnerOverlay({ winner, onDone }: { winner: WinnerBanner; onDone: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/92 backdrop-blur-sm"
      onClick={onDone}
    >
      <div className="marquee-lights-animated absolute inset-x-0 top-0 h-2" />
      <div className="marquee-lights-animated absolute inset-x-0 bottom-0 h-2" />
      <div className="animate-winner-burst gold-frame felt-surface mx-6 max-w-3xl rounded-3xl px-12 py-14 text-center">
        <p className="text-sm uppercase tracking-[0.5em] text-accent">Temos vencedor</p>
        <h2 className="jackpot-shimmer font-display text-8xl leading-none sm:text-9xl">BINGO!</h2>
        <p className="mt-4 font-display text-3xl text-foreground">
          {PATTERN_LABEL[winner.pattern] ?? winner.pattern}
        </p>
        {winner.serial && (
          <p className="mt-1 text-lg text-muted-foreground">Cartela {winner.serial}</p>
        )}
        <p className="mt-6 font-display text-6xl text-primary">{formatMoney(winner.prize)}</p>
      </div>
    </div>
  );
}
