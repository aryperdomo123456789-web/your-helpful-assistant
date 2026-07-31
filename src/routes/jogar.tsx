import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { claimCard, listMyCards } from "@/lib/bingo.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BingoCardGrid } from "@/components/BingoCardGrid";
import { evaluateCard, ROUND_STATUS_LABEL } from "@/lib/bingo";

export const Route = createFileRoute("/jogar")({
  head: () => ({
    meta: [
      { title: "Minhas cartelas | Bingo do Bar" },
      { name: "description", content: "Ative a cartela pelo QR Code e acompanhe as bolas marcadas ao vivo no seu celular." },
      { property: "og:title", content: "Minhas cartelas | Bingo do Bar" },
      { property: "og:description", content: "Cartela digital ao vivo direto no seu celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayPage,
});

function PlayPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const doClaim = useServerFn(claimCard);
  const doList = useServerFn(listMyCards);
  const [cards, setCards] = useState<any[]>([]);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", search: { next: window.location.pathname + window.location.search } as never });
  }, [user, loading, navigate]);

  const refresh = useCallback(async () => {
    setCards((await doList({})) as any[]);
  }, [doList]);

  const claim = useCallback(
    async (value: string) => {
      setBusy(true);
      try {
        await doClaim({ data: { token: value } });
        toast.success("Cartela ativada!");
        setToken("");
        await refresh();
      } catch (e: any) {
        toast.error(e.message);
      } finally {
        setBusy(false);
      }
    },
    [doClaim, refresh],
  );

  useEffect(() => {
    if (!user) return;
    refresh().catch(() => undefined);
    const fromUrl = new URLSearchParams(window.location.search).get("c");
    if (fromUrl) claim(fromUrl);
  }, [user, refresh, claim]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("player-rounds")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rounds" }, () => {
        refresh().catch(() => undefined);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, refresh]);

  return (
    <main className="min-h-screen bg-background p-4 pb-16">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex items-center justify-between pt-4">
          <h1 className="text-2xl font-black">Minhas cartelas</h1>
          <Button variant="ghost" size="sm" asChild><Link to="/">Início</Link></Button>
        </header>

        <Card>
          <CardHeader><CardTitle className="text-base">Ativar cartela</CardTitle></CardHeader>
          <CardContent className="flex gap-2">
            <Input placeholder="Código da cartela" value={token} onChange={(e) => setToken(e.target.value)} />
            <Button disabled={busy || token.length < 6} onClick={() => claim(token.trim())}>Ativar</Button>
          </CardContent>
        </Card>

        {cards.length === 0 && (
          <p className="py-10 text-center text-muted-foreground">
            Nenhuma cartela ainda. Escaneie o QR da cartela comprada no balcão.
          </p>
        )}

        {cards.map((c) => {
          const drawn: number[] = c.rounds?.drawn_numbers ?? [];
          const res = evaluateCard(c.numbers, drawn);
          return (
            <Card key={c.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base font-mono">{c.serial}</CardTitle>
                <Badge variant={res.full_house ? "default" : "secondary"}>
                  {res.full_house ? "BINGO!" : res.double_line ? "Dupla linha!" : res.line ? "Linha!" : ROUND_STATUS_LABEL[c.rounds?.status ?? "scheduled"]}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2">
                <BingoCardGrid card={c.numbers} drawn={drawn} />
                <p className="text-sm text-muted-foreground">
                  {res.marked}/15 marcados · faltam {res.missingForFull} para a cartela cheia
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </main>
  );
}