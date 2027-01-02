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
## Schema delta (47E.2 to 47F.5D.4)

New tables `public.matchday_timings` and `public.matchday_timing_history`; changed `match_voting_sessions`; added pg_cron extension. Independent timing configuration, adjustment, rescheduling, cancellation and live synchronisation; permanent closure, award publication and finalisation; strict server-side vote deadline. Timing history and submitted votes protected by triggers. Exact new and modified function declarations from exported SQL follow (not installation SQL).

## Open verification and recovery limitations

- Full integration, effective authenticated-role permissions, concurrency and end-to-end app testing remain outstanding. No fresh TypeScript/ESLint checks performed in recovery. Earlier terminal showed checks without displayed errors after 47F.0 replacement.
- Live database changes are not fully represented by local migrations; do not replay or push migrations until reconciled. Schema exports are not full data/auth/storage/role or disaster recovery backups.
- Scheduler success means cron command completed; JSON failure raises WARNING, not an exception. Internal processing success, sustained workload performance and deadline boundary races still need integration verification.
- No application/database changes made during recovery; no Git commit or push authorised by this document. Review and approve separately.

---

# Historical document (retained verbatim)

# PBA — Current checkpoint (2 January 2027)

Product name: PBA. Repository remains MatchVote. This current section supersedes conflicting historical material below. Historical material is retained for traceability, not as current implementation instructions.

Latest verified Git checkpoint a48f0b8, branch feature/global-player-identity, pushed successfully; 13 files committed, working tree clean. Stage 44 account/registration interface developed; registration backend activation remains deferred. Stage 45 venues, scheduling, availability and matchday squad. Stage 46 squad confirmation, live/manual match reporting, events, cards, clock adjustment/stoppage, completed fixtures and report navigation. Stage 47A–E database foundations, supporters, eligibility, voting preparation, geofence, threshold, attendance, supporter status, candidates, submission, manager award and closure. Latest user-reported test: 47E.2,21,21,ALL TESTS PASSED. 47D.2 17/17; 47C.3 25/25. Some earlier tests only returned cleanup results, not explicit assertion counts. Earlier TS/ESLint errors in venues, squad and report were followed by corrected replacements and clean targeted checks. No full integration or concurrency testing yet. Database backup failed: Docker/Podman absent, generated SQL 0 bytes. Remote changes remain installed; independent backup outstanding.


## Detailed Stage 47 test ledger
| Stage | Result / evidence |
|---|---|
| 47A.3C | 8 passed: follow/list/unfollow/re-follow/invalid code/admin |
| 47A.4C | 8 passed: eligibility, assistant, manager/admin exclusion |
| 47A.5B | 8 passed: preparation |
| 47A.5D | Cleanup output 0,D,O only; assertion count not independently confirmed |
| 47A.5F | 10 passed: threshold, stoppage, backwards clock, full time, no reopen |
| 47B.1 | 5 passed: distance helper |
| 47B.3 | Cleanup output 0,false,false only; attendance assertion count not independently confirmed |
| 47B.5 | 6 passed: supporter status and privacy |
| 47C.3 | 25/25 passed: candidates, attendance, voting, retry, closure |
| 47D.2 | 17/17 passed: manager award selection, changes, permissions |
| 47E.2 | 21/21 passed: closure, stale version, role checks, single/joint/all-tied/zero, retry, no awards, no reopen |
47E.2 used synthetic anonymous ballots, not actual vote submission for tally tests; separate 47C.3 tested submission. Tests use temporary fixtures and rollback. No concurrency or actual authenticated-role proof. Earlier venue refs, squad scope and report purity/lint failures were followed by corrected ZIPs and targeted clean checks. Latest app ZIP 46D completed fixtures; voting UI not integrated.

2 January: documentation commit 1a9fa6a pushed, clean tree. Previous application commit a48f0b8. Original uploaded six docs verified byte-for-byte contained in prior updated ZIP; Git diff nevertheless removed 736 lines relative to repository versions, so preserve those separately. Schema dump failed due to Docker/Podman absent; empty file is not backup.

---

# Historical reference — 20 December 2026 (superseded where conflicting)

# MatchVote — Development Progress

Last updated: 20 December 2026

## Latest verified source-code checkpoint

Branch: feature/global-player-identity

Last verified pushed commit: 9414b75 (15 December session; verified 20 December).
Previous checkpoint: 23b1963 — global player lookup and eligibility.
Current 20 December changes are local and not yet committed.
Final terminal check: zero TypeScript errors; 8 modified and 3 new source
files; tracked diff +555/-197, excluding new files.

## Completed functionality

### Application foundations

- Expo and React Native application.
- TypeScript.
- Expo Router navigation.
- Welcome screen.
- Existing match voting prototype.
- Light and dark appearance.
- Reusable theme system.
- British and American English localisation foundations.

