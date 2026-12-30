// Supabase Edge Function: manage-worker-auth
// Allows an authenticated Owner to create or update a worker's Phone + 4-digit PIN login
// without signing out the Owner or exposing the Service Role key to the browser.
//
// Deploy:
//   supabase functions deploy manage-worker-auth
// Required secrets (automatically provided in Supabase hosted Edge Functions):
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function normalizePhone(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(-10);
}

function pinToPassword(pin: string): string {
  return `${pin.trim()}00`;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ ok: false, error: 'Missing Authorization header' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse(
        { ok: false, error: 'Edge Function is missing Supabase environment secrets' },
        500
      );
    }

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser();
    if (userErr || !userData?.user) {
      return jsonResponse(
        { ok: false, error: userErr?.message ?? 'Unauthorized caller session' },
        401
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Verify caller has owner role
    const { data: profile, error: profileErr } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();

    if (profileErr) {
      return jsonResponse({ ok: false, error: `Profile check failed: ${profileErr.message}` }, 403);
    }

    if (!profile || profile.role !== 'owner') {
      return jsonResponse({ ok: false, error: 'Only owners can manage worker logins' }, 403);
    }

    const body = await req.json();
    const laborId: string = body.labor_id;
    const phone = normalizePhone(body.phone);
    const pin = String(body.pin ?? '').replace(/\D/g, '');
    const name: string = body.name ?? '';

    if (!laborId || phone.length !== 10 || !/^\d{4}$/.test(pin)) {
      return jsonResponse(
        { ok: false, error: 'Valid labor_id, 10-digit phone, and 4-digit PIN are required' },
        400
      );
    }

    const email = `${phone}@dspconstruction.com`;
    const password = pinToPassword(pin);

    // Check if an auth user already exists for this labor_id via profiles
    const { data: existingProfile, error: existingErr } = await adminClient
      .from('profiles')
      .select('id')
      .eq('labor_id', laborId)
      .eq('role', 'worker')
      .maybeSingle();

    if (existingErr) {
      return jsonResponse({ ok: false, error: existingErr.message }, 400);
    }

    let targetUserId: string | null = existingProfile?.id ?? null;

    if (!targetUserId) {
      // Check if an auth user already exists with this synthetic email
      const { data: listData, error: listErr } = await adminClient.auth.admin.listUsers({
        perPage: 1000,
      });
      if (listErr) {
        return jsonResponse({ ok: false, error: listErr.message }, 400);
      }
      const found = listData?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
      targetUserId = found?.id ?? null;
    }

    if (targetUserId) {
      const { error: updateErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
        email,
        password,
        email_confirm: true,
        user_metadata: { role: 'worker', labor_id: laborId, name },
      });
      if (updateErr) {
        return jsonResponse({ ok: false, error: updateErr.message }, 400);
      }
      const { error: upsertErr } = await adminClient.from('profiles').upsert({
        id: targetUserId,
        role: 'worker',
        labor_id: laborId,
      });
      if (upsertErr) {
        return jsonResponse({ ok: false, error: upsertErr.message }, 400);
      }
      return jsonResponse({ ok: true, mode: 'updated', user_id: targetUserId });
    }

    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: 'worker', labor_id: laborId, name },
    });

    if (createErr || !created.user) {
      return jsonResponse(
        { ok: false, error: createErr?.message ?? 'Failed to create worker login' },
        400
      );
    }

    const { error: insertProfileErr } = await adminClient.from('profiles').upsert({
      id: created.user.id,
      role: 'worker',
      labor_id: laborId,
    });

    if (insertProfileErr) {
      return jsonResponse({ ok: false, error: insertProfileErr.message }, 400);
    }

    return jsonResponse({ ok: true, mode: 'created', user_id: created.user.id });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Internal server error' },
      500
    );
  }
});
