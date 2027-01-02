# PBA — authoritative recovery checkpoint 47F.5D.4 (2 January 2027)

This section supersedes conflicting earlier checkpoint statements below. The entire previous document is retained verbatim for history; do not treat its old next steps or status as current. Recovery documentation prepared at RC.5; installation, verification and Git approval remain pending.

- Product PBA; repository MatchVote, `/Users/devcarlos/Development/MatchVote`, branch `feature/global-player-identity`. Last observed HEAD and origin `dd6fdda`; working change `src/components/PermanentMatchReport.tsx` (47F.0), preserved in source archive.
- Database development through 47F.5D.4 installed; previously reported tests: independent timing 137/137, permanent closure 37/37, scheduler 24/24; total 198/198. These are historical results, not reruns during recovery.
- Next development stage: 47F.5E full integration tests, on hold until recovery sign-off. Database installation is not equivalent to app integration.
- SQL in chat for Supabase SQL Editor; app replacements as ZIP with exact paths and timestamped backups. No manual individual code edits, no `supabase db push`, no commit or push without explicit agreement. Verify TypeScript and ESLint before sign-off. Do not repeat completed stages or assume unverified definitions.

## Recovery evidence

- Documentation archive `PBA-Docs-47F.5D.4-20270102-101448.zip` (seven files).
- Database archive `PBA-Database-Recovery-47F.5D.4.zip`: `.pba-backups/pba-47e2-schema-20270102-081104.sql` (28,225 lines, 830K); `.pba-backups/pba-47f5d4-schema-20270102-101650.sql` (34,297 lines, 970K). Both exported successfully using `npx supabase db dump --linked`; CLI warns flag deprecated. Docker operational; global supabase command absent.
- Source archive `PBA-Source-47F.5D.4-20270102-102411.zip`, includes working source, migrations, historical docs archive, RECOVERY_FILE_STRUCTURE.txt and RECOVERY_GIT_STATUS.txt. Keep archives privately; do not commit raw backups or secrets.
- Historical docs preserved at `docs/history/pre-47E2-git-docs.zip` (commit a48f0b8 baseline). Prior documentation commits 1a9fa6a and dd6fdda.
- SHA-256 `pba-47e2-schema-20270102-081104.sql`: `9f0fe1f2082029bb7c7b991e4dc7f08300e468459bbd76aaa60cd8c3f86dceb1`.
- SHA-256 `pba-47f5d4-schema-20270102-101650.sql`: `8e84deb57b0ccb741332081e87c382ac3c10873870b76de1e0b0d83272e9ae27`.
## Agreed remaining roadmap

| Stage | Scope |
|---|---|
| 47F.5E | Full database integration tests |
| 47F.6 | Temporary Matchday Administrator permissions and contribution tracking |
| 47G | Notifications, invitations and thank-you messages |
| 47H | Application integration and scoped RPC access |
| 47I | End-to-end matchday testing |
| 48 | Statistics |
| 49 | Personal accounts |
| 50 | Sponsorships |
| 51 | Fees and subscriptions |
| 52 | Payments |
| 53 | Team finances |
| 54 | Club finances |

Matchday Administrator retains supporter voting eligibility subject to normal eligibility rules. Temporary permissions expire only when BOTH report is complete and voting is closed, not on manager finalisation alone. Preserve permanent volunteer contributions and thank-you messages. These are agreed future requirements, not installed features.
## Open verification and recovery limitations

- Full integration, effective authenticated-role permissions, concurrency and end-to-end app testing remain outstanding. No fresh TypeScript/ESLint checks performed in recovery. Earlier terminal showed checks without displayed errors after 47F.0 replacement.
- Live database changes are not fully represented by local migrations; do not replay or push migrations until reconciled. Schema exports are not full data/auth/storage/role or disaster recovery backups.
- Scheduler success means cron command completed; JSON failure raises WARNING, not an exception. Internal processing success, sustained workload performance and deadline boundary races still need integration verification.
- No application/database changes made during recovery; no Git commit or push authorised by this document. Review and approve separately.

---

# Historical document (retained verbatim)

# PBA — Current checkpoint (2 January 2027)

Product name: PBA. Repository remains MatchVote. This current section supersedes conflicting historical material below. Historical material is retained for traceability, not as current implementation instructions.

Read all six documents and RECOVERY_CHECKPOINT.md before continuing. Verify current source and database definitions before editing. SQL goes directly in chat for Supabase SQL Editor; app replacement files delivered as ZIP with exact paths and timestamped .pba-backups before installation. No manual source edits or Git commits unless agreed. Run npx tsc --noEmit and targeted ESLint. Do not run supabase db push: remote SQL changes are not fully represented by local migrations. Do not claim tests passed without actual output. Record failures, fixes, assumptions and next action at each checkpoint. For Expo APIs consult applicable SDK documentation and repository AGENTS instructions. Resume with database backup then 47F.1; do not repeat 47E.2.


## Recovery workflow — 2 January 2027
Latest confirmed documentation commit: 1a9fa6a; application checkpoint a48f0b8. Both pushed, clean tree. Never assume documentation commit equals database migration state. Before work, read recovery checkpoint, inspect git status and relevant source and query live SQL definitions. If context is lost, upload docs and relevant current source, not secrets. Preserve old Git documentation at a48f0b8 separately if it differs from the supplied historical archive. Use actual test output, distinguish cleanup-only results from assertion results. No unapproved Git commits, production mutations or migration pushes. Update progress after each major stage and before ending sessions. Record failures and exact next action. Keep database dumps private and outside tracked files.

---

# Historical reference — 20 December 2026 (superseded where conflicting)

# MatchVote — AI Development Handover

Last updated: 20 December 2026
Project owner: Carlos Wood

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
