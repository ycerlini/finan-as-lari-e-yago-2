const AISLES: [string, string][] = [
  ['Limpeza', 'detergente|sabao|amaciante|agua sanitaria|desinfetante|esponja|saco de lixo|multiuso|alvejante'],
  ['Higiene', 'papel higienico|shampoo|condicionador|sabonete|pasta de dente|creme dental|desodorante|absorvente|escova'],
  ['Bebidas', 'agua|suco|refrigerante|refri|cerveja|vinho|cha'],
  ['Frios e laticínios', 'leite|queijo|iogurte|manteiga|margarina|presunto|requeijao|creme de leite|ovo|ovos'],
  ['Carnes', 'carne|frango|peixe|linguica|salsicha|bacon|file|patinho|alcatra'],
  ['Hortifrúti', 'banana|maca|tomate|cebola|alho|batata|alface|cenoura|limao|laranja|mamao|fruta|verdura|couve|pimentao|abobrinha'],
  ['Padaria', 'pao|bolo|torrada|biscoito|bolacha'],
  ['Mercearia', 'arroz|feijao|macarrao|oleo|azeite|sal|acucar|cafe|farinha|molho|milho|ervilha|atum|aveia|achocolatado|tempero'],
];

export const AISLE_NAMES = [...AISLES.map(([n]) => n), 'Outros'];

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function guessAisle(name: string) {
  const n = ` ${plain(name)} `;
  // a ordem importa: "papel higiênico" e "água sanitária" antes de "água"
  return AISLES.find(([, words]) => new RegExp(`\\s(${words})s?\\s`).test(n))?.[0] ?? 'Outros';
}

/** Transforma um texto colado (WhatsApp, Notas) em itens. */
export function parseList(text: string) {
  return text.split(/[\n;]+|,(?!\d)/).flatMap((line) => {
    let s = line.replace(/^\s*(\[[ xX]?\]|[-*•·▪◦☐✅✔]|\d+[.)](?=\s))\s*/u, '').trim();
    const m = s.match(/^(\d+(?:[.,]\d+)?\s*(?:x|kg|g|l|ml|un|pct|cx|dz)?)\s+(?:de\s+)?(.+)$/i);
    const qty = m ? m[1].trim() : null;
    if (m) s = m[2];
    s = s.slice(0, 80).trim();
    return s ? [{ name: s[0].toUpperCase() + s.slice(1), qty, aisle: guessAisle(s) }] : [];
  });
}
