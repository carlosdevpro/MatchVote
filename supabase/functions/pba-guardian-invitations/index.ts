import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"http://localhost:8083","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
function reply(status: number, body: object) { return new Response(JSON.stringify(body), {status, headers:{...cors,"Content-Type":"application/json"}}); }
function required(name: string) { const value = Deno.env.get(name); if (!value) throw new Error("Configuration unavailable"); return value; }
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
  if (req.method !== "POST") return reply(405,{code:"method_not_allowed"});
  try {
    if (required("INVITATION_EMAIL_MODE") !== "development") return reply(403,{code:"invitation_unavailable"});
    const app = new URL(required("INVITATION_APP_URL"));
    if (app.origin !== "http://localhost:8083") throw new Error("Invalid development URL");
    const email = required("INVITATION_TEST_EMAIL");
    const key = required("RESEND_API_KEY");
    const token = req.headers.get("Authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token) return reply(401,{code:"authentication_required"});
    const options = {auth:{persistSession:false,autoRefreshToken:false}};
    const url = required("SUPABASE_URL");
    const client = createClient(url,required("SUPABASE_ANON_KEY"),options);
    const {data:{user},error:authError} = await client.auth.getUser(token);
    if (authError || !user?.email_confirmed_at) return reply(401,{code:"authentication_required"});
    if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply(415,{code:"invalid_request"});
    const reader = req.body?.getReader();
    if (!reader) return reply(400,{code:"invalid_request"});
    const decoder = new TextDecoder("utf-8",{fatal:true});
    let body = "", size = 0;
    while(true) { const {done,value} = await reader.read(); if(done) break; size += value.byteLength; if(size > 2048) { await reader.cancel(); return reply(413,{code:"invalid_request"}); } body += decoder.decode(value,{stream:true}); }
    body += decoder.decode();
    let input; try {input=JSON.parse(body);} catch {return reply(400,{code:"invalid_request"});}
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 1 || typeof input.submission_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.submission_id)) return reply(400,{code:"invalid_request"});
    const service = createClient(url,required("SUPABASE_SERVICE_ROLE_KEY"),options);
    const {data,error} = await service.rpc("pba_issue_development_guardian_invitation",{p_user_id:user.id,p_submission_id:input.submission_id});
    if(error || !data || typeof data.token !== "string" || !/^[0-9a-f]{64}$/.test(data.token)) return reply(403,{code:"invitation_unavailable"});
    const link = new URL("/guardian-invitation",app);
    link.searchParams.set("token",data.token);
    try {
      const response = await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({from:"PBA Development <onboarding@resend.dev>",to:[email],subject:"PBA Development - Guardian invitation",text:["A guardian authorisation has been requested.","",link.toString(),"","Sign in with the nominated development account. This invitation expires after seven days.","Do not forward this link. Fictional test accounts only."].join("\n")}),signal:AbortSignal.timeout(15000)});
      if(!response.ok) throw new Error("Delivery failed");
    } catch {return reply(502,{code:"invitation_delivery_failed",invitation_created:true});}
    return reply(200,{success:true,code:"invitation_sent"});
  } catch {return reply(503,{code:"invitation_unavailable"});}
});
