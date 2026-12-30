export type Kind = 'conta' | 'credito' | 'va' | 'vr' | 'dinheiro';
export type Household = { id: string; name: string; monthly_budget_cents: number };
export type Profile = { user_id: string; household_id: string; display_name: string };
export type Account = {
  id: string; name: string; kind: Kind; owner_id: string | null; opening_balance_cents: number;
  closing_day: number | null; due_day: number | null; limit_cents: number | null;
  low_balance_cents: number | null; wallet_name: string | null; archived: boolean;
};
export type Category = { id: string; name: string; icon: string; kind: 'income' | 'expense' };
export type Tx = {
  id: string; account_id: string; to_account_id: string | null; category_id: string | null;
  kind: 'income' | 'expense' | 'transfer'; amount_cents: number; description: string; occurred_on: string;
  owner_id: string | null; method: string | null; source: string; expense_type: string; tags: string[];
  installment_group: string | null; installment_no: number | null; installment_total: number | null;
  recurrence_id: string | null; needs_review: boolean; created_at: string;
};
export type Item = { id: string; name: string; qty: string | null; aisle: string; status: 'temos' | 'falta' | 'comprar'; in_cart: boolean };

export const KIND_LABEL: Record<Kind, string> = {
  conta: 'Conta corrente', credito: 'Cartão de crédito', va: 'Vale alimentação', vr: 'Vale refeição', dinheiro: 'Dinheiro',
};
export const methodFor = (k: Kind) =>
  ({ conta: 'debito', credito: 'credito', va: 'voucher_va', vr: 'voucher_vr', dinheiro: 'dinheiro' })[k];
