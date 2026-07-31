import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { buyCardsOnline, getWallet, listOnlineRounds, verifyRound } from "@/lib/bingo.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney, ROUND_STATUS_LABEL } from "@/lib/bingo";

export const Route = createFileRoute("/online")({
  head: () => ({
    meta: [
      { title: "Bingo Online | Sala ao vivo e carteira" },
      {
        name: "description",
        content:
          "Entre nas salas de bingo online, compre cartelas com saldo da carteira e confira o sorteio verificável de cada rodada.",
      },
      { property: "og:title", content: "Bingo Online | Sala ao vivo e carteira" },
      {
        property: "og:description",
        content: "Salas ao vivo, carteira rastreável e sorteio auditável bola a bola.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnlinePage,
});

function OnlinePage() {
  const { user } = useAuth();
  const doRounds = useServerFn(listOnlineRounds);
  const doWallet = useServerFn(getWallet);
  const doBuy = useServerFn(buyCardsOnline);
  const doVerify = useServerFn(verifyRound);

  const [rounds, setRounds] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [tx, setTx] = useState<any[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [proof, setProof] = useState<any>(null);

  const refresh = useCallback(async () => {
    setRounds((await doRounds({})) as any[]);
    if (user) {
      const w: any = await doWallet({});
      setWallet(w.wallet);
      setTx(w.transactions);
    }
  }, [doRounds, doWallet, user]);

  useEffect(() => {
    refresh().catch((e) => toast.error(e.message));
  }, [refresh]);

  useEffect(() => {
    const channel = supabase
      .channel("online-lobby")
      .on("postgres_changes", { event: "*", schema: "public", table: "rounds" }, () => {
        refresh().catch(() => undefined);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  async function buy(roundId: string) {
    setBusy(true);
    try {
      await doBuy({ data: { roundId, quantity: qty[roundId] ?? 1 } });
      toast.success("Cartelas compradas! Acompanhe em Minhas cartelas.");
      await refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(roundId: string) {
    try {
      setProof(await doVerify({ data: { roundId } }));
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Sala online</p>
            <h1 className="font-display text-4xl text-primary">Bingo ao vivo</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/jogar">Minhas cartelas</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/">Início</Link>
            </Button>
          </div>
        </header>

        <Card className="gold-frame felt-surface">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Minha carteira</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end justify-between gap-4">
            {user ? (
              <>
                <div>
                  <p className="font-display text-5xl text-primary">
                    {formatMoney(wallet?.balance ?? 0)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Depositado {formatMoney(wallet?.total_deposited ?? 0)} · Sacado{" "}
                    {formatMoney(wallet?.total_withdrawn ?? 0)}
                  </p>
                </div>
                <p className="max-w-xs text-sm text-muted-foreground">
                  Recargas e saques são feitos no caixa do bar e registrados no extrato abaixo.
                </p>
              </>
            ) : (
              <div className="flex w-full items-center justify-between gap-4">
                <p className="text-muted-foreground">Entre para ver seu saldo e comprar cartelas.</p>
                <Button asChild>
                  <Link to="/auth">Entrar</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <section className="space-y-4">
          <h2 className="font-display text-2xl">Salas abertas</h2>
          {rounds.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              Nenhuma sala online no ar agora. Volte em instantes.
            </p>
          )}
          {rounds.map((r) => (
            <Card key={r.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                <CardTitle className="text-base">
                  {r.venues?.name ?? "Sala"} · <span className="font-mono">{r.code}</span>{" "}
                  <Badge variant="secondary">{ROUND_STATUS_LABEL[r.status]}</Badge>
                </CardTitle>
                <span className="font-display text-2xl text-primary">{formatMoney(r.pot)}</span>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Cartela {formatMoney(r.card_price)} · {(r.drawn_numbers ?? []).length}/90 bolas ·
                  prêmios {r.prize_line_percent}% linha, {r.prize_double_percent}% dupla,{" "}
                  {r.prize_full_percent}% cheia
                </p>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  Hash do sorteio: {r.server_seed_hash ?? "—"}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    className="w-24"
                    value={qty[r.id] ?? 1}
                    onChange={(e) =>
                      setQty((q) => ({ ...q, [r.id]: Math.max(1, Number(e.target.value)) }))
                    }
                  />
                  <Button
                    disabled={busy || !user || !["scheduled", "selling"].includes(r.status)}
                    onClick={() => buy(r.id)}
                  >
                    Comprar cartelas
                  </Button>
                  <Button variant="outline" onClick={() => verify(r.id)}>
                    Verificar sorteio
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        {proof && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Auditoria da rodada {proof.code}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="break-all font-mono text-xs">hash: {proof.hash}</p>
              {proof.revealed ? (
                <>
                  <p className="break-all font-mono text-xs">semente: {proof.seed}</p>
                  <p className={proof.valid ? "text-primary" : "text-destructive"}>
                    {proof.valid
                      ? "✔ Bolas conferem exatamente com a semente publicada."
                      : "✖ Divergência detectada nas bolas."}
                  </p>
                  <p className="break-words font-mono text-xs text-muted-foreground">
                    ordem completa: {proof.sequence.join(", ")}
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  A semente é revelada quando a rodada encerra. Guarde o hash acima para conferir.
                </p>
              )}
              <Button variant="ghost" size="sm" onClick={() => setProof(null)}>
                Fechar
              </Button>
            </CardContent>
          </Card>
        )}

        {user && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Extrato ({tx.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {tx.length === 0 && <p className="text-muted-foreground">Sem movimentações ainda.</p>}
              {tx.map((t) => (
                <div key={t.id} className="flex items-center justify-between border-b border-border/60 py-1">
                  <span className="text-muted-foreground">
                    {new Date(t.created_at).toLocaleString("pt-BR")} · {t.note ?? t.type}
                  </span>
                  <span className={Number(t.amount) < 0 ? "text-destructive" : "text-primary"}>
                    {formatMoney(t.amount)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}