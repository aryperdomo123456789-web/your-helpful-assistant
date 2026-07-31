// Motor de cartela de bingo 90 bolas (padrão 3x9, 15 números, 5 por linha).
export type BingoCard = (number | null)[][]; // 3 linhas x 9 colunas

export const PATTERN_LABEL: Record<string, string> = {
  line: "Linha",
  double_line: "Dupla Linha",
  full_house: "Cartela Cheia",
};

export const ROUND_STATUS_LABEL: Record<string, string> = {
  scheduled: "Programada",
  selling: "Vendendo",
  running: "Rodando",
  paused: "Pausada",
  finished: "Encerrada",
  cancelled: "Cancelada",
};

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function columnRange(col: number): number[] {
  if (col === 0) return Array.from({ length: 9 }, (_, i) => i + 1); // 1-9
  if (col === 8) return Array.from({ length: 11 }, (_, i) => i + 80); // 80-90
  return Array.from({ length: 10 }, (_, i) => i + col * 10);
}

/** Gera uma cartela válida 3x9 com 15 números. */
export function generateCard(): BingoCard {
  for (let attempt = 0; attempt < 200; attempt++) {
    const counts = distributeColumns();
    if (!counts) continue;
    const columns = counts.map((count, col) =>
      shuffle(columnRange(col))
        .slice(0, count)
        .sort((a, b) => a - b),
    );
    const layout = buildLayout(counts);
    if (!layout) continue;
    const grid: BingoCard = [
      Array(9).fill(null),
      Array(9).fill(null),
      Array(9).fill(null),
    ];
    for (let col = 0; col < 9; col++) {
      let idx = 0;
      for (let row = 0; row < 3; row++) {
        if (layout[row][col]) grid[row][col] = columns[col][idx++];
      }
    }
    return grid;
  }
  throw new Error("Não foi possível gerar a cartela");
}

function distributeColumns(): number[] | null {
  const counts = Array(9).fill(1);
  let remaining = 6;
  const order = shuffle(Array.from({ length: 9 }, (_, i) => i));
  for (const col of order) {
    if (remaining === 0) break;
    const add = Math.min(remaining, Math.floor(Math.random() * 3));
    counts[col] += add;
    remaining -= add;
  }
  if (remaining > 0) {
    for (const col of order) {
      while (remaining > 0 && counts[col] < 3) {
        counts[col]++;
        remaining--;
      }
    }
  }
  return counts.reduce((a, b) => a + b, 0) === 15 ? counts : null;
}

function buildLayout(counts: number[]): boolean[][] | null {
  for (let attempt = 0; attempt < 300; attempt++) {
    const layout = [
      Array(9).fill(false),
      Array(9).fill(false),
      Array(9).fill(false),
    ] as boolean[][];
    const rowCount = [0, 0, 0];
    let ok = true;
    const cols = shuffle(Array.from({ length: 9 }, (_, i) => i));
    for (const col of cols) {
      const need = counts[col];
      const rows = shuffle([0, 1, 2])
        .sort((a, b) => rowCount[a] - rowCount[b])
        .slice(0, need);
      if (rows.some((r) => rowCount[r] >= 5)) {
        ok = false;
        break;
      }
      for (const r of rows) {
        layout[r][col] = true;
        rowCount[r]++;
      }
    }
    if (ok && rowCount.every((c) => c === 5)) return layout;
  }
  return null;
}

export function cardNumbers(card: BingoCard): number[] {
  return card.flat().filter((n): n is number => n !== null);
}

/** Quantos padrões a cartela já completou com as bolas sorteadas. */
export function evaluateCard(card: BingoCard, drawn: number[]) {
  const set = new Set(drawn);
  const rowsComplete = card.map((row) =>
    row.filter((n): n is number => n !== null).every((n) => set.has(n)),
  );
  const completedRows = rowsComplete.filter(Boolean).length;
  const marked = cardNumbers(card).filter((n) => set.has(n)).length;
  return {
    marked,
    total: 15,
    line: completedRows >= 1,
    double_line: completedRows >= 2,
    full_house: completedRows === 3,
    missingForFull: 15 - marked,
  };
}

export function formatMoney(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function roundCode() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `R${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(
    Math.floor(Math.random() * 100),
  )}`;
}