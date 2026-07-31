import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const bootstrapAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { audit } = await import("./bingo.server");
    // Só o e-mail dono configurado no servidor pode reivindicar o admin inicial.
    const ownerEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? "").trim().toLowerCase();
    const callerEmail = String((context.claims as any)?.email ?? "").trim().toLowerCase();
    if (!ownerEmail || callerEmail !== ownerEmail) {
      throw new Error("Esta conta não pode reivindicar o administrador.");
    }
    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) > 0) return { promoted: false };
    const { data: venue } = await supabaseAdmin.from("venues").select("id").limit(1).maybeSingle();
    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: context.userId, role: "admin", venue_id: venue?.id ?? null });
    await audit(supabaseAdmin, {
      actor_id: context.userId,
      action: "bootstrap_admin",
      entity: "user_roles",
    });
    return { promoted: true };
  });

/** Admin cria usuários (comuns ou administradores) direto do painel. */
export const createUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        email: z.string().trim().email(),
        password: z.string().min(8).max(72),
        displayName: z.string().trim().min(2).max(80).optional(),
        role: z.enum(["admin", "bar", "player"]),
        venueId: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    if (!actor.isAdmin) throw new Error("Só administrador pode criar usuários.");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { display_name: data.displayName ?? data.email.split("@")[0] },
    });
    if (error) throw new Error(error.message);
    const newUserId = created.user!.id;

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: newUserId, role: data.role, venue_id: data.venueId ?? null },
        { onConflict: "user_id,role" },
      );
    if (roleError) throw new Error(roleError.message);
    if (data.venueId) {
      await supabaseAdmin.from("profiles").update({ venue_id: data.venueId }).eq("id", newUserId);
    }
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: data.venueId ?? null,
      action: "user_created",
      entity: "auth.users",
      entity_id: newUserId,
      payload: { email: data.email, role: data.role },
    });
    return { ok: true, userId: newUserId };
  });

/** Lista os usuários com papel atribuído (visão do admin). */
export const listTeam = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    if (!actor.isAdmin) throw new Error("Só administrador pode ver a equipe.");
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role, venue_id, created_at")
      .order("created_at", { ascending: false });
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const emailById = new Map((list?.users ?? []).map((u) => [u.id, u.email ?? "—"]));
    return (roles ?? []).map((r: any) => ({
      userId: r.user_id,
      email: emailById.get(r.user_id) ?? "—",
      role: r.role,
      venueId: r.venue_id,
      createdAt: r.created_at,
    }));
  });

/** Remove um papel de um usuário (o admin não consegue se auto-remover). */
export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ userId: z.string().uuid(), role: z.enum(["admin", "bar", "player"]) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    if (!actor.isAdmin) throw new Error("Só administrador pode remover acesso.");
    if (data.userId === context.userId && data.role === "admin")
      throw new Error("Você não pode remover o seu próprio acesso de administrador.");
    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", data.role);
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      action: "role_revoked",
      entity: "user_roles",
      entity_id: data.userId,
      payload: { role: data.role },
    });
    return { ok: true };
  });

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { resolveActor } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("display_name, phone")
      .eq("id", context.userId)
      .maybeSingle();
    return { ...actor, displayName: (profile as any)?.display_name ?? null };
  });

export const createRound = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        venueId: z.string().uuid(),
        minutesAhead: z.number().min(0).max(240),
        mode: z.enum(["venue", "online"]).default("venue"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, assertVenueAccess, getVenue, insertRound, audit } = await import(
      "./bingo.server"
    );
    const actor = await resolveActor(context.supabase as any, context.userId);
    assertVenueAccess(actor, data.venueId);
    const venue = await getVenue(supabaseAdmin as any, data.venueId);
    const round = await insertRound(
      supabaseAdmin as any,
      venue,
      context.userId,
      data.minutesAhead,
      data.mode,
    );
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: data.venueId,
      action: "round_created",
      entity: "rounds",
      entity_id: round.id,
      payload: {
        code: round.code,
        mode: data.mode,
        scheduled_at: round.scheduled_at,
        server_seed_hash: round.server_seed_hash,
      },
    });
    return round;
  });

