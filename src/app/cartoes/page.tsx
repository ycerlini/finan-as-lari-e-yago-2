'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function CartoesPage() {
  const [accountType, setAccountType] = useState<'credit' | 'vr' | 'va' | 'checking'>('credit');
  const [name, setName] = useState('');
  const [closingDay, setClosingDay] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [msg, setMsg] = useState('');

  const isCreditCard = accountType === 'credit';

  async function loadAccounts() {
    // Mantenha aqui a sua função real que busca contas/cartões no Supabase
  }

  async function handleSaveAccount() {
    const payload = {
      name: name.trim(),
      type: accountType, // 'credit' | 'vr' | 'va' | 'checking'
      closing_day: isCreditCard ? Number(closingDay) : null,
      due_day: isCreditCard ? Number(dueDay) : null,
    };

    const { error } = await supabase.from('accounts').insert(payload);
    if (error) {
      setMsg(error.message);
      return;
    }
    await loadAccounts();
  }

  async function handleDeleteAccount(id: string) {
    const ok = window.confirm('Remover este cartão/conta?');
    if (!ok) return;

    const { error } = await supabase.from('accounts').delete().eq('id', id);
    if (error) {
      setMsg(error.message);
      return;
    }
    await loadAccounts();
  }

  return (
    <main>
      {/* Conecte handleSaveAccount no formulário e handleDeleteAccount(acc.id) no botão Excluir */}
      {msg && <p>{msg}</p>}
    </main>
  );
}