'use client';
import { useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { parseAmountCents } from '@/lib/format';
import { AISLE_NAMES, parseList } from '@/lib/grocery';
import type { Item } from '@/lib/types';

const STATUS = [['comprar', 'Comprar agora'], ['falta', 'Acabando/Falta'], ['temos', 'Temos']] as const;

export default function Mercado() {
  const { items, accounts, household, run, say } = useStore();
  const [tab, setTab] = useState<Item['status']>('comprar');
  const [text, setText] = useState('');
  const [importing, setImporting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [total, setTotal] = useState('');
  const [account, setAccount] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const live = accounts.filter((a) => !a.archived);

  const update = (id: string, patch: Partial<Item>) =>
    run(supabase.from('shopping_items').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id));

  async function removeItem(item: Item) {
    if (!confirm(`Apagar "${item.name}"?`)) return;
    setDeletingId(item.id);
    try {
      await run(supabase.from('shopping_items').delete().eq('id', item.id), 'Item excluído');
    } finally {
      setDeletingId(null);
    }
  }

  async function add(raw: string) {
    const parsed = parseList(raw);
    if (!parsed.length) return;
    const seen = new Set<string>();
    const fresh: object[] = [];
    const existing: string[] = [];
    for (const p of parsed) {
      const key = p.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const old = items.find((i) => i.name.toLowerCase() === key);
      if (old) existing.push(old.id);
      else fresh.push({ ...p, household_id: household.id, status: tab === 'temos' ? 'temos' : tab });
    }
    if (existing.length && !(await run(supabase.from('shopping_items').update({ status: tab, in_cart: false }).in('id', existing)))) return;
    if (fresh.length && !(await run(supabase.from('shopping_items').insert(fresh)))) return;
    say(`${seen.size} ${seen.size === 1 ? 'item' : 'itens'} na lista`);
    setText(''); setImporting(false);
  }

  async function finish() {
    const cents = total.trim() ? parseAmountCents(total) : 0;
    if (cents === null) return say('Valor inválido');
    const ok = await run(supabase.rpc('finalize_purchase', {
      p_account: account || live[0]?.id, p_amount_cents: cents, p_description: 'Compra de mercado',
    }), 'Compra finalizada');
    if (ok) { setFinishing(false); setTotal(''); }
  }

  const list = items.filter((i) => i.status === tab);
  const cart = items.filter((i) => i.in_cart).length;

  return (
    <>
      <header className="row between"><h1>Mercado</h1><button className="link" onClick={() => setImporting(true)}>Colar lista</button></header>
      <div className="seg">
        {STATUS.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label} <small>{items.filter((i) => i.status === k).length}</small></button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); add(text); }}>
        <input placeholder="Adicionar item (ex.: 2 leite)" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn primary">+</button>
      </form>

      {!list.length && <p className="card muted">Lista vazia.</p>}
      {AISLE_NAMES.map((aisle) => {
        const group = list.filter((i) => i.aisle === aisle);
        if (!group.length) return null;
        return (
          <section key={aisle}>
            <h3>{aisle}</h3>
            <ul className="card list">
              {group.map((i) => (
                <li key={i.id} className={i.in_cart ? 'done' : ''}>
                  {tab === 'comprar' && <input type="checkbox" aria-label={`Peguei ${i.name}`} checked={i.in_cart} onChange={(e) => update(i.id, { in_cart: e.target.checked })} />}
                  <span className="grow"><b>{i.name}</b>{i.qty && <small>{i.qty}</small>}</span>
                  <select aria-label={`Estado de ${i.name}`} value={i.status}
                    onChange={(e) => e.target.value === 'apagar'
                      ? removeItem(i)
                      : update(i.id, { status: e.target.value as Item['status'], in_cart: false })}>
                    {STATUS.map(([k]) => <option key={k} value={k}>{{ comprar: 'Comprar', falta: 'Falta', temos: 'Temos' }[k]}</option>)}
                    <option value="apagar">Apagar</option>
                  </select>
                  <button
                    type="button"
                    className="icon-btn neg"
                    aria-label={`Excluir ${i.name}`}
                    disabled={deletingId === i.id}
                    onClick={() => removeItem(i)}
                    title="Excluir"
                  >
                    🗑
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {tab === 'comprar' && cart > 0 && <button className="btn primary sticky" onClick={() => setFinishing(true)}>Finalizar compra ({cart})</button>}

      {importing && <Paste onClose={() => setImporting(false)} onAdd={add} />}
      {finishing && (
        <Sheet title="Finalizar compra" onClose={() => setFinishing(false)}>
          <label className="amount">R$<input autoFocus inputMode="decimal" placeholder="0,00" value={total} onChange={(e) => setTotal(e.target.value)} /></label>
          <p className="muted">Deixe vazio para não lançar despesa. Se a compra já entrou pelo iPhone, deixe vazio.</p>
          <select aria-label="Pago com" value={account || live[0]?.id} onChange={(e) => setAccount(e.target.value)}>
            {live.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button className="btn primary" onClick={finish}>Concluir</button>
        </Sheet>
      )}
    </>
  );
}

function Paste({ onClose, onAdd }: { onClose: () => void; onAdd: (t: string) => void }) {
  const [text, setText] = useState('');
  return (
    <Sheet title="Colar lista" onClose={onClose}>
      <textarea rows={8} placeholder={'- 2 leite\n- banana\n- detergente'} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn primary" onClick={() => onAdd(text)}>Importar {parseList(text).length || ''}</button>
    </Sheet>
  );
}