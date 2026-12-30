'use client';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { brl, parseAmountCents } from '@/lib/format';
import { Sheet } from '@/components/Sheet';
import type { Account } from '@/lib/types';

type Kind = Account['kind'];

const KINDS: [Kind, string][] = [
  ['credit', 'Cartão de crédito'],
  ['benefit', 'VR / VA (à vista)'],
  ['checking', 'Conta corrente'],
  ['cash', 'Dinheiro'],
];

export default function CartoesPage() {
  const { accounts, household, me, run, refresh } = useStore();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>('credit');
  const [limit, setLimit] = useState('');
  const [closingDay, setClosingDay] = useState('1');
  const [dueDay, setDueDay] = useState('10');
  const [balance, setBalance] = useState('');
  const [ownerId, setOwnerId] = useState('');

  const isCredit = kind === 'credit';

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setKind(editing.kind);
      setLimit(editing.credit_limit_cents ? (editing.credit_limit_cents / 100).toFixed(2).replace('.', ',') : '');
      setClosingDay(String(editing.closing_day ?? 1));
      setDueDay(String(editing.due_day ?? 10));
      setBalance(editing.balance_cents ? (editing.balance_cents / 100).toFixed(2).replace('.', ',') : '');
      setOwnerId(editing.owner_id ?? me?.id ?? '');
    } else {
      setName('');
      setKind('credit');
      setLimit('');
      setClosingDay('1');
      setDueDay('10');
      setBalance('');
      setOwnerId(me?.id ?? '');
    }
  }, [open, editing, me?.id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const payload: Record<string, unknown> = {
      name: name.trim(),
      kind,
      owner_id: ownerId || null,
      credit_limit_cents: isCredit && limit.trim() ? parseAmountCents(limit) : null,
      closing_day: isCredit ? Number(closingDay) || 1 : null,
      due_day: isCredit ? Number(dueDay) || 10 : null,
      balance_cents: balance.trim() ? parseAmountCents(balance) : 0,
      archived: false,
    };

    const ok = editing
      ? await run(supabase.from('accounts').update(payload).eq('id', editing.id), 'Cartão atualizado')
      : await run(supabase.from('accounts').insert({ ...payload, household_id: household.id }), 'Cartão adicionado');

    if (ok) {
      setOpen(false);
      setEditing(null);
      await refresh?.();
    }
  }

  async function removeAccount(acc: Account) {
    if (!confirm(`Excluir "${acc.name}"? Essa ação não pode ser desfeita.`)) return;
    setDeletingId(acc.id);
    try {
      await run(supabase.from('accounts').delete().eq('id', acc.id), 'Cartão excluído');
      await refresh?.();
    } finally {
      setDeletingId(null);
    }
  }

  const cards = accounts.filter((a) => !a.archived);

  return (
    <>
      <header className="row between">
        <h1>Contas e cartões</h1>
        <button
          type="button"
          className="link"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          Adicionar
        </button>
      </header>

      {!cards.length && <p className="card muted">Nenhum cartão ou conta cadastrado.</p>}

      <div className="stack">
        {cards.map((acc) => (
          <section key={acc.id} className="card stack-xs">
            <div className="row between">
              <div>
                <b>{acc.name}</b>
                <div>
                  <small className="muted">
                    {KINDS.find(([k]) => k === acc.kind)?.[1] ?? acc.kind}
                    {acc.kind === 'credit' && acc.due_day ? ` · vence dia ${acc.due_day}` : ''}
                  </small>
                </div>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setEditing(acc);
                    setOpen(true);
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="link neg"
                  disabled={deletingId === acc.id}
                  onClick={() => removeAccount(acc)}
                >
                  Excluir
                </button>
              </div>
            </div>
            <div className="num">{brl(acc.balance_cents ?? 0)}</div>
          </section>
        ))}
      </div>

      {open && (
        <Sheet
          title={editing ? 'Editar cartão/conta' : 'Novo cartão/conta'}
          onClose={() => {
            setOpen(false);
            setEditing(null);
          }}
        >
          <form className="stack" onSubmit={save}>
            <input
              required
              placeholder="Nome (ex.: Nubank, VR Ifood)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              {KINDS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <input
              inputMode="decimal"
              placeholder={isCredit ? 'Fatura atual (ex.: 25,00)' : 'Saldo atual (ex.: 325,00)'}
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
            />

            {isCredit && (
              <>
                <input
                  inputMode="decimal"
                  placeholder="Limite total (ex.: 1500,00)"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
                <div className="row">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="Dia fechamento"
                    value={closingDay}
                    onChange={(e) => setClosingDay(e.target.value)}
                  />
                  <input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="Dia vencimento"
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                  />
                </div>
              </>
            )}

            <button className="btn primary" type="submit">
              Salvar
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}