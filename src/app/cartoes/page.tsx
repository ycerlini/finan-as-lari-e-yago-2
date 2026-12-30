'use client';
import { useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { cardSummary, dueDate } from '@/lib/finance';
import { brl, parseAmountCents, shortDate, today } from '@/lib/format';
import { KIND_LABEL, type Account, type Kind } from '@/lib/types';

export default function Cartoes() {
  const { accounts, balances, txs, who } = useStore();
  const [editing, setEditing] = useState<Account | 'new'>();
  const [paying, setPaying] = useState<{ card: Account; cents: number }>();

  const live = accounts.filter((a) => !a.archived);
  const creditCards = live.filter((a) => a.kind === 'credito');
  const benefits = live.filter((a) => a.kind === 'vr' || a.kind === 'va');
  const others = live.filter((a) => a.kind !== 'credito' && a.kind !== 'vr' && a.kind !== 'va');

  const renderCard = (a: Account) => {
    const bal = balances[a.id] ?? 0;
    const card = a.kind === 'credito' ? cardSummary(a, txs, bal) : null;
    const low = a.low_balance_cents != null && bal <= a.low_balance_cents;
    const closed = card ? Math.max(0, Math.min(card.previousTotal, -bal - card.openTotal)) : 0;

    return (
      <article key={a.id} className={`card plastic ${a.kind}`}>
        <div className="row between">
          <span>{a.name}</span>
          <button className="link" onClick={() => setEditing(a)}>Editar</button>
        </div>
        <small>{KIND_LABEL[a.kind]} · {who(a.owner_id)}</small>
        <strong className="num">{brl(card ? card.openTotal : bal)}</strong>
        {card ? (
          <>
            <small>Fatura aberta · vence {shortDate(dueDate(card.open, a))}</small>
            {a.limit_cents != null && (
              <>
                <div className="bar"><i style={{ width: `${Math.min(100, (card.used / Math.max(1, a.limit_cents)) * 100)}%` }} /></div>
                <small>Limite disponível {brl(a.limit_cents - card.used)}</small>
              </>
            )}
            {closed > 0 && <p>Fatura fechada: <b className="num">{brl(closed)}</b> · vence {shortDate(dueDate(card.previous, a))}</p>}
            {-bal > 0 && <button className="btn" onClick={() => setPaying({ card: a, cents: closed || -bal })}>Pagar fatura</button>}
          </>
        ) : (
          <small className={low ? 'neg' : ''}>
            {a.kind === 'vr' || a.kind === 'va' ? 'Sem limite de crédito · ' : ''}
            {low ? 'Atenção: saldo baixo' : 'Saldo disponível'}
          </small>
        )}
      </article>
    );
  };

  return (
    <>
      <header className="row between">
        <h1>Contas e cartões</h1>
        <button className="link" onClick={() => setEditing('new')}>Adicionar</button>
      </header>

      <section className="stack">
        <h2>Cartões de crédito</h2>
        {creditCards.length ? creditCards.map(renderCard) : <p className="card muted">Nenhum cartão de crédito.</p>}
      </section>

      <section className="stack">
        <h2>Benefícios (VR / VA)</h2>
        {benefits.length ? benefits.map(renderCard) : <p className="card muted">Nenhum benefício cadastrado.</p>}
      </section>

      {others.length > 0 && (
        <section className="stack">
          <h2>Contas e dinheiro</h2>
          {others.map(renderCard)}
        </section>
      )}

      {editing && <AccountForm account={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {paying && <Pay {...paying} onClose={() => setPaying(undefined)} />}
    </>
  );
}

function Pay({ card, cents, onClose }: { card: Account; cents: number; onClose: () => void }) {
  const { accounts, household, run, say } = useStore();
  const sources = accounts.filter((a) => !a.archived && (a.kind === 'conta' || a.kind === 'dinheiro'));
  const [from, setFrom] = useState(sources[0]?.id ?? '');
  const [value, setValue] = useState((cents / 100).toFixed(2).replace('.', ','));

  async function pay() {
    const amount = parseAmountCents(value);
    if (!amount || !from) return say('Confira o valor e a conta');
    const ok = await run(
      supabase.from('transactions').insert({
        household_id: household.id,
        account_id: from,
        to_account_id: card.id,
        kind: 'transfer',
        amount_cents: amount,
        description: `Pagamento ${card.name}`,
        occurred_on: today(),
      }),
      'Fatura paga',
    );
    if (ok) onClose();
  }

  return (
    <Sheet title={`Pagar ${card.name}`} onClose={onClose}>
      <label className="amount">R$<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <select aria-label="Pagar com" value={from} onChange={(e) => setFrom(e.target.value)}>
        {sources.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <button className="btn primary" onClick={pay}>Confirmar pagamento</button>
    </Sheet>
  );
}

const money = (c: number | null | undefined) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
const signed = (s: string) => (s.trim().startsWith('-') ? -1 : 1) * (parseAmountCents(s) ?? 0);

function AccountForm({ account: a, onClose }: { account?: Account; onClose: () => void }) {
  const { household, members, who, run, say } = useStore();
  const [f, setF] = useState({
    name: a?.name ?? '',
    kind: a?.kind ?? ('conta' as Kind),
    owner: a?.owner_id ?? '',
    opening: money(a?.opening_balance_cents),
    closing: String(a?.closing_day ?? ''),
    due: String(a?.due_day ?? ''),
    limit: money(a?.limit_cents),
    low: money(a?.low_balance_cents),
    wallet: a?.wallet_name ?? '',
  });
  const field = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  });
  const credit = f.kind === 'credito';

  async function save() {
    if (!f.name.trim()) return say('Dê um nome');
    if (credit && !(+f.closing >= 1 && +f.closing <= 31 && +f.due >= 1 && +f.due <= 31)) {
      return say('Informe fechamento e vencimento (1 a 31)');
    }
    const row = {
      household_id: household.id,
      name: f.name.trim(),
      kind: f.kind,
      owner_id: f.owner || null,
      opening_balance_cents: credit ? 0 : signed(f.opening),
      closing_day: credit ? +f.closing : null,
      due_day: credit ? +f.due : null,
      limit_cents: credit ? parseAmountCents(f.limit) : null,
      low_balance_cents: credit ? null : parseAmountCents(f.low),
      wallet_name: f.wallet.trim() || null,
    };
    const ok = await run(
      a ? supabase.from('accounts').update(row).eq('id', a.id) : supabase.from('accounts').insert(row),
      'Conta salva',
    );
    if (ok) onClose();
  }

  return (
    <Sheet title={a ? 'Editar conta' : 'Nova conta'} onClose={onClose}>
      <input placeholder="Nome (ex.: Banco Inter, iFood VR)" {...field('name')} />
      <select aria-label="Tipo" {...field('kind')} disabled={!!a}>
        {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <select aria-label="Titular" {...field('owner')}>
        <option value="">Conjunto</option>
        {members.map((m) => <option key={m.user_id} value={m.user_id}>{who(m.user_id)}</option>)}
      </select>
      {credit ? (
        <>
          <div className="row">
            <input type="number" inputMode="numeric" placeholder="Dia fecha" {...field('closing')} />
            <input type="number" inputMode="numeric" placeholder="Dia vence" {...field('due')} />
          </div>
          <input inputMode="decimal" placeholder="Limite (R$)" {...field('limit')} />
        </>
      ) : (
        <>
          <input inputMode="text" placeholder="Saldo inicial (R$)" {...field('opening')} />
          <input inputMode="decimal" placeholder="Avisar quando o saldo chegar em (R$)" {...field('low')} />
        </>
      )}
      <input placeholder="Nome do cartão na Carteira (para o Atalho)" {...field('wallet')} />
      <button className="btn primary" onClick={save}>Salvar</button>
      {a && (
        <button
          className="link neg"
          onClick={async () => {
            if (confirm('Arquivar? O histórico é mantido.') && (await run(supabase.from('accounts').update({ archived: true }).eq('id', a.id)))) {
              onClose();
            }
          }}
        >
          Arquivar
        </button>
      )}
    </Sheet>
  );
}
