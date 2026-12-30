import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const AUTHORIZED_OWNER_EMAILS = [
  'potdaryogeshm@gmail.com',
  'sumitkoulkar214@gmail.com',
] as const;

export const APP_DEFAULT_NAME = import.meta.env.VITE_APP_NAME || 'DSP Construction';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_PROJECT_ID') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE_ANON_KEY')
);

// Use safe placeholder URL when unconfigured so module import doesn't crash the UI
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export function isAuthorizedOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return (AUTHORIZED_OWNER_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export function normalizePhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function phoneToSyntheticEmail(phone: string): string {
  const clean = normalizePhone(phone);
  return `${clean}@dspconstruction.com`;
}

/**
 * Supabase Auth enforces a minimum password length of 6 characters.
 * Keep the UI strictly as a 4-digit PIN and silently append "00"
 * (e.g. "7498" -> "749800") before sending to Supabase Auth.
 */
export function pinToAuthPassword(pin: string): string {
  return `${pin.trim()}00`;
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export interface ManageWorkerAuthResult {
  ok: boolean;
  mode?: 'created' | 'updated';
  usedFallback?: boolean;
  error?: string;
}

/**
 * Creates or updates a worker's Phone + PIN login without signing out the Owner.
 * 1. Tries the `manage-worker-auth` Supabase Edge Function (handles both create & PIN reset).
 * 2. Falls back to an ephemeral client (`persistSession: false`) calling `signUp` for new workers.
 */
export async function manageWorkerAuth(params: {
  laborId: string;
  name: string;
  phone: string;
  pin: string;
}): Promise<ManageWorkerAuthResult> {
  const phone = normalizePhone(params.phone);
  const pin = params.pin.trim();

  if (phone.length !== 10) {
    return { ok: false, error: 'Please enter a valid 10-digit phone number.' };
  }
  if (!isValidPin(pin)) {
    return { ok: false, error: 'PIN must be exactly 4 digits.' };
  }

  // Primary: Edge Function (supports creating AND updating existing worker PINs)
  try {
    const { data, error } = await supabase.functions.invoke('manage-worker-auth', {
      body: {
        labor_id: params.laborId,
        name: params.name,
        phone,
        pin,
      },
    });
    if (!error && data?.ok) {
      return { ok: true, mode: data.mode };
    }
    if (!error && data?.error) {
      return { ok: false, error: String(data.error) };
    }
    // Extract actual JSON error message returned by the Edge Function instead of generic non-2xx text
    if (error) {
      let realMessage = error.message || '';
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const payload = await ctx.clone().json();
          if (payload?.error) {
            realMessage = String(payload.error);
          }
        } catch {
          try {
            const text = await ctx.text();
            if (text) realMessage = text;
          } catch {
            // keep error.message fallback
          }
        }
      }
      const isNotDeployed =
        realMessage.includes('Failed to send a request') ||
        realMessage.includes('404') ||
        realMessage.toLowerCase().includes('not found');
      if (realMessage && !isNotDeployed) {
        return { ok: false, error: realMessage };
      }
    }
  } catch {
    // Fall through to ephemeral signUp fallback when Edge Function is not deployed
  }

  // Fallback: create auth user using an isolated client so Owner session stays intact
  const tempClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'dsp-temp-worker-signup',
    },
  });

  const email = phoneToSyntheticEmail(phone);
  const password = pinToAuthPassword(pin);

  const { data: signUpData, error: signUpErr } = await tempClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        role: 'worker',
        labor_id: params.laborId,
        name: params.name,
      },
    },
  });

  if (signUpErr) {
    if (signUpErr.message.toLowerCase().includes('already registered')) {
      return {
        ok: false,
        error:
          'A login for this phone already exists. Deploy the "manage-worker-auth" Supabase Edge Function to reset an existing worker PIN.',
      };
    }
    return { ok: false, error: signUpErr.message };
  }

  if (!signUpData.user) {
    return { ok: false, error: 'Could not create worker login. Please verify Supabase Auth settings.' };
  }

  return { ok: true, mode: 'created', usedFallback: true };
}
