/* Thrive To Strive 95 — master user admin (Supabase Edge Function)
   Sends a sign-in link to an email that is already on the tts95_masters list.
   - New email: creates the auth account and sends an invite link.
   - Existing account: sends a one-time sign-in link.
   Only a signed-in master user can call it. The service role key lives in the
   function environment and never reaches the browser. */
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || '';
  if (!supabaseUrl || !serviceKey || !anonKey) return json({ error: 'Server is not configured.' }, 500);

  const auth = req.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return json({ error: 'Sign in first.' }, 401);

  let body: { email?: string; redirectTo?: string } = {};
  try { body = await req.json(); } catch { /* empty body */ }
  const email = String(body.email || '').trim().toLowerCase();
  const redirectTo = String(body.redirectTo || '').trim();
  if (!EMAIL_RE.test(email)) return json({ error: 'Enter a valid email address.' }, 400);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  /* 1. The caller must be signed in. */
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: 'Bearer ' + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  const callerEmail = String(userData?.user?.email || '').trim().toLowerCase();
  if (userErr || !callerEmail) return json({ error: 'Sign in first.' }, 401);

  /* 2. The caller must be on the master list. */
  const { data: caller } = await admin.from('tts95_masters').select('email').eq('email', callerEmail).maybeSingle();
  if (!caller) return json({ error: 'Only a master user can send master sign-in links.' }, 403);

  /* 3. The target email must already be on the master list. */
  const { data: target } = await admin.from('tts95_masters').select('email').eq('email', email).maybeSingle();
  if (!target) return json({ error: 'Add this email as a master user first.' }, 400);

  const opts = redirectTo ? { redirectTo } : undefined;

  /* 4. No account yet: create it and send the invite link. */
  const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, opts);
  if (!inviteErr) return json({ ok: true, created: true });

  const msg = String(inviteErr.message || '').toLowerCase();
  if (/rate limit|too many/i.test(msg)) {
    return json({ error: 'Too many sign-in emails were sent. Wait about an hour, then press Send link again.' }, 429);
  }
  const alreadyExists = /already|registered|exists/i.test(msg);
  if (!alreadyExists) return json({ error: inviteErr.message || 'Could not send the sign-in email.' }, 502);

  /* 5. Account exists: send a one-time sign-in link with the Auth OTP endpoint. */
  let otpUrl = `${supabaseUrl}/auth/v1/otp`;
  if (redirectTo) otpUrl += `?redirect_to=${encodeURIComponent(redirectTo)}`;
  let otpRes: Response;
  try {
    otpRes = await fetch(otpUrl, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, create_user: false }),
    });
  } catch {
    return json({ error: 'Could not reach the sign-in service. Try again.' }, 502);
  }
  if (!otpRes.ok) {
    let detail = '';
    try {
      const payload = await otpRes.json();
      detail = String(payload?.msg || payload?.message || payload?.error_description || '');
    } catch { /* ignore */ }
    if (otpRes.status === 429 || /rate limit|too many/i.test(detail)) {
      return json({ error: 'Too many sign-in emails were sent. Wait about an hour, then press Send link again.' }, 429);
    }
    return json({ error: detail || 'Could not send the sign-in email. Try again in a moment.' }, 502);
  }
  return json({ ok: true, created: false });
});
