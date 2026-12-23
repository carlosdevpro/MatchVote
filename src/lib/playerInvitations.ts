import { supabase } from "./supabase";

export type InvitationType = "team" | "player";

export type InvitationRelationship =
  | "self"
  | "parent"
  | "guardian";

export type InvitationResult = {
  success: boolean;
  email_sent?: boolean;
  invitation_created?: boolean;
  invitation_id?: string;
  expires_at?: string;
  verification_id?: string;
  challenge?: string;
  verified?: boolean;
  error?: string;
};

async function invokeInvitation(
  body: Record<string, unknown>
): Promise<InvitationResult> {
  const { data, error } = await supabase.functions.invoke(
    "player-invitations",
    { body }
  );

  if (error) {
    try {
      const result = await error.context?.json();

      if (result?.error) {
        return { ...result, success: false };
      }
    } catch {
      // Use the safe fallback message below.
    }

    return {
      success: false,
      error: "Unable to complete the invitation operation.",
    };
  }

  return data ?? {
    success: false,
    error: "No response received.",
  };
}

export function sendPlayerInvitation(
  membershipId: string,
  email: string,
  relationship: InvitationRelationship
) {
  return invokeInvitation({
    action: "send",
    invitation_type: "player",
    membership_id: membershipId,
    email,
    relationship,
  });
}

export function sendTeamInvitation(
  teamId: string,
  email: string,
  relationship: InvitationRelationship
) {
  return invokeInvitation({
    action: "send",
    invitation_type: "team",
    team_id: teamId,
    email,
    relationship,
  });
}

export function resendPlayerInvitation(
  invitationId: string,
  type: InvitationType
) {
  return invokeInvitation({
    action: "resend",
    invitation_type: type,
    invitation_id: invitationId,
  });
}

export function requestInvitationCode(
  token: string,
  type: InvitationType
) {
  return invokeInvitation({
    action: "request_code",
    invitation_type: type,
    token,
  });
}

export function verifyInvitationCode(
  token: string,
  type: InvitationType,
  verificationId: string,
  challenge: string,
  code: string
) {
  return invokeInvitation({
    action: "verify_code",
    invitation_type: type,
    token,
    verification_id: verificationId,
    challenge,
    code,
  });
}
