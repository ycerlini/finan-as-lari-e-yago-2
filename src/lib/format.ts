export const TZ = 'America/Sao_Paulo';

export const brl = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

/** Aceita 45.9, "45,90", "R$ 1.234,56", "1,234.56". Devolve centavos ou null. */
export function parseAmountCents(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 && v < 1e7 ? Math.round(v * 100) : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[^\d.,]/g, '');
  if (!s) return null;
  const last = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  // É decimal se sobrarem 1 ou 2 dígitos depois do último separador.
  if (last >= 0 && s.length - last - 1 <= 2) {
    s = s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
  } else s = s.replace(/[.,]/g, '');
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 1e7 ? Math.round(n * 100) : null;
}

/** null = não informado; undefined = inválido. */
export function parseMethod(v: string | null) {
  if (!v) return null;
  const s = v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s-]+/g, '_');
  const map: Record<string, string> = {
    credito: 'credito', debito: 'debito', pix: 'pix', dinheiro: 'dinheiro',
    voucher_va: 'voucher_va', va: 'voucher_va', voucher_vr: 'voucher_vr', vr: 'voucher_vr',
  };
  return map[s];
}

/** Só confia em ISO 8601; qualquer outro formato vira "agora". */
export function parseDate(v: string | null) {
  const d = v && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : new Date();
  return Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 86_400_000 ? new Date() : d;
}

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());

/** Soma meses a "AAAA-MM-DD", respeitando o fim do mês (31/01 + 1 = 28/02). */
export function addMonths(date: string, n: number, day = Number(date.slice(8, 10))) {
  const [y, m] = date.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.toISOString().slice(0, 8)}${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

export const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-01T12:00Z`));

export const shortDate = (d: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${d}T12:00Z`)).replace('.', '');
