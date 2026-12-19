import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/**
 * `true` quando as credenciais do Supabase estão preenchidas.
 * Quando `false`, o app roda 100% em "Modo Demo (localStorage)".
 */
export const isSupabaseConfigured = Boolean(url && anonKey);

/** Cliente Supabase — `null` em Modo Demo. */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey)
  : null;

/** Acesso ao cliente garantido (uso interno quando já sabemos que está configurado). */
export function getSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase não está configurado (Modo Demo ativo).');
  }
  return supabase;
}
