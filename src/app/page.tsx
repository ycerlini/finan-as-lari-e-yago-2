'use client';
import Link from 'next/link';
import { useState } from 'react';
import { TxList } from '@/components/TxList';
import { useStore } from '@/lib/store';
import { cardSummary } from '@/lib/finance';
import { brl, today } from '@/lib/format';

export default function Home() {
  const { accounts, balances, txs, household, me } = useStore();
  const [hidden, setHidden] = useState(false);
  const show = (v: number) => (hidden ? 'R$ ••••' : brl(v));
  const live = accounts.filter((a) => !a.archived);

  // Saldo = dinheiro (contas). Vales e cartão aparecem separados.
  const cash = live.filter((a) => a.kind === 'conta' || a.kind === 'dinheiro').reduce((s, a) => s + (balances[a.id] ?? 0), 0);
  const month = today().slice(0, 7);
  const inMonth = txs.filter((t) => t.occurred_on.startsWith(month));
  const sum = (k: string) => inMonth.filter((t) => t.kind === k).reduce((s, t) => s + t.amount_cents, 0);
  const income = sum('income');
  const spent = sum('expense');
  const budget = household.monthly_budget_cents;
  const left = budget - spent;

  return (
    <>
      <header className="row between">
        <div><p className="muted">Olá, {me.display_name}</p><h1>{household.name}</h1></div>
        <button className="link" onClick={() => setHidden(!hidden)}>{hidden ? 'Mostrar' : 'Ocultar'}</button>
      </header>

      <section className="card hero">
        <p>Saldo em conta</p>
        <strong className="num">{show(cash)}</strong>
        <div className="split">
          <div><p>Entradas do mês</p><b className="num pos">{show(income)}</b></div>
          <div><p>Saídas do mês</p><b className="num neg">{show(spent)}</b></div>
        </div>
      </section>

      <section className="card">
        {budget > 0 ? (
          <>
            <div className="row between"><span>Orçamento restante</span><b className={`num ${left < 0 ? 'neg' : ''}`}>{show(left)}</b></div>
            <div className="bar"><i style={{ width: `${Math.min(100, (spent / budget) * 100)}%` }} className={left < budget * 0.15 ? 'hot' : ''} /></div>
          </>
        ) : <Link href="/ajustes" className="link">Definir orçamento do mês</Link>}
      </section>

      <h2>Carteiras</h2>
      <div className="wallets">
        {live.map((a) => {
          const bal = balances[a.id] ?? 0;
          const card = a.kind === 'credito' ? cardSummary(a, txs, bal) : null;
          const low = a.low_balance_cents != null && bal <= a.low_balance_cents;
          return (
            <Link key={a.id} href="/cartoes" className="card">
              <p className="muted">{a.name}</p>
              <b className="num">{show(card ? card.openTotal : bal)}</b>
              <small className={low ? 'neg' : 'muted'}>{card ? 'fatura aberta' : low ? 'saldo baixo' : 'disponível'}</small>
            </Link>
          );
        })}
      </div>

      <h2>Últimos lançamentos</h2>
      <TxList txs={txs.filter((t) => t.occurred_on <= today()).slice(0, 6)} />
    </>
  );
}
