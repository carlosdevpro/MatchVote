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
