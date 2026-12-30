'use client';
import { useState, type CSSProperties } from 'react';
import { supabase } from '@/lib/supabase';

const fullScreenBgStyle: CSSProperties = {
  position: 'relative',
  minHeight: '100dvh',
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '24px 16px',
  overflow: 'hidden',
  backgroundColor: '#0B0B0D',
  backgroundImage:
    "linear-gradient(180deg, rgba(11, 11, 13, 0.68) 0%, rgba(11, 11, 13, 0.84) 55%, rgba(11, 11, 13, 0.96) 100%), url('/casal-avatar.jpg')",
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat',
};

const cardOverBgStyle: CSSProperties = {
  position: 'relative',
  zIndex: 1,
  width: '100%',
  maxWidth: '390px',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
};

export function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function go(mode: 'in' | 'up' | 'link') {
    setBusy(true);
    setMsg('');
    const emailRedirectTo = window.location.origin;
    const { error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : mode === 'up'
          ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo } })
          : await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo, shouldCreateUser: false } });
    setMsg(error ? error.message : mode === 'in' ? '' : 'Pronto. Se pedir confirmação, veja seu e-mail.');
    setBusy(false);
  }

  return (
    <div style={fullScreenBgStyle}>
      <form
        className="center stack auth-card"
        style={cardOverBgStyle}
        onSubmit={(e) => {
          e.preventDefault();
          go('in');
        }}
      >
        <div className="stack-xs">
          <h1>Finanças do casal</h1>
          <p className="muted">Seu espaço compartilhado</p>
        </div>

        <input
          type="email"
          required
          autoComplete="email"
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <div className="row pass-box">
          <input
            type={showPass ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="current-password"
            placeholder="Senha (mín. 8)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" className="link" onClick={() => setShowPass((v) => !v)}>
            {showPass ? 'Ocultar' : 'Ver'}
          </button>
        </div>

        <button className="btn primary" disabled={busy}>Entrar</button>
        <button
          type="button"
          className="btn"
          disabled={busy || !email || password.length < 8}
          onClick={() => go('up')}
        >
          Criar conta
        </button>
        <button type="button" className="link" disabled={busy || !email} onClick={() => go('link')}>
          Entrar com link por e-mail
        </button>
        {msg && <p className="muted">{msg}</p>}
        <small className="muted">Disponível na Tela de Início</small>
      </form>
    </div>
  );
}

export function Onboarding({ done }: { done: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  async function go(join: boolean) {
    const { error } = join
      ? await supabase.rpc('join_household', { p_code: code, p_display_name: name })
      : await supabase.rpc('create_household', { p_display_name: name });
    if (error) setMsg(error.message);
    else await done();
  }

  return (
    <div style={fullScreenBgStyle}>
      <div className="center stack auth-card" style={cardOverBgStyle}>
        <h1>Seu espaço</h1>
        <input
          placeholder="Como você quer aparecer"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn primary" disabled={!name.trim()} onClick={() => go(false)}>
          Criar o espaço do casal
        </button>
        <p className="muted">ou entre com o convite</p>
        <input
          placeholder="Código de convite"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <button className="btn" disabled={!name.trim() || !code.trim()} onClick={() => go(true)}>
          Entrar no espaço
        </button>
        {msg && <p className="neg">{msg}</p>}
        <button className="link" onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    </div>
  );
}