'use client';
import { useCallback, useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { brl, parseAmountCents } from '@/lib/format';

type Token = { id: string; label: string; last_used_at: string | null };
type Rec = { id: string; description: string; amount_cents: number; day_of_month: number };

function vapidBytes(base64: string) {
  const s = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

export default function Ajustes() {
  const { household, me, members, categories, run, say } = useStore();
  const [budget, setBudget] = useState(household.monthly_budget_cents ? (household.monthly_budget_cents / 100).toFixed(2).replace('.', ',') : '');
  const [invite, setInvite] = useState('');
  const [token, setToken] = useState('');
  const [tokens, setTokens] = useState<Token[]>([]);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [cat, setCat] = useState('');

  const refresh = useCallback(async () => {
    const [t, r] = await Promise.all([
      supabase.from('shortcut_tokens').select('id,label,last_used_at').order('created_at'),
      supabase.from('recurrences').select('id,description,amount_cents,day_of_month').eq('active', true),
    ]);
    setTokens(t.data ?? []); setRecs(r.data ?? []);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function enablePush() {
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) return say('Falta a chave VAPID no servidor');
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return say('No iPhone, abra pelo ícone da Tela de Início');
    try {
      if ((await Notification.requestPermission()) !== 'granted') return say('Permissão negada');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidBytes(key) });
      const j = sub.toJSON();
      await run(supabase.from('push_subscriptions').upsert({
        endpoint: sub.endpoint, household_id: household.id, user_id: me.user_id, p256dh: j.keys!.p256dh, auth: j.keys!.auth,
      }), 'Notificações ativadas');
    } catch (e: any) { say(`Não deu para ativar: ${e.message}`); }
  }

  async function newToken() {
    const { data, error } = await supabase.rpc('create_shortcut_token', { p_label: `iPhone de ${me.display_name}` });
    if (error) return say(error.message);
    setToken(data); refresh();
  }

  const copy = (v: string) => navigator.clipboard.writeText(v).then(() => say('Copiado'), () => say('Selecione e copie o texto'));
  const webhook = typeof window === 'undefined' ? '' : `${window.location.origin}/api/webhook`;

  return (
    <>
      <h1>Ajustes</h1>

      <section className="card stack">
        <h2>Orçamento do mês</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); run(supabase.from('households').update({ monthly_budget_cents: parseAmountCents(budget) ?? 0 }).eq('id', household.id), 'Orçamento salvo'); }}>
          <input inputMode="decimal" placeholder="R$ 0,00" value={budget} onChange={(e) => setBudget(e.target.value)} /><button className="btn">Salvar</button>
        </form>
      </section>

      <section className="card stack">
        <h2>Casal</h2>
        <p>{members.map((m) => m.display_name).join(' e ')}</p>
        {members.length < 2 && <button className="btn" onClick={async () => { const { data, error } = await supabase.rpc('create_invite'); if (error) say(error.message); else setInvite(data); }}>Gerar convite (vale 48h)</button>}
        {invite && <button className="code" onClick={() => copy(invite)}>{invite}</button>}
      </section>

      <section className="card stack">
        <h2>Atalho do iPhone</h2>
        <p className="muted">Endereço</p><button className="code" onClick={() => copy(webhook)}>{webhook}</button>
        <button className="btn" onClick={newToken}>Gerar token para este iPhone</button>
        {token && <><p className="neg">Copie agora: não será mostrado de novo.</p><button className="code" onClick={() => copy(`Bearer ${token}`)}>Bearer {token}</button></>}
        {tokens.map((t) => (
          <div key={t.id} className="row between"><span>{t.label}<br /><small className="muted">{t.last_used_at ? `usado em ${new Date(t.last_used_at).toLocaleString('pt-BR')}` : 'nunca usado'}</small></span>
            <button className="link neg" onClick={async () => { if (confirm('Revogar este token?')) { await run(supabase.from('shortcut_tokens').delete().eq('id', t.id)); refresh(); } }}>Revogar</button></div>
        ))}
      </section>

      {recs.length > 0 && (
        <section className="card stack">
          <h2>Recorrências</h2>
          {recs.map((r) => (
            <div key={r.id} className="row between"><span>{r.description}<br /><small className="muted">dia {r.day_of_month} · {brl(r.amount_cents)}</small></span>
              <button className="link neg" onClick={async () => { await run(supabase.from('recurrences').update({ active: false }).eq('id', r.id), 'Encerrada'); refresh(); }}>Encerrar</button></div>
          ))}
        </section>
      )}

      <section className="card stack">
        <h2>Categorias de saída</h2>
        <div className="chips">{categories.filter((c) => c.kind === 'expense').map((c) => <span key={c.id}>{c.icon} {c.name}</span>)}</div>
        <form className="row" onSubmit={async (e) => { e.preventDefault(); if (cat.trim() && await run(supabase.from('categories').insert({ household_id: household.id, name: cat.trim(), icon: '🏷️', kind: 'expense' }))) setCat(''); }}>
          <input placeholder="Nova categoria" value={cat} onChange={(e) => setCat(e.target.value)} /><button className="btn">Criar</button>
        </form>
      </section>

      <section className="card stack">
        <h2>Aparelho</h2>
        <button className="btn" onClick={enablePush}>Ativar notificações</button>
        <button className="btn" onClick={() => {
          const light = document.documentElement.dataset.theme !== 'light';
          document.documentElement.dataset.theme = light ? 'light' : '';
          localStorage.setItem('tema', light ? 'claro' : 'escuro');
        }}>Alternar tema claro/escuro</button>
        <button className="link neg" onClick={async () => {
          // este aparelho deixa de receber notificações da conta que saiu
          const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
          if (sub) { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
          await supabase.auth.signOut();
        }}>Sair da conta</button>
      </section>
    </>
  );
}
