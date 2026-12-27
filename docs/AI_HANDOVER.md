# PBA — AI Development Handover

Last updated: 21 December 2026
Project owner: Carlos Wood

<!-- matchvote-checkpoint-2026-12-21 -->
## Active handover — 21 December 2026
Supersedes earlier next-action instructions. Owner confirmed simplified season awards working, TypeScript clean and Expo Go running on phone. Last verified remote checkpoint: 9aef81c, feature/global-player-identity. Current Stage 4/5 changes await commit. After installing these docs, stage intended source and docs, commit, push and verify clean tree; then Stage 6B Supabase setup. Work one step at a time; prefer complete replacement files for substantial changes and consolidated tests. Do not request already supplied source unnecessarily. No real personal data until secure backend, verified authority and privacy safeguards are tested.

---

Earlier documentation retained below for historical reference; current checkpoint above takes precedence.


Read all six project documents. Source is definitive for implementation;
docs record agreed requirements. Identify discrepancies, do not silently
change architecture. Carlos is learning development and wants faster progress
towards external testing. Prefer complete downloadable plain source files
for substantial changes, preserving unrelated code. Verify actual artifact
paths and completeness before linking. For small edits give exact file path,
unique existing search anchor, replacement, Command+F and Command+S.
Do not repeatedly request recently supplied source. For complex edits a
guarded terminal Python script may be safer; close unsaved VS Code buffers
without saving before external edits, then reopen. Consolidate checks;
structural edits need only TypeScript verification, functional changes need
concrete demo test data. Wait for confirmation.

## Environment and checkpoint

MacBook Air, VS Code, Expo/React Native, TypeScript, Expo Router.
Repo: ~/Development/MatchVote
Remote: https://github.com/carlosdevpro/MatchVote
Branch: feature/global-player-identity
Last verified pushed commit: 9414b75; earlier 23b1963.
20 December local changes: 8 modified and 3 new source files, zero TS errors.
New files: src/app/player-account.tsx, src/context/PlayerAccountContext.tsx,
src/lib/playerAccounts.ts. Modified: src/app/_layout.tsx, index.tsx,
membership-requests.tsx, register-player.tsx, src/constants/devDemoData.ts,
src/context/PlayerContext.tsx, src/lib/players.ts, src/types/index.ts.
Start Expo: npx expo start --clear --port 8083 (8084 used when occupied).
Verify: npx tsc --noEmit. Use separate terminal for Git.

## Completed work

21.7.7A.4.4–4.5 and 21.7.7A.5 functional prototype completed.
Existing-player lookup reuses global identity and creates pending membership.
Revised R1–R12 workflow: fictional parent/player accounts, active-link checks,
linked players and memberships, incoming requests, accept/decline, outgoing
tracking, withdrawal and resubmission. R11.6 and R12 nine tests each passed
by owner confirmation. Direct context permission tests remain outstanding.

Demo: MatchVote FC, Rockets, Titans, Eagles. Sarah Smith links Oliver Smith
MVP-DMAAAN (Rockets and Titans) and Harry Wilson MVP-DMAAAP (Titans).
David Taylor links George Taylor; pending/revoked links excluded. Jack Wood
has adult self link. Harry withdrawal/resubmission/acceptance and Oliver
decline/blocking resubmission tested. Refresh resets in-memory data.

## Exact next action

Install the six updated docs, inspect git status, stage intended files,
commit and push current branch; verify clean tree and record actual hash.
Do not claim the new commit exists before terminal confirmation. Then review
MVP scope and release readiness; proposed priority is a private fictional-data
web demo. Remaining numbered steps are in ROADMAP.md.

## Safeguards and open issues

One global identity; separate team/season memberships; no automatic transfer
or merge. Registration number is not authentication. Clubs request/withdraw;
authorised owner accepts/declines. No real youth data, no unrestricted directory.
Current client checks are not production security. Supabase, persistence,
real authentication, verified guardianship, server permissions, audit trail,
exclusive modes, cross-club tests and age eligibility outstanding. Direct
new-player active registration and club global edits need ownership review.
Bare six-character code starting MVP may be misformatted by UI. Browser back
may bypass discard confirmation. Default MatchVote logo deferred. npm audit
findings and localisation remain to review; do not force audit fixes.