### Club management

- Club registration.
- Club dashboard.
- Club selection.
- Club branding and colours.
- Club logo upload, preview and removal.
- Team registration within clubs.
- Active and archived team lists.
- Team restoration.

### Team management

- Individual team dashboard.
- Active team selection.
- Team settings.
- Team name and age-group editing.
- Permanent team identifier.
- Fixed team joining code.
- Joining code clipboard functionality.
- Team archiving and restoration.
- Live squad counts.

### Player management

- Player registration.
- Squad management.
- Name and shirt-number searching.
- Position filters.
- Active and archived squad views.
- Individual player profiles.
- Player detail editing.
- Player photograph management.
- Reusable PlayerAvatar component.
- Player registration success screen.
- Permanent registration number copying.
- Registration number searching.

Player membership archiving and restoration are not
yet implemented, despite archived views being present.

### Global player identity

- Separate PlayerIdentity and PlayerMembership types.
- TeamPlayer combined display type.
- Separate identity and membership generation functions.
- Unique public player registration number generation.
- Registration number normalisation and validation.
- Potential duplicate detection utility.
- Registration number lookup utility.
- Separate identity and membership update functions.
- PlayerContext migrated to separate state collections.
- Shared player identity across multiple teams.
- Team-specific shirt numbers and positions.
- Shared personal details and photographs.
- Unique player counts across a club.
- Registration numbers displayed on profiles,
  registration success screens and squad lists.

Duplicate detection and existing-player linking
are not yet integrated into the registration interface.

### Development demo mode

- One-click Launch Demo Club.
- MatchVote FC.
- Rockets: Under 13s.
- Titans: Under 10s.
- Eagles: Open Age.
- 33 unique fictional player identities.
- 34 active team memberships.
- Rockets: 12 memberships.
- Titans: 11 memberships.
- Eagles: 11 memberships.
- Duplicate-name test players.
- One shared player across Rockets and Titans.
- Deterministic demo registration numbers.

Shared player:
Oliver Smith
Registration number: MVP-DMAAAN
Rockets shirt number: 12
Titans shirt number: 1

All 14 final demo registration tests were confirmed
by the project owner.

## EXACT NEXT STEP

Step 21.7.7A.4.4

Edit Player Screen Registration Numbers.

Review the current complete file:

src/app/edit-player.tsx

Replace any user-facing internal player reference
with the permanent registrationNumber property.

Preserve internal IDs for navigation and record updates.

Do not assume the current file contents.
Request the latest file before supplying replacements.

After completing this step, verify the registration
number throughout all relevant player screens.

## Known limitations and outstanding issues

- No Supabase integration yet.
- No real authentication or authorisation.
- Application data is held in temporary React state.
- Full browser refresh resets temporary records.
- Demo mode is for fictional development data only.
- Player ownership and guardian verification are planned.
- Managers can currently edit shared identity details
  in the prototype; production permissions must restrict this.
- Duplicate detection is not yet connected to the UI.
- Existing-player membership requests are implemented in the fictional prototype.
- Some localisation and theme conversions remain incomplete.
- Browser/header back navigation may bypass unsaved-change
  confirmation on some forms.
- Recheck PlayerAvatar integration in player-profile.tsx:
  a previously reviewed version still used initials.
- Three moderate npm audit findings were reported after
  installing expo-localization. Review separately.
  Do not run npm audit fix --force without investigation.

## End-of-session procedure

1. Save all files.
2. Run npx tsc --noEmit.
3. Test the functionality changed during the session.
4. Update this progress document.
5. Update ROADMAP.md and DECISIONS.md where necessary.
6. Run git status.
7. Stage and commit the intended changes.
8. Push the current branch to GitHub.
9. Confirm a clean working tree.
10. Record the latest verified source-code checkpoint.

## 14–20 December 2026 checkpoint

- Completed 21.7.7A.4.4–4.5 registration-number integration.
- Completed 21.7.7A.5 functional prototype: new/existing selection, lookup,
  membership eligibility, optional shirt/position, pending submission and feedback.
- Revised approval authority from club to authorised player account.
- Added demo accounts, active-link permission helpers, account portal, linked
  players, active memberships, incoming counts and acceptance/decline.
- Added outgoing tracking, origin, withdrawal, confirmation and resubmission.
- Owner confirmed all nine R11.6 and all nine R12 interface checks passed.
- Harry Wilson MVP-DMAAAP: Titans retained, Rockets request withdrawn,
  resubmitted and accepted. Oliver Smith MVP-DMAAAN: Rockets and Titans
  retained; Eagles request declined and resubmission blocked.
- Direct context permission tests and multi-club isolation not yet verified.

Next: install updated docs, commit/push and verify clean tree. Then review
MVP release scope and remaining integration gaps before choosing the next
implementation step. No deployment has been performed.
