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
  return `dsp-pin-${pin}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Verify caller has owner role
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();

    if (!profile || profile.role !== 'owner') {
      return new Response(JSON.stringify({ error: 'Only owners can manage worker logins' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const laborId: string = body.labor_id;
    const phone = normalizePhone(body.phone);
    const pin = String(body.pin ?? '').replace(/\D/g, '');
    const name: string = body.name ?? '';

    if (!laborId || phone.length !== 10 || !/^\d{4}$/.test(pin)) {
      return new Response(
        JSON.stringify({ error: 'Valid labor_id, 10-digit phone, and 4-digit PIN are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const email = `${phone}@dspconstruction.com`;
    const password = pinToPassword(pin);

    // Check if an auth user already exists for this labor_id via profiles
    const { data: existingProfile } = await adminClient
      .from('profiles')
      .select('id')
      .eq('labor_id', laborId)
      .eq('role', 'worker')
      .maybeSingle();

    let targetUserId: string | null = existingProfile?.id ?? null;

    if (!targetUserId) {
      // Check if an auth user already exists with this synthetic email
      const { data: listData } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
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
        return new Response(JSON.stringify({ error: updateErr.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      await adminClient.from('profiles').upsert({
        id: targetUserId,
        role: 'worker',
        labor_id: laborId,
      });
      return new Response(JSON.stringify({ ok: true, mode: 'updated', user_id: targetUserId }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: 'worker', labor_id: laborId, name },
    });

    if (createErr || !created.user) {
      return new Response(JSON.stringify({ error: createErr?.message ?? 'Failed to create worker login' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await adminClient.from('profiles').upsert({
      id: created.user.id,
      role: 'worker',
      labor_id: laborId,
    });

    return new Response(JSON.stringify({ ok: true, mode: 'created', user_id: created.user.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