export const setRoundStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        roundId: z.string().uuid(),
        status: z.enum(["scheduled", "selling", "running", "paused", "finished", "cancelled"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, assertVenueAccess, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    const { data: round } = await supabaseAdmin
      .from("rounds")
      .select("*")
      .eq("id", data.roundId)
      .maybeSingle();
    if (!round) throw new Error("Rodada não encontrada.");
    assertVenueAccess(actor, (round as any).venue_id);
    const patch: {
      status: typeof data.status;
      started_at?: string;
      finished_at?: string;
      seed_revealed_at?: string;
    } = { status: data.status };
    if (data.status === "running" && !(round as any).started_at)
      patch.started_at = new Date().toISOString();
    if (data.status === "finished" || data.status === "cancelled") {
      patch.finished_at = new Date().toISOString();
      // Revela a semente: a partir daqui qualquer um audita a ordem das bolas.
      if (!(round as any).seed_revealed_at) patch.seed_revealed_at = new Date().toISOString();
    }
    const { data: updated, error } = await supabaseAdmin
      .from("rounds")
      .update(patch)
      .eq("id", data.roundId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: (round as any).venue_id,
      action: `round_${data.status}`,
      entity: "rounds",
      entity_id: data.roundId,
    });
    return updated;
  });

export const sellCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        roundId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50),
        source: z.enum(["app", "printed"]),
        ownerLabel: z.string().trim().max(80).optional(),
        paid: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, assertVenueAccess, buildCards, serialFor, audit } = await import(
      "./bingo.server"
    );
    const actor = await resolveActor(context.supabase as any, context.userId);
    const { data: round } = await supabaseAdmin
      .from("rounds")
      .select("*")
      .eq("id", data.roundId)
      .maybeSingle();
    if (!round) throw new Error("Rodada não encontrada.");
    if (["finished", "cancelled"].includes((round as any).status))
      throw new Error("Rodada encerrada, não dá pra vender cartela.");
    assertVenueAccess(actor, (round as any).venue_id);

    const { count } = await supabaseAdmin
      .from("cards")
      .select("id", { count: "exact", head: true })
      .eq("round_id", data.roundId);
    const start = (count ?? 0) + 1;
    const price = Number((round as any).card_price);
    const rows = buildCards(data.quantity).map((numbers, i) => ({
      round_id: data.roundId,
      venue_id: (round as any).venue_id,
      serial: serialFor((round as any).code, start + i),
      numbers: numbers as any,
      source: data.source,
      owner_label: data.ownerLabel || null,
      price,
      paid: data.paid,
      sold_by: context.userId,
    }));
    const { data: cards, error } = await supabaseAdmin.from("cards").insert(rows).select("*");
    if (error) throw new Error(error.message);

    if (data.paid) {
      await supabaseAdmin.from("ledger").insert(
        (cards as any[]).map((c) => ({
          venue_id: (round as any).venue_id,
          round_id: data.roundId,
          card_id: c.id,
          type: "card_sale",
          amount: price,
          actor_id: context.userId,
          note: `Venda cartela ${c.serial} (${data.source === "app" ? "app" : "impressa"})`,
        })),
      );
      const newPot =
        Number((round as any).pot) +
        (price * data.quantity * Number((round as any).prize_percent)) / 100;
      await supabaseAdmin.from("rounds").update({ pot: newPot }).eq("id", data.roundId);
    }

    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: (round as any).venue_id,
      action: "cards_sold",
      entity: "cards",
      entity_id: data.roundId,
      payload: { quantity: data.quantity, source: data.source, paid: data.paid },
    });
    return cards;
  });

