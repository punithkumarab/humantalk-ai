import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
export const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabaseConfigError = !isSupabaseConfigured
  ? 'Missing Supabase configuration: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment variables.'
  : null;

if (supabaseConfigError && import.meta.env.DEV) {
  console.error(`[Supabase Config Error] ${supabaseConfigError}`);
}

function createUnconfiguredClient(): SupabaseClient<Database> {
  const error = new Error(
    supabaseConfigError || 'Supabase client is not configured.'
  );

  const createQueryBuilder = (): unknown => {
    const result = { data: null, error };
    const builder: unknown = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return (resolve: (value: typeof result) => void) => resolve(result);
          }
          return () => builder;
        },
      }
    );
    return builder;
  };

  return new Proxy({} as SupabaseClient<Database>, {
    get(_target, prop) {
      if (prop === 'from') {
        return () => createQueryBuilder();
      }
      if (prop === 'storage') {
        return {
          from: () => ({
            upload: async () => ({ data: null, error }),
            getPublicUrl: () => ({ data: { publicUrl: '' } }),
          }),
        };
      }
      if (prop === 'auth') {
        return {
          getSession: async () => ({ data: { session: null }, error }),
          onAuthStateChange: () => ({
            data: { subscription: { unsubscribe: () => {} } },
          }),
        };
      }
      return () => Promise.resolve({ data: null, error });
    },
  });
}

export const supabase: SupabaseClient<Database> = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: localStorage,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : createUnconfiguredClient();
