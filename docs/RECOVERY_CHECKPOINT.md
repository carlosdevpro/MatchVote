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
## Scheduler configuration and evidence

Job 1 `pba-matchday-voting-scheduler`, active, schedule `* * * * *`, database and execution role `postgres`. RC.2D.1 returned exact command (whitespace normalised):

```sql
DO $run$
DECLARE v_result jsonb;
BEGIN
    v_result := public.pba_process_matchday_voting();
    IF NOT COALESCE((v_result->>'success')::boolean, false) THEN
        RAISE WARNING 'PBA scheduler processing errors: %', v_result;
    END IF;
END;
$run$;
```

RC.2D.2: 13/13 successful cron executions, zero failed/other, first 2027-01-02 10:10:00.091237+00, latest 10:22:00.015658+00, mean 0.0060 s, max 0.0099 s. Separate from 198 development tests. Job configuration is not established by schema dump alone.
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

## Remaining recovery steps

RC.5 install documentation after backup; verify diff, TypeScript and ESLint. RC.6 review exact Git staging and obtain explicit approval before commit/push. RC.7 record final Git status and sign off before 47F.5E.

---

# Historical document (retained verbatim)

# PBA recovery checkpoint — 2 January 2027

## Verified state
- Repo ~/Development/MatchVote; branch feature/global-player-identity; commit a48f0b8 pushed; clean working tree (terminal output 1 January).
- Remote database project sports-platform-dev; changes through 47E.1 installed; 47E.2 user output 21/21 ALL TESTS PASSED. Temporary tests rolled back.
- Independent schema backup failed because Docker/Podman missing. .pba-backups/pba-47e2-schema-20270101-205652.sql is empty. Do not treat as backup. No independent data/storage/auth backup verified.
- This documentation is a reconstruction from conversation checkpoints, not a source or database backup. Local repository and live DB were not independently inspected during this update.

## Resume sequence
1. Complete independent schema backup using linked Supabase CLI with running Docker or supported alternative; verify nonempty file and contents. Keep private, do not commit sensitive dumps. No db push.
2. 47F.1: inspect existing definitions and constraints. Freeze closed candidate tallies or guard ballot mutations (allow voter anonymisation only). Existing closure stores outcome and total, not individual winner identities. Finalise atomically only after completed match, closed voting and manager award; create permanent awards, mark published/finalised, prevent duplicates. Verify all scenarios and stale/retry behaviour. No permanent awards before publication.
3. Resolve manual reporting voting window and historical matches; notifications, app integration and full tests as roadmap.

## Current RPC inventory (verify live signatures before use)
- pba_follow_team, pba_unfollow_team, pba_get_my_followed_teams
- pba_match_supporter_eligibility, pba_staff_prepare_match_voting, pba_refresh_match_voting_status
- pba_distance_metres, pba_verify_match_attendance, pba_get_supporter_matchday_status
- pba_get_match_voting_candidates, pba_submit_match_vote
- pba_manager_select_match_award, pba_manager_close_match_voting
- pba_staff_match_clock, pba_staff_get_match_report, pba_staff_schedule

## Known gaps
Closed ballots not yet protected at database level; winner identities not frozen. Closure retry response omits fixture_id. No scheduler or push delivery yet. Voting RPC grants not enabled for app. Manual attendance unresolved. Historical Greggs match completed 3–0 but pending finalisation, no prepared voting session. Candidate names currently full names; review child privacy. No concurrency proof or actual authenticated role tests. Kickoff guard disabled until app integration. Local migrations incomplete. 

## Update protocol
At each meaningful checkpoint record date, stage, exact Git commit and push status, changed files, SQL functions/migrations, actual test outputs, failures and fixes, unresolved risks, decisions and next executable action. Distinguish installed, tested, integrated and released. Preserve previous checkpoints. Update docs before ending a session; review git diff and commit/push documentation with owner approval. Never record secrets or private player data. 

## Latest documentation checkpoint and verification
Confirmed Git docs commit 1a9fa6a, application commit a48f0b8, both pushed. This new ZIP is not yet installed or committed. Original six uploaded documents were verified as exact byte substrings of previous ZIP. Repository versions at a48f0b8 may differ; archive them using git archive before installing this update. No live DB or current local repo access in this documentation session. Resume only after checking backup status. Schema backup is not a full data backup. No actual new development or tests performed in this documentation update.
