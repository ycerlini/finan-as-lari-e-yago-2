'use client';
import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { addMonths, parseAmountCents, today } from '@/lib/format';
import { methodFor, type Tx } from '@/lib/types';
import { Sheet } from './Sheet';

const remember = {
  get: () => { try { return localStorage.getItem('conta') ?? ''; } catch { return ''; } },
  set: (v: string) => { try { localStorage.setItem('conta', v); } catch {} },
};

/** Novo lançamento: valor + toque na categoria = salvo. Também edita um existente. */
export function QuickAdd({ onClose, tx }: { onClose: () => void; tx?: Tx }) {
  const { accounts, categories, members, me, household, who, run, say } = useStore();
  const active = accounts.filter((a) => !a.archived || a.id === tx?.account_id);
  const [kind, setKind] = useState<'expense' | 'income'>(tx?.kind === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(tx ? (tx.amount_cents / 100).toFixed(2).replace('.', ',') : '');
  const [account, setAccount] = useState(tx?.account_id ?? (active.find((a) => a.id === remember.get()) ?? active[0])?.id ?? '');
  const [category, setCategory] = useState(tx?.category_id ?? '');
  const [description, setDescription] = useState(tx?.description ?? '');
  const [date, setDate] = useState(tx?.occurred_on ?? today());
  const [owner, setOwner] = useState(tx ? tx.owner_id ?? '' : me.user_id);
  const [tags, setTags] = useState(tx?.tags.join(', ') ?? '');
  const [monthly, setMonthly] = useState(false);
  const [parts, setParts] = useState(1);
  const [method, setMethod] = useState(tx?.method ?? '');
  const busy = useRef(false); // impede toque duplo

  const acc = accounts.find((a) => a.id === account);

  async function save(categoryId: string) {
    const cents = parseAmountCents(amount);
    if (!cents) return say('Digite o valor');
    if (!acc) return say('Cadastre uma conta em Cartões');
    if (busy.current) return;
    busy.current = true;
    const cat = categories.find((c) => c.id === categoryId);
    const base = {
      household_id: household.id, account_id: account, category_id: categoryId || null, kind,
      amount_cents: cents, description: description.trim() || cat?.name || (kind === 'income' ? 'Entrada' : 'Saída'),
      occurred_on: date, owner_id: owner || null,
      method: method || (acc.kind === 'conta' && kind === 'income' ? 'pix' : methodFor(acc.kind)),
      tags: tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
    };
    let ok: boolean;
    if (tx) {
      ok = await run(supabase.from('transactions').update({ ...base, needs_review: false }).eq('id', tx.id), 'Atualizado');
    } else if (monthly) {
      // cria a regra; o banco gera os meses já vencidos, sem duplicar
      const { household_id, account_id, category_id, owner_id, method: m } = base;
      ok = await run(supabase.from('recurrences').insert({
        household_id, account_id, category_id, kind, amount_cents: cents, description: base.description,
        owner_id, method: m, day_of_month: Number(date.slice(8, 10)), last_month: addMonths(date, -1, 1),
      }));
      // lançamento com data em mês futuro será gerado quando o mês chegar
      if (ok) ok = await run(supabase.rpc('materialize_recurring'), 'Recorrência salva');
    } else if (parts > 1) {
      const group = crypto.randomUUID();
      const each = Math.floor(cents / parts);
      ok = await run(supabase.from('transactions').insert(Array.from({ length: parts }, (_, i) => ({
        ...base, amount_cents: i === 0 ? cents - each * (parts - 1) : each, occurred_on: addMonths(date, i),
        expense_type: 'parcelada', installment_group: group, installment_no: i + 1, installment_total: parts,
      }))), `${parts} parcelas salvas`);
    } else {
      ok = await run(supabase.from('transactions').insert(base), 'Salvo');
    }
    busy.current = false;
    if (ok) { remember.set(account); onClose(); }
  }

  async function remove() {
    if (!tx) return;
    const all = tx.installment_group && confirm('Apagar TODAS as parcelas? (Cancelar apaga só esta)');
    if (!all && !confirm('Apagar este lançamento?')) return;
    const q = supabase.from('transactions').delete();
    if (await run(all ? q.eq('installment_group', tx.installment_group!) : q.eq('id', tx.id), 'Apagado')) onClose();
  }

  return (
    <Sheet title={tx ? 'Editar lançamento' : 'Novo lançamento'} onClose={onClose}>
      <div className="seg">
        {(['expense', 'income'] as const).map((k) => (
          <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setCategory(''); setParts(1); }}>{k === 'expense' ? 'Saída' : 'Entrada'}</button>
        ))}
      </div>
      <label className="amount">R$<input autoFocus inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <select aria-label="Conta" value={account} onChange={(e) => { setAccount(e.target.value); setMethod(''); }}>
        {active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>

      <details open={!!tx}>
        <summary>Mais opções</summary>
        <div className="stack">
          <input placeholder="Descrição" maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)} />
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <select aria-label="De quem" value={owner} onChange={(e) => setOwner(e.target.value)}>
            {members.map((m) => <option key={m.user_id} value={m.user_id}>{who(m.user_id)}</option>)}
            <option value="">Conjunto</option>
          </select>
          {acc?.kind === 'conta' && (
            <select aria-label="Meio de pagamento" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Meio: automático</option><option value="pix">Pix</option><option value="debito">Débito</option>
            </select>
          )}
          <input placeholder="Tags, separadas por vírgula" value={tags} onChange={(e) => setTags(e.target.value)} />
          {!tx && <label className="check"><input type="checkbox" checked={monthly} onChange={(e) => { setMonthly(e.target.checked); setParts(1); }} /> Repete todo mês (fixa)</label>}
          {!tx && kind === 'expense' && !monthly && (
            <label className="check">Parcelas <input type="number" min={1} max={48} value={parts} onChange={(e) => setParts(Math.max(1, Math.min(48, Math.floor(+e.target.value) || 1)))} /></label>
          )}
          {parts > 1 && <p className="muted">O valor digitado é o total da compra.</p>}
        </div>
      </details>

      <p className="muted">{tx ? 'Categoria' : 'Toque na categoria para salvar'}</p>
      <div className="chips">
        {categories.filter((c) => c.kind === kind).map((c) => (
          <button key={c.id} className={category === c.id ? 'on' : ''} onClick={() => (tx ? setCategory(c.id) : save(c.id))}>{c.icon} {c.name}</button>
        ))}
      </div>
      {tx && <><button className="btn primary" onClick={() => save(category)}>Salvar</button><button className="link neg" onClick={remove}>Apagar</button></>}
    </Sheet>
  );
}
