'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { brl, shortDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Tx } from '@/lib/types';
import { QuickAdd } from './QuickAdd';

export function TxList({ txs }: { txs: Tx[] }) {
  const { accounts, categories, who, run } = useStore();
  const [editing, setEditing] = useState<Tx>();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!txs.length) return <p className="card muted">Nada por aqui ainda. Toque em + para lançar.</p>;

  async function removeTx(tx: Tx) {
    setDeletingId(tx.id);
    try {
      let deleteAll = false;
      if (tx.installment_group) {
        const choice = confirm('Apagar TODAS as parcelas?\nOK = todas · Cancelar = escolher só esta');
        if (choice) {
          deleteAll = true;
        } else if (!confirm(`Apagar apenas "${tx.description}"?`)) {
          return;
        }
      } else if (!confirm(`Apagar "${tx.description}"?`)) {
        return;
      }

      const query = supabase.from('transactions').delete();
      await run(
        deleteAll
          ? query.eq('installment_group', tx.installment_group!)
          : query.eq('id', tx.id),
        'Lançamento excluído'
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function undoTransfer(tx: Tx) {
    if (!confirm('Desfazer este pagamento?')) return;
    setDeletingId(tx.id);
    try {
      await run(supabase.from('transactions').delete().eq('id', tx.id), 'Desfeito');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <ul className="card list">
        {txs.map((t) => {
          const cat = categories.find((c) => c.id === t.category_id);
          const acc = accounts.find((a) => a.id === t.account_id);
          const sign = t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : '';
          return (
            <li key={t.id} className="tx-row">
              <button
                type="button"
                className="tx-main"
                onClick={() => (t.kind === 'transfer' ? undoTransfer(t) : setEditing(t))}
              >
                <span className="ico">{t.kind === 'transfer' ? '⇄' : cat?.icon ?? '•'}</span>
                <span className="grow">
                  <b>{t.description}</b>
                  <small>
                    {shortDate(t.occurred_on)} · {acc?.name}
                    {t.installment_total ? ` · ${t.installment_no}/${t.installment_total}` : ''}
                    {t.tags.map((g) => ` #${g}`).join('')}
                  </small>
                  <span className="badges">
                    <i>{who(t.owner_id)}</i>
                    {t.source === 'atalho' && <i className="accent">iPhone</i>}
                    {t.needs_review && <i className="warn">Revisar</i>}
                  </span>
                </span>
                <span className={`num ${t.kind === 'income' ? 'pos' : ''}`}>
                  {sign} {brl(t.amount_cents)}
                </span>
              </button>
              <button
                type="button"
                className="icon-btn neg"
                aria-label={`Excluir ${t.description}`}
                disabled={deletingId === t.id}
                onClick={() => removeTx(t)}
                title="Excluir"
              >
                🗑
              </button>
            </li>
          );
        })}
      </ul>
      {editing && <QuickAdd tx={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}