export const drawBall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ roundId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, assertVenueAccess, pickBall, getRoundSeed, audit } = await import(
      "./bingo.server"
    );
    const actor = await resolveActor(context.supabase as any, context.userId);
    const { data: round } = await supabaseAdmin
      .from("rounds")
      .select("*")
      .eq("id", data.roundId)
      .maybeSingle();
    if (!round) throw new Error("Rodada não encontrada.");
    assertVenueAccess(actor, (round as any).venue_id);
    if ((round as any).status !== "running") throw new Error("A rodada não está rodando.");

    const drawn: number[] = (round as any).drawn_numbers ?? [];
    const seed = await getRoundSeed(supabaseAdmin as any, data.roundId);
    const ball = await pickBall(round as any, seed);
    const position = drawn.length + 1;
    const { error: drawError } = await supabaseAdmin
      .from("draws")
      .insert({ round_id: data.roundId, ball, position, drawn_by: context.userId });
    if (drawError) throw new Error(drawError.message);
    const { data: updated, error } = await supabaseAdmin
      .from("rounds")
      .update({ drawn_numbers: [...drawn, ball] })
      .eq("id", data.roundId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: (round as any).venue_id,
      action: "ball_drawn",
      entity: "draws",
      entity_id: data.roundId,
      payload: { ball, position },
    });
    return { ball, position, round: updated };
  });

export const confirmWinner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        roundId: z.string().uuid(),
        cardId: z.string().uuid(),
        pattern: z.enum(["line", "double_line", "full_house"]),
        prize: z.number().min(0),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, assertVenueAccess, audit } = await import("./bingo.server");
    const { evaluateCard } = await import("./bingo");
    const actor = await resolveActor(context.supabase as any, context.userId);
    const { data: round } = await supabaseAdmin
      .from("rounds")
      .select("*")
      .eq("id", data.roundId)
      .maybeSingle();
    if (!round) throw new Error("Rodada não encontrada.");
    assertVenueAccess(actor, (round as any).venue_id);
    const { data: card } = await supabaseAdmin
      .from("cards")
      .select("*")
      .eq("id", data.cardId)
      .maybeSingle();
    if (!card) throw new Error("Cartela não encontrada.");

    const result = evaluateCard((card as any).numbers, (round as any).drawn_numbers ?? []);
    if (!result[data.pattern]) throw new Error("Essa cartela ainda não bateu esse prêmio.");

    const { error } = await supabaseAdmin.from("winners").insert({
      round_id: data.roundId,
      card_id: data.cardId,
      pattern: data.pattern,
      ball_count: ((round as any).drawn_numbers ?? []).length,
      prize: data.prize,
      confirmed_by: context.userId,
    });
    if (error) throw new Error(error.message);
    if (data.prize > 0) {
      await supabaseAdmin.from("ledger").insert({
        venue_id: (round as any).venue_id,
        round_id: data.roundId,
        card_id: data.cardId,
        type: "prize_payout",
        amount: -Math.abs(data.prize),
        actor_id: context.userId,
        note: `Prêmio ${data.pattern} cartela ${(card as any).serial}`,
      });
      // Cartela de jogador online/app: prêmio cai direto na carteira, rastreado.
      if ((card as any).owner_id) {
        await supabaseAdmin.rpc("wallet_move", {
          _user_id: (card as any).owner_id,
          _type: "prize",
          _amount: Math.abs(data.prize),
          _reference: `prize:${data.cardId}:${data.pattern}`,
          _round_id: data.roundId,
          _card_id: data.cardId,
          _note: `Prêmio ${data.pattern} · cartela ${(card as any).serial}`,
          _actor_id: context.userId,
        } as any);
      }
    }
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: (round as any).venue_id,
      action: "winner_confirmed",
      entity: "winners",
      entity_id: data.cardId,
      payload: { pattern: data.pattern, prize: data.prize },
    });
    return { ok: true };
  });

export const claimCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ token: z.string().trim().min(6).max(64) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { audit } = await import("./bingo.server");
    const { data: card } = await supabaseAdmin
      .from("cards")
      .select("*")
      .eq("claim_token", data.token)
      .maybeSingle();
    if (!card) throw new Error("Cartela inválida.");
    if ((card as any).owner_id && (card as any).owner_id !== context.userId)
      throw new Error("Essa cartela já pertence a outro jogador.");
    if (!(card as any).owner_id) {
      await supabaseAdmin
        .from("cards")
        .update({ owner_id: context.userId })
        .eq("id", (card as any).id);
      await audit(supabaseAdmin as any, {
        actor_id: context.userId,
        venue_id: (card as any).venue_id,
        action: "card_claimed",
        entity: "cards",
        entity_id: (card as any).id,
      });
    }
    return { cardId: (card as any).id, roundId: (card as any).round_id };
  });

