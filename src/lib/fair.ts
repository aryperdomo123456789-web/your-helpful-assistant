/**
 * Sorteio verificável (provably fair) — padrão usado por operadores online.
 *
 * Antes da rodada começar publicamos o HASH de uma semente secreta.
 * Ao encerrar, a semente é revelada e qualquer pessoa pode recalcular
 * exatamente a mesma ordem das 90 bolas. Nada pode ser alterado no meio.
 */

const enc = new TextEncoder();

function toHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function randomSeed(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return toHex(new Uint8Array(digest));
}

async function hmacBytes(key: string, message: string): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return new Uint8Array(sig);
}

/**
 * Ordem completa das 90 bolas derivada da semente (Fisher-Yates determinístico).
 * Mesma semente + mesmo client seed = sempre a mesma sequência.
 */
export async function drawSequence(serverSeed: string, clientSeed: string): Promise<number[]> {
  const balls = Array.from({ length: 90 }, (_, i) => i + 1);
  let cursor = 0;
  let pool: number[] = [];
  let poolIndex = 0;

  const nextUint32 = async () => {
    if (poolIndex >= pool.length) {
      const bytes = await hmacBytes(serverSeed, `${clientSeed}:${cursor++}`);
      pool = [];
      for (let i = 0; i + 4 <= bytes.length; i += 4) {
        pool.push(((bytes[i] << 24) >>> 0) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3]);
      }
      poolIndex = 0;
    }
    return pool[poolIndex++] >>> 0;
  };

  for (let i = balls.length - 1; i > 0; i--) {
    const r = await nextUint32();
    const j = r % (i + 1);
    [balls[i], balls[j]] = [balls[j], balls[i]];
  }
  return balls;
}

/** Confere se a sequência sorteada bate com a semente revelada. */
export async function verifySequence(
  serverSeed: string,
  clientSeed: string,
  drawn: number[],
): Promise<boolean> {
  const seq = await drawSequence(serverSeed, clientSeed);
  return drawn.every((ball, i) => seq[i] === ball);
}