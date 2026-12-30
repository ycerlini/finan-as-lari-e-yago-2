import { addMonths, today } from './format';
import type { Account, Tx } from './types';

/** Mês (AAAA-MM) da fatura em que a compra fecha. Compra no dia do fechamento vai para a próxima. */
export function invoiceMonth(date: string, closingDay: number) {
  const close = addMonths(date, 0, closingDay);
  return (date < close ? date : addMonths(date, 1, 1)).slice(0, 7);
}

export function dueDate(invoice: string, card: Account) {
  const next = card.due_day! > card.closing_day! ? 0 : 1;
  return addMonths(`${invoice}-01`, next, card.due_day!);
}

/** Fatura atual (aberta), a anterior (fechada) e quanto do limite está comprometido. */
export function cardSummary(card: Account, txs: Tx[], balance: number) {
  const open = invoiceMonth(today(), card.closing_day!);
  const previous = addMonths(`${open}-01`, -1).slice(0, 7);
  const total = (m: string) =>
    txs.filter((t) => t.account_id === card.id && t.kind !== 'transfer' && invoiceMonth(t.occurred_on, card.closing_day!) === m)
      .reduce((s, t) => s + (t.kind === 'expense' ? t.amount_cents : -t.amount_cents), 0);
  // parcelas futuras também consomem limite
  const future = txs.filter((t) => t.account_id === card.id && t.kind === 'expense' && t.occurred_on > today())
    .reduce((s, t) => s + t.amount_cents, 0);
  return { open, openTotal: total(open), previous, previousTotal: total(previous), used: Math.max(0, future - balance) };
}