export const getMyCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ cardId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: card, error } = await context.supabase
      .from("cards")
      .select("id, serial, numbers, round_id, source, paid, owner_label")
      .eq("id", data.cardId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!card) throw new Error("Cartela não encontrada.");
    return card;
  });

export const listMyCards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("cards")
      .select("id, serial, numbers, round_id, paid, created_at, rounds(code, status, drawn_numbers)")
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listRoundCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ roundId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: cards, error } = await context.supabase
      .from("cards")
      .select("*")
      .eq("round_id", data.roundId)
      .order("serial");
    if (error) throw new Error(error.message);
    return cards ?? [];
  });

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { resolveActor } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    const [venues, rounds, ledger, audit] = await Promise.all([
      context.supabase.from("venues").select("*").order("name"),
      context.supabase
        .from("rounds")
        .select("*, venues(name)")
        .order("scheduled_at", { ascending: false })
        .limit(30),
      context.supabase.from("ledger").select("*").order("created_at", { ascending: false }).limit(60),
      context.supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(60),
    ]);
    return {
      actor,
      venues: venues.data ?? [],
      rounds: rounds.data ?? [],
      ledger: ledger.data ?? [],
      audit: audit.data ?? [],
    };
  });

export const updateVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        venueId: z.string().uuid(),
        round_interval_minutes: z.number().int().min(1).max(180).optional(),
        card_price: z.number().min(0).max(1000).optional(),
        prize_percent: z.number().int().min(0).max(100).optional(),
        auto_draw_seconds: z.number().int().min(2).max(60).optional(),
        prize_line_percent: z.number().int().min(0).max(100).optional(),
        prize_double_percent: z.number().int().min(0).max(100).optional(),
        prize_full_percent: z.number().int().min(0).max(100).optional(),
        min_guaranteed_pot: z.number().min(0).max(1_000_000).optional(),
        reserve_percent: z.number().int().min(0).max(100).optional(),
      })
      .refine(
        (v) =>
          v.prize_line_percent === undefined ||
          (v.prize_line_percent ?? 0) +
            (v.prize_double_percent ?? 0) +
            (v.prize_full_percent ?? 0) ===
            100,
        { message: "A divisão dos prêmios (linha + dupla + cheia) precisa somar 100%." },
      )
      .refine(
        (v) =>
          v.prize_percent === undefined ||
          (v.reserve_percent ?? 0) <= 100 - v.prize_percent,
        { message: "A reserva não pode ser maior que a margem da plataforma." },
      )
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, assertVenueAccess, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    assertVenueAccess(actor, data.venueId);
    const { venueId, ...patch } = data;
    const clean = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined),
    ) as Record<string, never>;
    if (Object.keys(clean).length === 0) throw new Error("Nada para atualizar.");
    const { error } = await supabaseAdmin.from("venues").update(clean).eq("id", venueId);
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: venueId,
      action: "venue_updated",
      entity: "venues",
      entity_id: venueId,
      payload: clean,
    });
    return { ok: true };
  });

export const grantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        email: z.string().email(),
        role: z.enum(["admin", "bar", "player"]),
        venueId: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    if (!actor.isAdmin) throw new Error("Só administrador pode dar papel.");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const target = list?.users.find(
      (u) => (u.email ?? "").toLowerCase() === data.email.toLowerCase(),
    );
    if (!target) throw new Error("Usuário não encontrado. Peça pra ele criar a conta primeiro.");
    const { error } = await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: target.id, role: data.role, venue_id: data.venueId ?? null },
        { onConflict: "user_id,role" },
      );
    if (error) throw new Error(error.message);
    if (data.venueId) {
      await supabaseAdmin.from("profiles").update({ venue_id: data.venueId }).eq("id", target.id);
    }
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: data.venueId ?? null,
      action: "role_granted",
      entity: "user_roles",
      entity_id: target.id,
      payload: { email: data.email, role: data.role },
    });
    return { ok: true };
  });

