import type { SupabaseClient } from "@supabase/supabase-js";
import { generateCard, roundCode } from "./bingo";
import { drawSequence, randomSeed, sha256Hex } from "./fair";

type Client = SupabaseClient<any, any, any>;

export type Actor = {
  userId: string;
  isAdmin: boolean;
  venueId: string | null;
};

export async function resolveActor(supabase: Client, userId: string): Promise<Actor> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role, venue_id")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  const isAdmin = (data ?? []).some((r: any) => r.role === "admin");
  const staff = (data ?? []).find((r: any) => r.role === "bar");
  return { userId, isAdmin, venueId: staff?.venue_id ?? null };
}

export function assertVenueAccess(actor: Actor, venueId: string) {
  if (actor.isAdmin) return;
  if (actor.venueId && actor.venueId === venueId) return;
  throw new Error("Sem permissão para operar este bar.");
}

export async function audit(
  admin: Client,
  entry: {
    actor_id: string | null;
    venue_id?: string | null;
    action: string;
    entity?: string;
    entity_id?: string | null;
    payload?: unknown;
  },
) {
  await admin.from("audit_log").insert({
    actor_id: entry.actor_id,
    venue_id: entry.venue_id ?? null,
    action: entry.action,
    entity: entry.entity ?? null,
    entity_id: entry.entity_id ?? null,
    payload: (entry.payload ?? null) as any,
  });
}

export async function getVenue(admin: Client, venueId: string) {
  const { data, error } = await admin.from("venues").select("*").eq("id", venueId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Bar não encontrado.");
  return data as any;
}

export async function insertRound(
  admin: Client,
  venue: any,
  actorId: string,
  minutesAhead: number,
  mode: "venue" | "online" = "venue",
) {
  const scheduledAt = new Date(Date.now() + minutesAhead * 60_000).toISOString();
  const serverSeed = randomSeed();
  const serverSeedHash = await sha256Hex(serverSeed);
  const { data, error } = await admin
    .from("rounds")
    .insert({
      venue_id: venue.id,
      code: roundCode(),
      status: "selling",
      mode,
      scheduled_at: scheduledAt,
      sales_close_at: scheduledAt,
      card_price: venue.card_price,
      prize_percent: venue.prize_percent,
      prize_line_percent: venue.prize_line_percent ?? 20,
      prize_double_percent: venue.prize_double_percent ?? 30,
      prize_full_percent: venue.prize_full_percent ?? 50,
      pot: Number(venue.min_guaranteed_pot ?? 0),
      server_seed_hash: serverSeedHash,
      created_by: actorId,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  // A semente fica numa tabela server-only: ninguém consegue prever as bolas.
  const { error: seedError } = await admin
    .from("round_seeds")
    .insert({ round_id: (data as any).id, server_seed: serverSeed });
  if (seedError) throw new Error(seedError.message);
  return data as any;
}

/** Lê a semente secreta da rodada. Só o cliente admin (server-only) consegue. */
export async function getRoundSeed(admin: Client, roundId: string): Promise<string | null> {
  const { data } = await admin
    .from("round_seeds")
    .select("server_seed")
    .eq("round_id", roundId)
    .maybeSingle();
  return (data as any)?.server_seed ?? null;
}

export function buildCards(count: number) {
  return Array.from({ length: count }, () => generateCard());
}

export function serialFor(roundCodeValue: string, index: number) {
  return `${roundCodeValue}-${String(index).padStart(4, "0")}`;
}

/**
 * Próxima bola da rodada: vem da sequência determinística da semente comprometida
 * antes do início (auditável). Rodadas antigas sem semente caem no modo aleatório.
 */
export async function pickBall(round: any, serverSeed: string | null): Promise<number> {
  const drawn: number[] = round.drawn_numbers ?? [];
  if (drawn.length >= 90) throw new Error("Todas as 90 bolas já foram sorteadas.");
  if (serverSeed) {
    const seq = await drawSequence(serverSeed, round.code);
    return seq[drawn.length];
  }
  const remaining: number[] = [];
  for (let n = 1; n <= 90; n++) if (!drawn.includes(n)) remaining.push(n);
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return remaining[bytes[0] % remaining.length];
}

export function prizeShare(round: any, pattern: "line" | "double_line" | "full_house") {
  const pct =
    pattern === "line"
      ? Number(round.prize_line_percent ?? 20)
      : pattern === "double_line"
        ? Number(round.prize_double_percent ?? 30)
        : Number(round.prize_full_percent ?? 50);
  return Math.round(Number(round.pot ?? 0) * (pct / 100) * 100) / 100;
}