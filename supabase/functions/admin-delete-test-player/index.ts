import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "http://localhost:8083",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json", "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers});
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, {headers});
  if (req.method !== "POST") return reply({error:"Method not allowed."},405);
  // Separate explicit operator gate: do not enable until legacy uploads have drained.
  if (Deno.env.get("IDENTITY_EVIDENCE_MODE") !== "maintenance" || Deno.env.get("PBA_TEST_CLEANUP_MODE") !== "enabled") return reply({error:"Cleanup disabled."},503);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({error:"Sign in required."},401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const options = {auth:{persistSession:false,autoRefreshToken:false}};
    const client = createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{...options,global:{headers:{Authorization:authorization}}});
    const service = createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,options);
    const {data:auth,error:authError} = await client.auth.getUser(authorization.slice(7));
    if (authError || !auth.user?.email_confirmed_at) return reply({error:"Verified sign-in required."},401);
    const body = await req.json();
    if (!uuid(body?.player_id) || typeof body?.confirmation !== "string" || body.confirmation.length > 220) return reply({error:"Invalid request."},400);
    const authorize = async () => {
      const {error} = await client.rpc("pba_admin_get_deletion_settings");
      return !error;
    };
    if (!await authorize()) return reply({error:"Administrator MFA required."},403);
    const args = {p_administrator_id:auth.user.id,p_player_id:body.player_id,p_confirmation:body.confirmation};
    const {data:job,error} = await service.rpc("pba_service_test_player_cleanup",{...args,p_action:"prepare"});
    if (error || !job) return reply({error:"Cleanup safety checks failed."},409);
    if (job.cleanup_status === "completed") return reply(job);
    if (!Array.isArray(job.manifest) || !uuid(job.job_id)) return reply({error:"Invalid cleanup reservation."},500);
    const paths: string[] = [];
    for (const item of job.manifest) {
      if (typeof item.storage_path !== "string" || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(item.storage_path) || !item.storage_path.split("/").every(uuid)) return reply({error:"Unsupported reserved document path."},409);
      paths.push(item.storage_path);
    }
    if (!await authorize()) return reply({error:"Administrator access changed."},403);
    if (paths.length) {
      const {error:removeError} = await service.storage.from("pba-identity-evidence").remove(paths);
      if (removeError) return reply({error:"Storage cleanup incomplete. Retry the same player.",job_id:job.job_id},502);
    }
    if (!await authorize()) return reply({error:"Administrator access changed. Resume cleanup after signing in.",job_id:job.job_id},403);
    const {data:result,error:finalError} = await service.rpc("pba_service_test_player_cleanup",{...args,p_action:"finalize"});
    if (finalError || !result) return reply({error:"Database finalisation blocked. Cleanup reservation retained.",job_id:job.job_id},409);
    return reply(result);
  } catch {
    return reply({error:"Unable to complete cleanup. Retry the same player."},500);
  }
});