export const createVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        name: z.string().trim().min(2).max(80),
        slug: z
          .string()
          .trim()
          .min(2)
          .max(40)
          .regex(/^[a-z0-9-]+$/, "Use apenas letras minúsculas, números e hífen"),
        address: z.string().trim().max(160).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    if (!actor.isAdmin) throw new Error("Só administrador pode criar bar.");
    const { data: venue, error } = await supabaseAdmin
      .from("venues")
      .insert({ name: data.name, slug: data.slug, address: data.address ?? null })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: (venue as any).id,
      action: "venue_created",
      entity: "venues",
      entity_id: (venue as any).id,
      payload: { name: data.name },
    });
    return venue;
  });

/* ==========================================================================
 * Plataforma online: carteira do jogador, lobby público, compra e auditoria
 * ========================================================================== */

/** Lobby público: rodadas online abertas (sem expor a semente secreta). */
export const listOnlineRounds = createServerFn({ method: "GET" }).handler(async () => {
  const { createPublicClient } = await import("./public-client.server");
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("rounds_public")
    .select("*, venues(name, slug, card_price)")
    .eq("mode", "online")
    .in("status", ["scheduled", "selling", "running", "paused"])
    .order("scheduled_at", { ascending: true })
    .limit(20);
  if (error) throw new Error(error.message);
  return data ?? [];
});

/** Saldo + extrato completo do jogador (100% rastreável). */
export const getWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("wallets").upsert(
      { user_id: context.userId },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
    const [wallet, tx] = await Promise.all([
      context.supabase.from("wallets").select("*").eq("user_id", context.userId).maybeSingle(),
      context.supabase
        .from("wallet_transactions")
        .select("*")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    return { wallet: wallet.data, transactions: tx.data ?? [] };
  });

/** Compra de cartelas online, debitada da carteira de forma atômica. */
export const buyCardsOnline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ roundId: z.string().uuid(), quantity: z.number().int().min(1).max(20) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildCards, serialFor, audit, getVenue } = await import("./bingo.server");

    const { data: round } = await supabaseAdmin
      .from("rounds")
      .select("*")
      .eq("id", data.roundId)
      .maybeSingle();
    if (!round) throw new Error("Rodada não encontrada.");
    if ((round as any).mode !== "online") throw new Error("Essa rodada é presencial, compre no bar.");
    if (!["scheduled", "selling"].includes((round as any).status))
      throw new Error("As vendas dessa rodada já fecharam.");

    const venue = await getVenue(supabaseAdmin as any, (round as any).venue_id);
    const { count: mine } = await supabaseAdmin
      .from("cards")
      .select("id", { count: "exact", head: true })
      .eq("round_id", data.roundId)
      .eq("owner_id", context.userId);
    const limit = Number((venue as any).max_cards_per_player ?? 6);
    if ((mine ?? 0) + data.quantity > limit)
      throw new Error(`Limite de ${limit} cartelas por jogador nesta rodada.`);

    const price = Number((round as any).card_price);
    const total = Math.round(price * data.quantity * 100) / 100;
    const reference = `buy:${data.roundId}:${context.userId}:${Date.now()}`;

    const { error: payError } = await supabaseAdmin.rpc("wallet_move", {
      _user_id: context.userId,
      _type: "card_purchase",
      _amount: -total,
      _reference: reference,
      _round_id: data.roundId,
      _note: `${data.quantity} cartela(s) · rodada ${(round as any).code}`,
      _actor_id: context.userId,
    } as any);
    if (payError) throw new Error(payError.message);

    const { count } = await supabaseAdmin
      .from("cards")
      .select("id", { count: "exact", head: true })
      .eq("round_id", data.roundId);
    const start = (count ?? 0) + 1;
    const rows = buildCards(data.quantity).map((numbers, i) => ({
      round_id: data.roundId,
      venue_id: (round as any).venue_id,
      serial: serialFor((round as any).code, start + i),
      numbers: numbers as any,
      source: "app" as const,
      owner_id: context.userId,
      price,
      paid: true,
    }));
    const { data: cards, error } = await supabaseAdmin.from("cards").insert(rows).select("*");
    if (error) {
      // devolve o dinheiro se a emissão falhar
      await supabaseAdmin.rpc("wallet_move", {
        _user_id: context.userId,
        _type: "refund",
        _amount: total,
        _reference: `${reference}:refund`,
        _round_id: data.roundId,
        _note: "Estorno: falha ao emitir cartelas",
      } as any);
      throw new Error(error.message);
    }

    await supabaseAdmin.from("ledger").insert(
      (cards as any[]).map((c) => ({
        venue_id: (round as any).venue_id,
        round_id: data.roundId,
        card_id: c.id,
        type: "card_sale",
        amount: price,
        actor_id: context.userId,
        note: `Venda online cartela ${c.serial}`,
      })),
    );
    const newPot =
      Number((round as any).pot) + (total * Number((round as any).prize_percent)) / 100;
    await supabaseAdmin.from("rounds").update({ pot: newPot }).eq("id", data.roundId);

    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: (round as any).venue_id,
      action: "cards_bought_online",
      entity: "cards",
      entity_id: data.roundId,
      payload: { quantity: data.quantity, total, reference },
    });
    return cards;
  });

