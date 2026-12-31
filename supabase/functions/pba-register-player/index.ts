import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "http://localhost:8083",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin",
};
function reply(status: number, code: string, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ accepted: false, code, ...extra }), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply(405, "method_not_allowed");
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !secret) return reply(503, "registration_unavailable");
    const token = req.headers.get("Authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token) return reply(401, "authentication_required");
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const client = createClient(url, anon, options);
    const { data: { user }, error: authError } = await client.auth.getUser(token);
    if (authError || !user) return reply(401, "authentication_required");
    if (!user.email_confirmed_at) return reply(403, "account_verification_required");
    if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply(415, "invalid_request");
    const reader = req.body?.getReader();
    if (!reader) return reply(400, "invalid_request");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let body = "", bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) { await reader.cancel(); return reply(413, "invalid_request"); }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    let input;
    try { input = JSON.parse(body); } catch { return reply(400, "invalid_request"); }
    if (!input || typeof input !== "object" || Array.isArray(input)) return reply(400, "invalid_request");
    const keys = ["first_name", "last_name", "date_of_birth", "confirm_date_of_birth", "relationship", "relationship_detail", "relationship_other", "guardian_first_name", "guardian_last_name", "guardian_email", "guardian_relationship", "guardian_relationship_other", "consent_confirmed"];
    if (Object.keys(input).some(k => !keys.includes(k))) return reply(400, "invalid_request");
    const text = (key: string) => typeof input[key] === "string" ? input[key] : null;
    const validDate = (value: unknown) => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      const parsed = new Date(value + "T00:00:00Z");
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : null;
    };
    const server = createClient(url, secret, options);
    const { data, error } = await server.rpc("pba_submit_independent_registration_v2", {
      p_user_id: user.id,
      p_first_name: text("first_name"),
      p_last_name: text("last_name"),
      p_date_of_birth: validDate(input.date_of_birth),
      p_confirm_date_of_birth: validDate(input.confirm_date_of_birth),
      p_relationship: text("relationship"),
      p_relationship_detail: text("relationship_detail"),
      p_relationship_other: text("relationship_other"),
      p_guardian_first_name: text("guardian_first_name"),
      p_guardian_last_name: text("guardian_last_name"),
      p_guardian_email: text("guardian_email"),
      p_guardian_relationship: text("guardian_relationship"),
      p_guardian_relationship_other: text("guardian_relationship_other"),
      p_consent_confirmed: input.consent_confirmed === true,
    });
    if (error || !data || typeof data !== "object") return reply(503, "registration_unavailable");
    if (data.accepted === true && typeof data.submission_id === "string") {
      return reply(202, "registration_received", { accepted: true, submission_id: data.submission_id });
    }
    const codes: Record<string, number> = { registration_paused: 503, registration_limit_reached: 429, account_verification_required: 403, player_account_required: 403, invalid_player_name: 400, invalid_relationship: 400, invalid_date_of_birth: 400, parent_or_guardian_required: 400, adult_self_registration_required: 400, consent_required: 400, date_of_birth_mismatch: 400, account_date_of_birth_required: 400, adult_applicant_required: 400, invalid_relationship_detail: 400, relationship_details_required: 400, account_date_of_birth_mismatch: 400, guardian_name_required: 400, separate_guardian_email_required: 400, guardian_relationship_required: 400, guardian_relationship_details_required: 400 };
    const code = typeof data.code === "string" && Object.hasOwn(codes, data.code) ? data.code : "registration_unavailable";
    return reply(codes[code] ?? 503, code);
  } catch { return reply(503, "registration_unavailable"); }
});
