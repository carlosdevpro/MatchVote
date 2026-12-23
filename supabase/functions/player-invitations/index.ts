import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "http://localhost:8083",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Configuration unavailable");
  return value;
}

function uuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

async function sendEmail(subject: string, message: string) {
  if (required("INVITATION_EMAIL_MODE") !== "development") {
    throw new Error("Development delivery only");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${required("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "PBA Development <onboarding@resend.dev>",
      to: [required("INVITATION_TEST_EMAIL")],
      subject,
      text: message,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error("Email delivery failed");
  }
}

async function signChallenge(value: string) {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(required("INVITATION_OTP_SECRET")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value),
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function equalSignature(a: string, b: string) {
  if (a.length !== b.length) return false;

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return difference === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  if (req.method !== "POST") {
    return reply({ error: "Method unavailable." }, 405);
  }

  try {
    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return reply({ error: "Sign in required." }, 401);
    }

    const url = required("SUPABASE_URL");

    const client = createClient(url, required("SUPABASE_ANON_KEY"), {
      global: {
        headers: { Authorization: authorization },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: auth, error: authError } = await client.auth.getUser(
      authorization.slice(7),
    );

    if (authError || !auth.user || !auth.user.email_confirmed_at) {
      return reply({ error: "Verified sign-in required." }, 401);
    }

    const user = auth.user;

    const service = createClient(url, required("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const body = await req.json();

    const action = body.action;
    const type = body.invitation_type;

    if (type !== "team" && type !== "player") {
      return reply({ error: "Invalid invitation type." }, 400);
    }

    if (required("INVITATION_EMAIL_MODE") !== "development") {
      return reply({ error: "Development access unavailable." }, 403);
    }

    // Create or replace an invitation using the caller's
    // authenticated database permissions.

    if (action === "send" || action === "resend") {
      const appUrl = new URL(required("INVITATION_APP_URL"));

      if (appUrl.origin !== "http://localhost:8083") {
        throw new Error("Development URL unavailable");
      }

      required("RESEND_API_KEY");
      required("INVITATION_TEST_EMAIL");

      let result;

      if (action === "resend") {
        if (!uuid(body.invitation_id)) {
          return reply({ error: "Invalid invitation." }, 400);
        }

        result = await client.rpc("resend_development_player_invitation", {
          p_invitation_id: body.invitation_id,
          p_invitation_type: type,
        });
      } else {
        const email =
          typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

        const relationship = body.relationship;

        if (
          email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          !["self", "parent", "guardian"].includes(relationship)
        ) {
          return reply({ error: "Invalid recipient details." }, 400);
        }

        if (type === "team") {
          if (!uuid(body.team_id)) {
            return reply({ error: "Invalid team." }, 400);
          }

          result = await client.rpc(
            "create_development_team_player_invitation",
            {
              p_team_id: body.team_id,
              p_email: email,
              p_relationship: relationship,
            },
          );
        } else {
          if (!uuid(body.membership_id)) {
            return reply({ error: "Invalid membership." }, 400);
          }

          result = await client.rpc("create_development_player_invitation", {
            p_membership_id: body.membership_id,
            p_email: email,
            p_relationship: relationship,
          });
        }
      }

      const invitation = result.data?.[0];

      if (result.error || !invitation) {
        return reply(
          {
            error: "Invitation unavailable or sending limit reached.",
          },
          400,
        );
      }

      if (
        !uuid(invitation.invitation_id) ||
        typeof invitation.invitation_token !== "string" ||
        !/^[0-9a-f]{64}$/.test(invitation.invitation_token)
      ) {
        return reply(
          {
            success: false,
            error: "Invalid invitation response.",
          },
          500,
        );
      }

      const link = new URL("/player-invitation", appUrl);

      link.searchParams.set("type", type);
      link.searchParams.set("token", invitation.invitation_token);

      try {
        await sendEmail(
          "PBA Development - Player registration invitation",
          [
            "You have been invited to register a player with PBA.",
            "",
            "Open your secure invitation:",
            link.toString(),
            "",
            "Sign in using the account assigned to this invitation.",
            "A separate verification code will be required.",
            "",
            "This invitation expires after seven days.",
            "",
            "Development test email. Fictional accounts only.",
            "Play. Believe. Achieve.",
          ].join("\n"),
        );
      } catch {
        return reply({
          success: false,
          invitation_created: true,
          email_sent: false,
          invitation_id: invitation.invitation_id,
          error:
            "Invitation created, but email delivery failed. Resend after the waiting period.",
        });
      }

      return reply({
        success: true,
        email_sent: true,
        invitation_id: invitation.invitation_id,
        expires_at: invitation.invitation_expires_at,
      });
    }

    // All recipient operations require a valid invitation
    // belonging to the authenticated account.

    if (action !== "request_code" && action !== "verify_code") {
      return reply({ error: "Invalid operation." }, 400);
    }

    const token = body.token;

    if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) {
      return reply({ error: "Invitation unavailable." }, 400);
    }

    const { data: links, error: linkError } = await client.rpc(
      "validate_development_invitation_link",
      {
        p_token: token,
        p_invitation_type: type,
      },
    );

    const invitation = links?.[0];

    if (
      linkError ||
      !invitation ||
      invitation.invitation_type !== type ||
      !uuid(invitation.invitation_id)
    ) {
      return reply({ error: "Invitation unavailable." }, 403);
    }

    const invitationId = invitation.invitation_id;
    const secret = required("INVITATION_OTP_SECRET");

    if (action === "request_code") {
      const { data, error } = await service.rpc(
        "issue_invitation_verification_code",
        {
          p_recipient_user_id: user.id,
          p_team_invitation_id: type === "team" ? invitationId : null,
          p_player_invitation_id: type === "player" ? invitationId : null,
          p_hash_secret: secret,
        },
      );

      const verification = data?.[0];

      if (error || !verification) {
        return reply(
          {
            error: "Code unavailable. Please wait before requesting another.",
          },
          429,
        );
      }

      const challenge = await signChallenge(
        [user.id, type, invitationId, verification.verification_id].join(":"),
      );

      try {
        await sendEmail(
          "PBA Development - Your verification code",
          [
            "Your PBA verification code is:",
            "",
            verification.verification_code,
            "",
            "This code expires in 10 minutes.",
            "Do not share this code.",
            "",
            "Development test email. Fictional accounts only.",
          ].join("\n"),
        );
      } catch {
        return reply(
          {
            success: false,
            error:
              "Email delivery failed. Please wait before requesting another code.",
          },
          502,
        );
      }

      return reply({
        success: true,
        verification_id: verification.verification_id,
        challenge,
        expires_at: verification.code_expires_at,
      });
    }

    // Bind verification to the account and invitation.
    // A verification ID cannot be reused for another link.

    if (
      !uuid(body.verification_id) ||
      typeof body.challenge !== "string" ||
      !/^[0-9a-f]{64}$/.test(body.challenge) ||
      typeof body.code !== "string" ||
      !/^[0-9]{6}$/.test(body.code)
    ) {
      return reply({ error: "Invalid verification details." }, 400);
    }

    const expected = await signChallenge(
      [user.id, type, invitationId, body.verification_id].join(":"),
    );

    if (!equalSignature(body.challenge, expected)) {
      return reply({ error: "Verification unavailable." }, 403);
    }

    const { data: verified, error: verifyError } = await service.rpc(
      "validate_invitation_verification_code",
      {
        p_recipient_user_id: user.id,
        p_verification_id: body.verification_id,
        p_code: body.code,
        p_hash_secret: secret,
      },
    );

    if (verifyError || verified !== true) {
      return reply(
        {
          success: false,
          error: "Incorrect, expired or unavailable verification code.",
        },
        400,
      );
    }

    return reply({
      success: true,
      verified: true,
    });
  } catch {
    return reply(
      {
        error: "Unable to complete the invitation operation.",
      },
      500,
    );
  }
});
