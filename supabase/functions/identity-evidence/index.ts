import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "http://localhost:8083",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_SIZE = 10 * 1024 * 1024;
const BUCKET = "pba-identity-evidence";

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function validSignature(bytes: Uint8Array, type: string) {
  const signatures: Record<string, number[]> = {
    "application/pdf": [37, 80, 68, 70, 45],
    "image/jpeg": [255, 216, 255],
    "image/png": [137, 80, 78, 71, 13, 10, 26, 10],
  };

  const signature = signatures[type];

  return Boolean(
    signature &&
    bytes.length >= signature.length &&
    signature.every((value, index) => bytes[index] === value)
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  // Development only. Do not enable for real identity documents.
  if (Deno.env.get("IDENTITY_EVIDENCE_MODE") !== "development") {
    return respond({ error: "Document uploads are disabled." }, 503);
  }

  try {
    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return respond({ error: "Authentication required." }, 401);
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const applicant = createClient(url, anonKey, {
      global: {
        headers: { Authorization: authorization },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const service = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: authData, error: authError } =
      await applicant.auth.getUser();

    const user = authData.user;

    if (authError || !user || !user.email_confirmed_at) {
      return respond({ error: "Verified account required." }, 401);
    }

    // Explicit development account allowlist.

    const allowedUsers = (
      Deno.env.get("IDENTITY_EVIDENCE_TEST_USERS") ?? ""
    ).split(",").map((value) => value.trim());

    if (!allowedUsers.includes(user.id)) {
      return respond({ error: "Development access only." }, 403);
    }

    const length = Number(req.headers.get("content-length"));

    if (length > MAX_SIZE + 65536) {
      return respond({ error: "File exceeds the upload limit." }, 413);
    }

    const form = await req.formData();

    const file = form.get("file");
    const reviewId = form.get("review_id");
    const reviewType = form.get("review_type");
    const documentType = form.get("document_type");

    if (
      !(file instanceof File) ||
      typeof reviewId !== "string" ||
      typeof reviewType !== "string" ||
      typeof documentType !== "string"
    ) {
      return respond({ error: "Invalid upload request." }, 400);
    }

    if (file.size < 1 || file.size > MAX_SIZE) {
      return respond({ error: "File must not exceed 10 MB." }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!validSignature(bytes, file.type)) {
      return respond({ error: "Invalid or unsupported file format." }, 400);
    }

    const { data: evidenceId, error: requestError } =
      await applicant.rpc("request_pba_identity_evidence_upload", {
        p_review_id: reviewId,
        p_review_type: reviewType,
        p_document_type: documentType,
        p_content_type: file.type,
        p_file_size_bytes: file.size,
      });

    if (requestError || !evidenceId) {
      return respond({
        error: "Upload not authorised or document limit reached.",
      }, 403);
    }

    const { data: evidence, error: evidenceError } = await service
      .from("pba_identity_evidence")
      .select("id, storage_path, status")
      .eq("id", evidenceId)
      .eq("uploaded_by", user.id)
      .eq("status", "pending_upload")
      .single();

    if (evidenceError || !evidence) {
      return respond({ error: "Unable to prepare upload." }, 500);
    }

    const { error: uploadError } = await service.storage
      .from(BUCKET)
      .upload(evidence.storage_path, bytes, {
        contentType: file.type,
        upsert: false,
        cacheControl: "0",
      });

    if (uploadError) {
      await service.from("pba_identity_evidence_audit").insert({
        evidence_id: evidenceId,
        actor_user_id: user.id,
        actor_type: "applicant",
        event_type: "upload_failed",
      });

      return respond({ error: "Document upload failed." }, 500);
    }

    const { data: updated, error: updateError } = await service
      .from("pba_identity_evidence")
      .update({
        status: "quarantined",
        uploaded_at: new Date().toISOString(),
      })
      .eq("id", evidenceId)
      .eq("status", "pending_upload")
      .select("id")
      .single();

    if (updateError || !updated) {
      await service.storage
        .from(BUCKET)
        .remove([evidence.storage_path]);

      return respond({ error: "Unable to complete upload." }, 500);
    }

    const { error: auditError } = await service
      .from("pba_identity_evidence_audit")
      .insert({
        evidence_id: evidenceId,
        actor_user_id: user.id,
        actor_type: "applicant",
        event_type: "upload_completed",
      });

    if (auditError) {
      return respond({
        error: "Upload recorded but audit confirmation failed.",
      }, 500);
    }

    return respond({
      evidence_id: evidenceId,
      status: "quarantined",
    });

  } catch {
    return respond({ error: "Unable to process document upload." }, 500);
  }
});
