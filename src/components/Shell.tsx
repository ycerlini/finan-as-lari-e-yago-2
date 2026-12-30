'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StoreProvider, useSession, useStore } from '@/lib/store';
import { configured } from '@/lib/supabase';
import { Auth, Onboarding } from './Auth';
import { QuickAdd } from './QuickAdd';

const TABS = [
  ['/', 'Início', 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z'],
  ['/extrato', 'Extrato', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'],
  ['/mercado', 'Mercado', 'M3 4h2l2.5 12h10L20 8H6M9 20h.01M17 20h.01'],
  ['/cartoes', 'Cartões', 'M3 6h18v12H3zM3 10h18M6 15h4'],
  ['/ajustes', 'Ajustes', 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4'],
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  useEffect(() => {
    if (localStorage.getItem('tema') === 'claro') document.documentElement.dataset.theme = 'light';
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
  }, []);

  if (!configured) return <div className="center"><p>Preencha o arquivo <b>.env.local</b> (veja o README).</p></div>;
  if (session === undefined) return <div className="center muted">Carregando…</div>;
  if (!session) return <Auth />;
  return (
    <StoreProvider key={session.user.id} userId={session.user.id} onboarding={(done) => <Onboarding done={done} />}>
      <Frame>{children}</Frame>
    </StoreProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { toast } = useStore();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <main className="page">{children}</main>
      {toast && <div className="toast" role="status">{toast}</div>}
      {path !== '/mercado' && (
        <button className="fab brand-fab" aria-label="Novo lançamento" onClick={() => setAdding(true)}>
          +
        </button>
      )}
      <nav className="tabs">
        {TABS.map(([href, label, d]) => (
          <Link key={href} href={href} className={path === href ? 'on' : ''}>
            <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>
            {label}
          </Link>
        ))}
      </nav>
      {adding && <QuickAdd onClose={() => setAdding(false)} />}
    </>
  );
}
