/**
 * Apelidos de chamada estilo casa de bingo (tradição britânica de 90 bolas,
 * adaptada para o público brasileiro). Usados pelo locutor do telão.
 */
export const BALL_NICKNAMES: Record<number, string> = {
  1: "Sozinho na noite", 2: "Um par de patinhos", 3: "Xícara de chá",
  4: "Bata na porta", 5: "Homem vivo", 6: "Meia dúzia",
  7: "Sete da sorte", 8: "Um por baixo do outro", 9: "Passo do doutor",
  10: "Dez do balcão", 11: "Pernas de palito", 12: "Dúzia do padeiro",
  13: "Azar de ninguém", 14: "Valentim", 15: "Jovem e livre",
  16: "Doce dezesseis", 17: "Rainha de copas", 18: "Maior de idade",
  19: "Toque a campainha", 20: "Uma dezena redonda", 21: "Chave da casa",
  22: "Dois patinhos", 23: "Debandada", 24: "Bata à porta de novo",
  25: "Quarto de século", 26: "Pega o feijão", 27: "Portão do jardim",
  28: "Ao meu lado", 29: "Bate na colmeia", 30: "Sonho de menina",
  31: "Sorte da casa", 32: "Fivela do sapato", 33: "Todos os três",
  34: "Pergunte mais", 35: "Pule a cerca", 36: "Três dúzias",
  37: "Mais um pouco", 38: "Placa do Rolls", 39: "Degraus da fama",
  40: "Duas dezenas", 41: "Hora do almoço", 42: "Resposta de tudo",
  43: "Pé na estrada", 44: "Todas as quatro", 45: "Meio caminho",
  46: "Pega os truques", 47: "Quatro e sete", 48: "Quatro dúzias",
  49: "Chegando lá", 50: "Metade da casa", 51: "Trave forte",
  52: "Baralho completo", 53: "Aqui vem o bicho", 54: "Limpa o chão",
  55: "Todas as cinco", 56: "Sino do gol", 57: "Molho Heinz",
  58: "Faz um trato", 59: "Brigada do bar", 60: "Cinco dúzias",
  61: "Beleza pura", 62: "Salva-vidas", 63: "Cai na farra",
  64: "Quase lá", 65: "Hora da aposentadoria", 66: "Rodovia clássica",
  67: "Feito à mão", 68: "Salve o país", 69: "Vira e mexe",
  70: "Sete dezenas", 71: "Rima com diversão", 72: "Seis dúzias",
  73: "Rainha da noite", 74: "Bata no tambor", 75: "Setenta e cinco",
  76: "Trombones marchando", 77: "Duas bengalas", 78: "Céu do bar",
  79: "Um a mais", 80: "Oitenta redondo", 81: "Ficando esperto",
  82: "Um e outro", 83: "É hora do prêmio", 84: "Sete dúzias",
  85: "Portão do céu", 86: "Bota fé", 87: "Torneira aberta",
  88: "Duas gordinhas", 89: "Quase no fim", 90: "Top da casa",
};

export function ballNickname(n: number | null | undefined) {
  if (!n) return "";
  return BALL_NICKNAMES[n] ?? "";
}

/** Fala do locutor: "Setenta e dois — seis dúzias". */
export function callerPhrase(n: number) {
  const nick = ballNickname(n);
  const digits = n >= 10 ? `${Math.floor(n / 10)}, ${n % 10}. ` : "";
  return `${digits}${n}. ${nick}`;
}
