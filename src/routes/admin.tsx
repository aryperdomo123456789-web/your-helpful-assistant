import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  bootstrapAdmin,
  createVenue,
  createUser,
  getAdminOverview,
  grantRole,
  listTeam,
  revokeRole,
  updateVenue,
} from "@/lib/bingo.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMoney, ROUND_STATUS_LABEL } from "@/lib/bingo";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel Admin | Bingo do Bar" },
      { name: "description", content: "Gestão de bares, rodadas, caixa e auditoria completa do sistema de bingo." },
      { property: "og:title", content: "Painel Admin | Bingo do Bar" },
      { property: "og:description", content: "Controle financeiro e operacional 100% rastreável." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const overview = useServerFn(getAdminOverview);
  const doBootstrap = useServerFn(bootstrapAdmin);
  const doCreateVenue = useServerFn(createVenue);
  const doUpdateVenue = useServerFn(updateVenue);
  const doGrant = useServerFn(grantRole);
  const doCreateUser = useServerFn(createUser);
  const doListTeam = useServerFn(listTeam);
  const doRevoke = useServerFn(revokeRole);

  const [data, setData] = useState<any>(null);
  const [team, setTeam] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [newVenue, setNewVenue] = useState({ name: "", slug: "", address: "" });
  const [roleForm, setRoleForm] = useState({ email: "", role: "bar", venueId: "" });
  const [userForm, setUserForm] = useState({
    email: "",
    password: "",
    displayName: "",
    role: "player",
    venueId: "",
  });
  const [account, setAccount] = useState({ email: "", password: "", confirm: "" });

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", search: { next: "/admin" } as never });
  }, [user, loading, navigate]);

  const refresh = useCallback(async () => {
    setData(await overview({}));
    try {
      setTeam((await doListTeam({})) as any[]);
    } catch {
      setTeam([]);
    }
  }, [overview, doListTeam]);

  useEffect(() => {
    if (user?.email) setAccount((a) => ({ ...a, email: a.email || user.email! }));
  }, [user]);

  useEffect(() => {
    if (user) refresh().catch((e) => toast.error(e.message));
  }, [user, refresh]);

  async function saveAccount() {
    if (account.password && account.password !== account.confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    const patch: { email?: string; password?: string } = {};
    if (account.email && account.email !== user?.email) patch.email = account.email;
    if (account.password) patch.password = account.password;
    if (!patch.email && !patch.password) {
      toast.error("Mude o e-mail ou a senha antes de salvar.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser(patch);
    setBusy(false);
    if (error) return toast.error(error.message);
    setAccount((a) => ({ ...a, password: "", confirm: "" }));
    toast.success(
      patch.email
        ? "Dados salvos. Confirme o novo e-mail pela caixa de entrada."
        : "Senha atualizada!",
    );
  }

  async function action(fn: () => Promise<unknown>, msg: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
      await refresh();
    } catch (e: any) {
      toast.error(e.message ?? "Deu ruim");
    } finally {
      setBusy(false);
    }
  }

  const revenue = (data?.ledger ?? []).reduce(
    (acc: number, l: any) => acc + (l.kind === "card_sale" ? Number(l.amount) : 0),
    0,
  );
  const payouts = (data?.ledger ?? []).reduce(
    (acc: number, l: any) => acc + (l.kind === "prize_payout" ? Number(l.amount) : 0),
    0,
  );

  if (!data) {
    return <main className="grid min-h-screen place-items-center text-muted-foreground">Carregando painel…</main>;
  }

  if (!data.actor?.isAdmin) {
    return (
      <main className="grid min-h-screen place-items-center p-6 text-center">
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Acesso restrito</h1>
          <p className="text-muted-foreground">Sua conta não tem papel de administrador.</p>
          <Button disabled={busy} onClick={() => action(() => doBootstrap({}), "Você virou admin!")}>
            Reivindicar admin (primeiro acesso)
          </Button>
          <div><Button variant="ghost" asChild><Link to="/">Voltar</Link></Button></div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Central de controle</p>
            <h1 className="text-3xl font-black">Painel Admin</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild><Link to="/bar">Painel do bar</Link></Button>
            <Button variant="outline" asChild><Link to="/tv">Telão</Link></Button>
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Faturamento (cartelas)" value={formatMoney(revenue)} />
          <Stat label="Prêmios pagos" value={formatMoney(payouts)} />
          <Stat label="Margem" value={formatMoney(revenue - payouts)} />
        </div>

        <Tabs defaultValue="venues">
          <TabsList>
            <TabsTrigger value="venues">Bares</TabsTrigger>
            <TabsTrigger value="economy">Economia</TabsTrigger>
            <TabsTrigger value="rounds">Rodadas</TabsTrigger>
            <TabsTrigger value="ledger">Caixa</TabsTrigger>
            <TabsTrigger value="audit">Auditoria</TabsTrigger>
            <TabsTrigger value="team">Equipe</TabsTrigger>
            <TabsTrigger value="account">Minha conta</TabsTrigger>
          </TabsList>

          <TabsContent value="venues" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Novo bar</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <Field label="Nome" value={newVenue.name} onChange={(v) => setNewVenue({ ...newVenue, name: v })} />
                <Field label="Slug" value={newVenue.slug} onChange={(v) => setNewVenue({ ...newVenue, slug: v })} />
                <Field label="Endereço" value={newVenue.address} onChange={(v) => setNewVenue({ ...newVenue, address: v })} />
                <Button disabled={busy}
                  onClick={() => action(() => doCreateVenue({ data: { ...newVenue, address: newVenue.address || undefined } }), "Bar criado!")}>
                  Criar
                </Button>
              </CardContent>
            </Card>
            {data.venues.map((v: any) => (
              <VenueCard key={v.id} venue={v} busy={busy}
                onSave={(patch) => action(() => doUpdateVenue({ data: { venueId: v.id, ...patch } }), "Configuração salva")} />
            ))}
          </TabsContent>

          <TabsContent value="economy" className="space-y-4">
            <EconomyGuide />
            {data.venues.map((v: any) => (
              <EconomyCard
                key={v.id}
                venue={v}
                busy={busy}
                onSave={(patch) =>
                  action(
                    () => doUpdateVenue({ data: { venueId: v.id, ...patch } }),
                    "Economia atualizada. Vale a partir da próxima rodada.",
                  )
                }
              />
            ))}
            {data.venues.length === 0 && (
              <p className="text-sm text-muted-foreground">Crie um bar na aba "Bares" para configurar a economia.</p>
            )}
          </TabsContent>

          <TabsContent value="rounds">
            <Card><CardContent className="p-0">
              {/* rodadas */}
              <SimpleTable
                head={["Rodada", "Bar", "Status", "Bolas", "Prêmio", "Quando"]}
                rows={data.rounds.map((r: any) => [
                  r.code, r.venues?.name ?? "-",
                  <Badge key={r.id} variant="secondary">{ROUND_STATUS_LABEL[r.status]}</Badge>,
                  `${(r.drawn_numbers ?? []).length}/90`,
                  formatMoney(r.pot),
                  new Date(r.scheduled_at).toLocaleString("pt-BR"),
                ])}
              />
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="ledger">
            <Card><CardContent className="p-0">
              <SimpleTable
                head={["Tipo", "Valor", "Descrição", "Data"]}
                rows={data.ledger.map((l: any) => [
                  l.kind, formatMoney(l.amount), l.description ?? "-",
                  new Date(l.created_at).toLocaleString("pt-BR"),
                ])}
              />
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="audit">
            <Card><CardContent className="p-0">
              <SimpleTable
                head={["Ação", "Entidade", "Data"]}
                rows={data.audit.map((a: any) => [
                  a.action, `${a.entity} ${String(a.entity_id ?? "").slice(0, 8)}`,
                  new Date(a.created_at).toLocaleString("pt-BR"),
                ])}
              />
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="team" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Criar usuário</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <Field label="Nome" value={userForm.displayName} onChange={(v) => setUserForm({ ...userForm, displayName: v })} />
                <Field label="E-mail" value={userForm.email} onChange={(v) => setUserForm({ ...userForm, email: v })} />
                <div className="space-y-2">
                  <Label>Senha (mín. 8)</Label>
                  <Input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Papel</Label>
                  <select className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                    <option value="player">Jogador</option>
                    <option value="bar">Operador do bar</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Bar</Label>
                  <select className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={userForm.venueId} onChange={(e) => setUserForm({ ...userForm, venueId: e.target.value })}>
                    <option value="">Nenhum</option>
                    {data.venues.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
                <Button disabled={busy}
                  onClick={() => action(async () => {
                    await doCreateUser({ data: {
                      email: userForm.email.trim(),
                      password: userForm.password,
                      displayName: userForm.displayName.trim() || undefined,
                      role: userForm.role as any,
                      venueId: userForm.venueId || null,
                    } });
                    setUserForm({ email: "", password: "", displayName: "", role: "player", venueId: "" });
                  }, "Usuário criado!")}>
                  Criar usuário
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Dar acesso</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <Field label="E-mail" value={roleForm.email} onChange={(v) => setRoleForm({ ...roleForm, email: v })} />
                <div className="space-y-2">
                  <Label>Papel</Label>
                  <select className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={roleForm.role} onChange={(e) => setRoleForm({ ...roleForm, role: e.target.value })}>
                    <option value="bar">Operador do bar</option>
                    <option value="admin">Administrador</option>
                    <option value="player">Jogador</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Bar</Label>
                  <select className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={roleForm.venueId} onChange={(e) => setRoleForm({ ...roleForm, venueId: e.target.value })}>
                    <option value="">Nenhum</option>
                    {data.venues.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
                <Button disabled={busy}
                  onClick={() => action(() => doGrant({ data: { email: roleForm.email, role: roleForm.role as any, venueId: roleForm.venueId || null } }), "Acesso concedido")}>
                  Conceder
                </Button>
              </CardContent>
            </Card>

            <Card><CardContent className="p-0">
              <SimpleTable
                head={["E-mail", "Papel", "Bar", "Desde", ""]}
                rows={team.map((t: any) => [
                  t.email,
                  <Badge key={`${t.userId}-${t.role}`} variant="secondary">{t.role}</Badge>,
                  data.venues.find((v: any) => v.id === t.venueId)?.name ?? "-",
                  new Date(t.createdAt).toLocaleDateString("pt-BR"),
                  <Button key={`rm-${t.userId}-${t.role}`} size="sm" variant="ghost" disabled={busy}
                    onClick={() => action(() => doRevoke({ data: { userId: t.userId, role: t.role } }), "Acesso removido")}>
                    Remover
                  </Button>,
                ])}
              />
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="account">
            <Card>
              <CardHeader><CardTitle className="text-base">Meu login</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-end gap-3">
                  <Field label="E-mail de acesso" value={account.email} onChange={(v) => setAccount({ ...account, email: v })} />
                  <div className="space-y-2">
                    <Label>Nova senha</Label>
                    <Input type="password" placeholder="deixe vazio para manter"
                      value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Confirmar senha</Label>
                    <Input type="password" value={account.confirm} onChange={(e) => setAccount({ ...account, confirm: e.target.value })} />
                  </div>
                  <Button disabled={busy} onClick={saveAccount}>Salvar</Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Ao trocar o e-mail, o Supabase envia uma confirmação para o novo endereço. A senha muda na hora.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card p-5 ring-1 ring-border">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-black text-foreground">{value}</p>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function VenueCard({ venue, busy, onSave }: { venue: any; busy: boolean; onSave: (patch: any) => void }) {
  const [form, setForm] = useState({
    round_interval_minutes: venue.round_interval_minutes,
    card_price: Number(venue.card_price),
    prize_percent: venue.prize_percent,
    auto_draw_seconds: venue.auto_draw_seconds,
  });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{venue.name} <span className="font-mono text-xs text-muted-foreground">/{venue.slug}</span></CardTitle></CardHeader>
      <CardContent className="flex flex-wrap items-end gap-3">
        <NumField label="Intervalo (min)" value={form.round_interval_minutes} onChange={(v) => setForm({ ...form, round_interval_minutes: v })} />
        <NumField label="Preço cartela" value={form.card_price} step={0.5} onChange={(v) => setForm({ ...form, card_price: v })} />
        <NumField label="% prêmio" value={form.prize_percent} onChange={(v) => setForm({ ...form, prize_percent: v })} />
        <NumField label="Bola a cada (s)" value={form.auto_draw_seconds} onChange={(v) => setForm({ ...form, auto_draw_seconds: v })} />
        <Button disabled={busy} onClick={() => onSave(form)}>Salvar</Button>
      </CardContent>
    </Card>
  );
}

function NumField({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input className="w-32" type="number" step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: any[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {r.map((c, j) => <td key={j} className="px-4 py-3">{c}</td>)}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td className="px-4 py-6 text-muted-foreground" colSpan={head.length}>Nada por aqui ainda.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}