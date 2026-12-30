'use client';
import { useState } from 'react';
import { TxList } from '@/components/TxList';
import { useStore } from '@/lib/store';
import { addMonths, brl, monthLabel, today } from '@/lib/format';

const METHODS: Record<string, string> = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', voucher_va: 'VA', voucher_vr: 'VR', dinheiro: 'Dinheiro' };

export default function Extrato() {
  const { txs, members, who, categories } = useStore();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [person, setPerson] = useState('todos');
  const [method, setMethod] = useState('todos');
  const [search, setSearch] = useState('');
  const move = (n: number) => setMonth(addMonths(`${month}-01`, n).slice(0, 7));

  const q = search.trim().toLowerCase().replace(/^#/, '');
  const list = txs.filter((t) =>
    t.occurred_on.startsWith(month) &&
    (person === 'todos' || (t.owner_id ?? 'conjunto') === person) &&
    (method === 'todos' || t.method === method) &&
    (!q || [t.description, categories.find((c) => c.id === t.category_id)?.name ?? '', ...t.tags].join(' ').toLowerCase().includes(q)));
  const total = (k: string) => list.filter((t) => t.kind === k).reduce((s, t) => s + t.amount_cents, 0);

  return (
    <>
      <h1>Extrato</h1>
      <div className="row between card">
        <button className="link" aria-label="Mês anterior" onClick={() => move(-1)}>‹</button>
        <b className="cap">{monthLabel(month)}</b>
        <button className="link" aria-label="Próximo mês" onClick={() => move(1)}>›</button>
      </div>
      <div className="row">
        <select aria-label="Pessoa" value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="todos">Todos</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{who(m.user_id)}</option>)}
          <option value="conjunto">Conjunto</option>
        </select>
        <select aria-label="Meio de pagamento" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="todos">Todos os meios</option>
          {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <input placeholder="Buscar descrição, categoria ou #tag" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="row between muted"><span>Entradas <b className="num pos">{brl(total('income'))}</b></span><span>Saídas <b className="num neg">{brl(total('expense'))}</b></span></div>
      <TxList txs={list} />
    </>
  );
}