Update docs before end-of-session commit. Preserve history and distinguish
verified results from plans. Do not restart the project in a new conversation.

## Stage 6A.4 — Team-first registration

Agreed 21 December 2026.

- Public welcome screen offers Register and Sign In.
- Club creation is hidden, not deleted.
- Independent teams are the initial release priority.
- Team creation and joining follow account registration.
- Managers/coaches can create or join teams.
- Players/parents/guardians can join teams.
- Multiple authorised roles under one account are recommended.
- Development access remains available for fictional testing.
- Revised welcome screen approved by project owner.
- MatchVote successfully opened on a physical phone using Expo Go.
- Registration and Sign In remain placeholders.
- Presentation Mode and certificates are deferred.

Next session: Stage 6B — Supabase backend, secure authentication,
persistent storage and database-level permissions.

No real personal data until production security is implemented.


## PBA rebranding — 22 December 2026

Commercial development brand: PBA (Play. Believe. Achieve.). Tagline: Every performance counts. Approved black, grey and blue logo. Existing MatchVote references in historical notes, repository paths, Expo slug/scheme, package name and permanent identifiers remain intentional. Club-specific branding and voting logic unchanged. Brand clearance outstanding. Rebranding requires TypeScript and device testing before commit. Next: Stage 6B Supabase.

---

## Handover checkpoint — 22 December 2026

PBA (Play. Believe. Achieve.) is the official app branding.
Tagline: Every performance counts.

Stage 6B and the initial Stage 6C database foundation are complete.
Supabase development project: sports-platform-dev.
Region: West EU (Ireland).

Supabase client: src/lib/supabase.ts.
Environment configuration is stored in the ignored .env file.
Eight SQL migrations are saved in supabase/migrations.

Verified: 27 public tables, all with RLS enabled.
TypeScript passes without errors.
Supabase Auth endpoint responds to requests.

Next: Stage 6D — real registration, sign-in,
session management and controlled profile creation.

Do not enter real children's data until authorisation,
guardian verification and safeguarding tests pass.

---
## 22 December 2026 - End of session handover

Resume at Stage 6D.10 - Password recovery.

Real PBA registration, email verification, profile creation,
sign-in, sign-out and automatic account navigation are working.

Password recovery screens have been installed and reset emails
are being delivered.

Outstanding issue:
- Expo was running on localhost:8084.
- Password recovery redirects were configured for localhost:8083.
- The browser returned ERR_CONNECTION_REFUSED.
- Resolve the port mismatch before further testing.
- Verify PASSWORD_RECOVERY event handling during app startup.
- Complete password reset and test signing in with the new password.

Do not request previously supplied source files unnecessarily.
Continue with focused changes and minimal testing instructions.

## Handover - 23 December 2026

Current stage: 6F.16, Step 8f.1.
Brand: PBA. Retain legacy MatchVote repository identifiers.

Next session:
1. Complete independent player identity reviewer setup.
2. Correct player card status and prevent redundant invitations.
3. Complete recipient approval and verification notifications.
4. Synchronise dashboard and header unread notification badges.
5. Continue towards external testing.

Use existing fictional players Luca Zola and Franchesco
Folegnani for testing. Avoid unnecessary new registrations.
Provide consolidated updates and minimal functional checks.
Navigation transition duration is 400ms.

## Session handover — 27 December 2026

Current position: Stage 6F.16C, Step 16 complete.
Resume with Stage 6F.16E: administrator verification dashboard,
then complete the applicant navigation and review workflow.

The applicant document upload has been successfully tested
through the PBA web application using a fictional PNG.

Do not repeat migrations 083–099.
All have been applied and saved locally.

The administrator portal still displays its original
secure-access confirmation placeholder.

Prioritise visible application functionality and consolidated
changes. Avoid unnecessary intermediate checks or repeated
requests for recently supplied source code.

Use fictional documents only.
