const isCreditCard = accountType === 'credit';

// Ao salvar (criar ou editar):
const payload = {
  name: name.trim(),
  type: accountType, // 'credit' | 'vr' | 'va' | 'checking'
  closing_day: isCreditCard ? Number(closingDay) : null,
  due_day: isCreditCard ? Number(dueDay) : null,
};

// Ao excluir:
async function handleDeleteAccount(id: string) {
  const ok = window.confirm('Remover este cartão/conta?');
  if (!ok) return;

  const { error } = await supabase.from('accounts').delete().eq('id', id);
  if (error) {
    setMsg(error.message);
    return;
  }
  await loadAccounts(); // recarrega a lista da tela
}