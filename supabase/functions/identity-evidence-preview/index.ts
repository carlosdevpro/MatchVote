import { createClient } from "npm:@supabase/supabase-js@2";

const TEST_HASH =
  "fafbd84d83c5166a8ce39391be905db866ac308564ef84e4a267a8a0c3e4d54e";

const headers = {
  "Access-Control-Allow-Origin": "http://localhost:8083",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers });
  }

  if (req.method !== "POST") {
    return reply({ error: "Method not allowed." }, 405);
  }

  if (Deno.env.get("IDENTITY_EVIDENCE_MODE") !== "development") {
    return reply({ error: "Development preview disabled." }, 503);
  }

  try {
    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return reply({ error: "Authentication required." }, 401);
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const client = createClient(url, anonKey, {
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

    const { data: auth, error: authError } =
      await client.auth.getUser();

    if (authError || !auth.user?.email_confirmed_at) {
      return reply({ error: "Authentication required." }, 401);
    }

    const body = await req.json();
    const evidenceId = body.evidence_id;
    const action = body.action ?? "preview";

    if (!["preview", "accepted", "rejected"].includes(action)) {
      return reply({ error: "Invalid document action." }, 400);
    }

    if (
      typeof evidenceId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(evidenceId)
    ) {
      return reply({ error: "Invalid document reference." }, 400);
    }

    // Existing RPC enforces administrator authority,
    // MFA and application-level access.
    const { data: applications, error: accessError } =
      await client.rpc(
        "get_pba_admin_verification_applications"
      );

    if (accessError || !Array.isArray(applications)) {
      return reply({ error: "Preview access denied." }, 403);
    }

    const permitted = applications.some((application) =>
      Array.isArray(application.documents) &&
      application.documents.some((document: {
        evidence_id: string;
        status: string;
      }) =>
        document.evidence_id === evidenceId &&
        document.status === "quarantined"
      )
    );

    if (!permitted) {
      return reply({ error: "Preview access denied." }, 403);
    }

    const { data: evidence, error: evidenceError } =
      await service
        .from("pba_identity_evidence")
        .select(
          "id, storage_path, content_type, status, file_size_bytes"
        )
        .eq("id", evidenceId)
        .eq("status", "quarantined")
        .single();

    if (
      evidenceError ||
      !evidence ||
      evidence.content_type !== "image/png" ||
      evidence.file_size_bytes > 100000
    ) {
      return reply({ error: "Not an eligible test image." }, 403);
    }

    const { data: file, error: downloadError } =
      await service.storage
        .from("pba-identity-evidence")
        .download(evidence.storage_path);

    if (downloadError || !file || file.size > 100000) {
      return reply({ error: "Unable to retrieve test image." }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", bytes)
    );

    const hash = Array.from(digest)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    if (hash !== TEST_HASH) {
      await service
        .from("pba_identity_evidence_audit")
        .insert({
          evidence_id: evidenceId,
          actor_user_id: auth.user.id,
          actor_type: "reviewer",
          event_type: "view_denied",
        });

      return reply({
        error: "Only the approved fictional test image can be viewed.",
      }, 403);
    }

    // Recheck application access immediately before release.
    const { data: latest, error: latestError } =
      await client.rpc(
        "get_pba_admin_verification_applications"
      );

    if (
      latestError ||
      !Array.isArray(latest) ||
      !latest.some((application) =>
        Array.isArray(application.documents) &&
        application.documents.some((document: {
          evidence_id: string;
          status: string;
        }) =>
          document.evidence_id === evidenceId &&
          document.status === "quarantined"
        )
      )
    ) {
      return reply({ error: "Preview access denied." }, 403);
    }

    const { error: auditError } = await service
      .from("pba_identity_evidence_audit")
      .insert({
        evidence_id: evidenceId,
        actor_user_id: auth.user.id,
        actor_type: "reviewer",
        event_type: "view_authorised",
      });

    if (auditError) {
      return reply({ error: "Unable to record preview access." }, 500);
    }

    if (action !== "preview") {
      const { error: assessmentError } = await service
        .from("pba_identity_evidence_assessments")
        .insert({
          evidence_id: evidenceId,
          reviewed_by: auth.user.id,
          decision: action,
          assessment_mode: "fictional_test",
        });

      if (assessmentError) {
        return reply({
          error: "Unable to record test assessment.",
        }, 500);
      }

      return reply({
        assessment: action,
        fictional: true,
      });
    }

    const { data: previous, error: previousError } =
      await service
        .from("pba_identity_evidence_assessments")
        .select("decision")
        .eq("evidence_id", evidenceId)
        .eq("assessment_mode", "fictional_test")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (previousError) {
      return reply({
        error: "Unable to retrieve saved assessment.",
      }, 500);
    }

    const base64 = btoa(
      Array.from(bytes, (byte) =>
        String.fromCharCode(byte)
      ).join("")
    );

    return reply({
      image: `data:image/png;base64,${base64}`,
      fictional: true,
      assessment: previous?.decision ?? null,
    });

  } catch {
    return reply({ error: "Unable to preview document." }, 500);
  }
});
