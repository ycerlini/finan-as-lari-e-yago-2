'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { addMonths, brl, today } from './format';
import type { Account, Category, Household, Item, Profile, Tx } from './types';

type Data = {
  household: Household; me: Profile; members: Profile[]; accounts: Account[]; categories: Category[];
  txs: Tx[]; balances: Record<string, number>; items: Item[];
};
type Store = Data & {
  reload: () => Promise<void>; toast: string; say: (m: string) => void;
  who: (owner: string | null) => string;
  run: (p: PromiseLike<{ error: { message: string } | null }>, ok?: string) => Promise<boolean>;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

/** O Supabase devolve no máximo 1000 linhas por consulta. */
async function allTx(since: string) {
  const rows: Tx[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('transactions').select('*').gte('occurred_on', since)
      .order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).order('id')
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as Tx[]));
    if (data.length < 1000) return rows;
  }
}

async function load(userId: string): Promise<Data | null> {
  const profiles = await supabase.from('profiles').select('*');
  if (profiles.error) throw profiles.error;
  const me = profiles.data.find((p) => p.user_id === userId);
  if (!me) return null;
  await supabase.rpc('materialize_recurring');
  const [h, a, c, b, i, txs] = await Promise.all([
    supabase.from('households').select('*').single(),
    supabase.from('accounts').select('*').order('created_at'),
    supabase.from('categories').select('*').order('name'),
    supabase.from('account_balances').select('*'),
    supabase.from('shopping_items').select('*').order('name'),
    allTx(addMonths(today(), -13, 1)),
  ]);
  const failed = [h, a, c, b, i].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    me, members: profiles.data, household: h.data!, accounts: a.data!, categories: c.data!, items: i.data!, txs,
    balances: Object.fromEntries(b.data!.map((r) => [r.account_id, r.balance_cents])),
  };
}

export function StoreProvider({ userId, onboarding, children }: {
  userId: string; onboarding: (done: () => Promise<void>) => React.ReactNode; children: React.ReactNode;
}) {
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const timer = useRef<number>(undefined);
  const latest = useRef(0);

  const say = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 4000);
  }, []);

  const reload = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const d = await load(userId);
      if (mine === latest.current) { setData(d); setError(''); }
    } catch (e: any) {
      if (mine === latest.current) setError(e.message ?? 'Sem conexão');
    }
  }, [userId]);

  useEffect(() => { reload(); }, [reload]);

  const householdId = data?.household.id;
  useEffect(() => {
    if (!householdId) return;
    let t: number;
    const later = () => { window.clearTimeout(t); t = window.setTimeout(reload, 250); };
    const channel = supabase.channel('casal')
      .on('postgres_changes', { event: '*', schema: 'public' }, (p) => {
        if (p.table === 'transactions' && p.eventType === 'INSERT' && (p.new as Tx).source === 'atalho') {
          const tx = p.new as Tx;
          say(`Novo pelo iPhone: ${brl(tx.amount_cents)} em ${tx.description}`);
        }
        later();
      })
      .subscribe();
    // iOS suspende o PWA em segundo plano: atualiza ao voltar.
    const visible = () => document.visibilityState === 'visible' && later();
    document.addEventListener('visibilitychange', visible);
    return () => { supabase.removeChannel(channel); document.removeEventListener('visibilitychange', visible); window.clearTimeout(t); };
  }, [householdId, reload, say]);

  const run: Store['run'] = async (p, ok) => {
    const { error } = await p;
    if (error) { say(`Erro: ${error.message}`); return false; }
    if (ok) say(ok);
    await reload();
    return true;
  };

  if (data === undefined)
    return <div className="center">{error ? <><p>Não deu para carregar: {error}</p><button className="btn" onClick={reload}>Tentar de novo</button></> : <p className="muted">Carregando…</p>}</div>;
  if (data === null) return <>{onboarding(reload)}</>;

  const who = (id: string | null) =>
    id === null ? 'Conjunto' : id === data.me.user_id ? 'Você' : data.members.find((m) => m.user_id === id)?.display_name ?? '?';

  return <Ctx.Provider value={{ ...data, reload, toast, say, who, run }}>{children}</Ctx.Provider>;
}
