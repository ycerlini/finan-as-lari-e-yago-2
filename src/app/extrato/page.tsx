'use client';
import { useState } from 'react';
import { TxList } from '@/components/TxList';
import { useStore } from '@/lib/store';
import { addMonths, brl, monthLabel, today } from '@/lib/format';

const METHODS: Record<string, string> = {
  pix: 'Pix',
  debito: 'Débito',
  credito: 'Crédito',
  voucher_va: 'VA',
  voucher_vr: 'VR',
  dinheiro: 'Dinheiro',
};

export default function Extrato() {
  const { txs, members, who, categories } = useStore();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [person, setPerson] = useState('geral');
  const [method, setMethod] = useState('todos');
  const [search, setSearch] = useState('');
  const move = (n: number) => setMonth(addMonths(`${month}-01`, n).slice(0, 7));

  const yago = members.find((m) => m.display_name.toLowerCase().includes('yago'));
  const larissa = members.find((m) => m.display_name.toLowerCase().includes('larissa'));

  const q = search.trim().toLowerCase().replace(/^#/, '');
  const list = txs.filter(
    (t) =>
      t.occurred_on.startsWith(month) &&
      (person === 'geral' || t.owner_id === person || (person === 'conjunto' && !t.owner_id)) &&
      (method === 'todos' || t.method === method) &&
      (!q || [t.description, categories.find((c) => c.id === t.category_id)?.name ?? '', ...t.tags].join(' ').toLowerCase().includes(q)),
  );
  const total = (k: string) => list.filter((t) => t.kind === k).reduce((s, t) => s + t.amount_cents, 0);

  return (
    <>
      <h1>Extrato</h1>

      <div className="seg scope-seg" role="tablist" aria-label="Visão do extrato">
        <button className={person === 'geral' ? 'on' : ''} onClick={() => setPerson('geral')}>Geral</button>
        {yago && (
          <button className={person === yago.user_id ? 'on' : ''} onClick={() => setPerson(yago.user_id)}>
            {who(yago.user_id)}
          </button>
        )}
        {larissa && (
          <button className={person === larissa.user_id ? 'on' : ''} onClick={() => setPerson(larissa.user_id)}>
            {who(larissa.user_id)}
          </button>
        )}
      </div>

      <div className="row between card">
        <button className="link" aria-label="Mês anterior" onClick={() => move(-1)}>‹</button>
        <b className="cap">{monthLabel(month)}</b>
        <button className="link" aria-label="Próximo mês" onClick={() => move(1)}>›</button>
      </div>

      <div className="row">
        <select aria-label="Pessoa" value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="geral">Geral (todos)</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{who(m.user_id)}</option>)}
          <option value="conjunto">Conjunto</option>
        </select>
        <select aria-label="Meio de pagamento" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="todos">Todos os meios</option>
          {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <input placeholder="Buscar descrição, categoria ou #tag" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="row between muted">
        <span>Entradas <b className="num pos">{brl(total('income'))}</b></span>
        <span>Saídas <b className="num neg">{brl(total('expense'))}</b></span>
      </div>
      <TxList txs={list} />
    </>
  );
}
