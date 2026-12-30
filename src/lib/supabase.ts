import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Chave pública: a segurança vem da RLS no banco.
export const supabase: SupabaseClient = createClient(url || 'http://localhost:54321', key || 'sem-chave');
export const configured = Boolean(url && key);