/** Caixa/admin credita ou debita a carteira de um jogador (PIX, dinheiro, ajuste). */
export const adjustWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        email: z.string().email(),
        amount: z.number().refine((v) => v !== 0, "Informe um valor diferente de zero"),
        type: z.enum(["deposit", "withdrawal", "adjustment"]),
        note: z.string().trim().max(160).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveActor, audit } = await import("./bingo.server");
    const actor = await resolveActor(context.supabase as any, context.userId);
    if (!actor.isAdmin && !actor.venueId) throw new Error("Sem permissão.");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const target = list?.users.find(
      (u) => (u.email ?? "").toLowerCase() === data.email.toLowerCase(),
    );
    if (!target) throw new Error("Jogador não encontrado.");
    const amount = data.type === "withdrawal" ? -Math.abs(data.amount) : data.amount;
    const { error } = await supabaseAdmin.rpc("wallet_move", {
      _user_id: target.id,
      _type: data.type,
      _amount: amount,
      _reference: `manual:${target.id}:${Date.now()}`,
      _note: data.note ?? `${data.type} operado pelo caixa`,
      _actor_id: context.userId,
    } as any);
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin as any, {
      actor_id: context.userId,
      venue_id: actor.venueId,
      action: `wallet_${data.type}`,
      entity: "wallet_transactions",
      entity_id: target.id,
      payload: { email: data.email, amount },
    });
    return { ok: true };
  });

/** Auditoria pública da rodada: hash, semente revelada e conferência das bolas. */
export const verifyRound = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ roundId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { createPublicClient } = await import("./public-client.server");
    const { verifySequence, drawSequence } = await import("./fair");
    const supabase = createPublicClient();
    const { data: round, error } = await supabase
      .from("rounds_public")
      .select("code, status, drawn_numbers, server_seed, server_seed_hash, seed_revealed_at")
      .eq("id", data.roundId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!round) throw new Error("Rodada não encontrada.");
    const r = round as any;
    if (!r.server_seed) {
      return {
        code: r.code,
        hash: r.server_seed_hash,
        revealed: false,
        valid: null as boolean | null,
        sequence: [] as number[],
        drawn: r.drawn_numbers ?? [],
      };
    }
    const sequence = await drawSequence(r.server_seed, r.code);
    const valid = await verifySequence(r.server_seed, r.code, r.drawn_numbers ?? []);
    return {
      code: r.code,
      hash: r.server_seed_hash,
      seed: r.server_seed,
      revealed: true,
      valid,
      sequence,
      drawn: r.drawn_numbers ?? [],
    };
  });