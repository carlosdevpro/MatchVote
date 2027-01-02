# PBA — authoritative recovery checkpoint 47F.5D.4 (2 January 2027)

This section supersedes conflicting earlier checkpoint statements below. The entire previous document is retained verbatim for history; do not treat its old next steps or status as current. Recovery documentation prepared at RC.5; installation, verification and Git approval remain pending.

- Product PBA; repository MatchVote, `/Users/devcarlos/Development/MatchVote`, branch `feature/global-player-identity`. Last observed HEAD and origin `dd6fdda`; working change `src/components/PermanentMatchReport.tsx` (47F.0), preserved in source archive.
- Database development through 47F.5D.4 installed; previously reported tests: independent timing 137/137, permanent closure 37/37, scheduler 24/24; total 198/198. These are historical results, not reruns during recovery.
- Next development stage: 47F.5E full integration tests, on hold until recovery sign-off. Database installation is not equivalent to app integration.
- SQL in chat for Supabase SQL Editor; app replacements as ZIP with exact paths and timestamped backups. No manual individual code edits, no `supabase db push`, no commit or push without explicit agreement. Verify TypeScript and ESLint before sign-off. Do not repeat completed stages or assume unverified definitions.

## Schema delta (47E.2 to 47F.5D.4)

New tables `public.matchday_timings` and `public.matchday_timing_history`; changed `match_voting_sessions`; added pg_cron extension. Independent timing configuration, adjustment, rescheduling, cancellation and live synchronisation; permanent closure, award publication and finalisation; strict server-side vote deadline. Timing history and submitted votes protected by triggers. Exact new and modified function declarations from exported SQL follow (not installation SQL).

### New functions

```sql
"public"."pba_audit_matchday_timings"() RETURNS "trigger"
"public"."pba_check_match_publication_complete"() RETURNS "trigger"
"public"."pba_check_permanent_award_complete"() RETURNS "trigger"
"public"."pba_close_match_voting_internal"("p_match_id" "uuid", "p_closure_mode" "text", "p_closed_by" "uuid" DEFAULT NULL::"uuid") RETURNS "jsonb"
"public"."pba_freeze_closed_voting_result"() RETURNS "trigger"
"public"."pba_get_match_awards"("p_match_id" "uuid") RETURNS "jsonb"
"public"."pba_get_matchday_windows"("p_match_id" "uuid") RETURNS "jsonb"
"public"."pba_guard_configured_matchday_fixture"() RETURNS "trigger"
"public"."pba_guard_finalised_match"() RETURNS "trigger"
"public"."pba_guard_match_award_publication"() RETURNS "trigger"
"public"."pba_guard_match_vote_deadline"() RETURNS "trigger"
"public"."pba_guard_matchday_timing_history"() RETURNS "trigger"
"public"."pba_guard_permanent_match_award"() RETURNS "trigger"
"public"."pba_guard_submitted_match_vote"() RETURNS "trigger"
"public"."pba_manager_adjust_matchday_timings"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_action" "text", "p_expected_timing_version" integer, "p_extension_seconds" integer DEFAULT NULL::integer) RETURNS "jsonb"
"public"."pba_manager_cancel_matchday"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_action" "text", "p_expected_timing_version" integer) RETURNS "jsonb"
"public"."pba_manager_configure_matchday_timings"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_scheduled_kickoff_at" timestamp with time zone, "p_minutes_per_half" integer, "p_half_time_minutes" integer, "p_expected_match_updated_at" timestamp with time zone, "p_expected_timing_version" integer DEFAULT NULL::integer) RETURNS "jsonb"
"public"."pba_manager_finalise_match"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_expected_match_updated_at" timestamp with time zone) RETURNS "jsonb"
"public"."pba_manager_reschedule_matchday"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_new_kickoff_at" timestamp with time zone, "p_new_meeting_at" timestamp with time zone, "p_expected_timing_version" integer) RETURNS "jsonb"
"public"."pba_process_matchday_voting"() RETURNS "jsonb"
"public"."pba_sync_live_matchday_timings"() RETURNS "trigger"
```

### Changed existing functions

```sql
"public"."pba_get_supporter_matchday_status"("p_match_id" "uuid") RETURNS "jsonb"
"public"."pba_manager_close_match_voting"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_expected_match_updated_at" timestamp with time zone) RETURNS "jsonb"
"public"."pba_manager_select_match_award"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_membership_id" "uuid", "p_expected_match_updated_at" timestamp with time zone) RETURNS "jsonb"
"public"."pba_refresh_match_voting_status"("p_match_id" "uuid") RETURNS "jsonb"
"public"."pba_submit_match_vote"("p_match_id" "uuid", "p_candidate_membership_id" "uuid") RETURNS "jsonb"
"public"."pba_verify_match_attendance"("p_match_id" "uuid", "p_latitude" double precision, "p_longitude" double precision, "p_accuracy_metres" double precision, "p_location_captured_at" timestamp with time zone) RETURNS "jsonb"
```

### Added trigger declarations

```sql
CREATE OR REPLACE TRIGGER "pba_00_guard_match_vote_deadline" BEFORE INSERT ON "public"."match_votes" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_match_vote_deadline"();
CREATE OR REPLACE TRIGGER "pba_audit_matchday_timings" BEFORE INSERT OR DELETE OR UPDATE ON "public"."matchday_timings" FOR EACH ROW EXECUTE FUNCTION "public"."pba_audit_matchday_timings"();
CREATE CONSTRAINT TRIGGER "pba_check_match_publication_complete" AFTER UPDATE ON "public"."match_voting_sessions" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((("old"."status" IS DISTINCT FROM "new"."status") AND ("new"."status" = 'published'::"text"))) EXECUTE FUNCTION "public"."pba_check_match_publication_complete"();
CREATE CONSTRAINT TRIGGER "pba_check_permanent_award_complete" AFTER INSERT ON "public"."match_award_winners" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "public"."pba_check_permanent_award_complete"();
CREATE OR REPLACE TRIGGER "pba_freeze_closed_voting_result" BEFORE INSERT OR DELETE OR UPDATE ON "public"."match_voting_sessions" FOR EACH ROW EXECUTE FUNCTION "public"."pba_freeze_closed_voting_result"();
CREATE OR REPLACE TRIGGER "pba_guard_configured_matchday_fixture" BEFORE UPDATE ON "public"."fixtures" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_configured_matchday_fixture"();
CREATE OR REPLACE TRIGGER "pba_guard_finalised_match" BEFORE INSERT OR DELETE OR UPDATE ON "public"."live_matches" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_finalised_match"();
CREATE OR REPLACE TRIGGER "pba_guard_match_award_publication" BEFORE UPDATE ON "public"."match_voting_sessions" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_match_award_publication"();
CREATE OR REPLACE TRIGGER "pba_guard_matchday_timing_history" BEFORE DELETE OR UPDATE ON "public"."matchday_timing_history" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_matchday_timing_history"();
CREATE OR REPLACE TRIGGER "pba_guard_permanent_match_award" BEFORE INSERT OR DELETE OR UPDATE ON "public"."match_award_winners" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_permanent_match_award"();
CREATE OR REPLACE TRIGGER "pba_guard_submitted_match_vote" BEFORE INSERT OR DELETE OR UPDATE ON "public"."match_votes" FOR EACH ROW EXECUTE FUNCTION "public"."pba_guard_submitted_match_vote"();
CREATE OR REPLACE TRIGGER "pba_sync_live_matchday_timings" AFTER UPDATE ON "public"."live_matches" FOR EACH ROW EXECUTE FUNCTION "public"."pba_sync_live_matchday_timings"();
```

### New function access declarations

```sql
REVOKE ALL ON FUNCTION "public"."pba_audit_matchday_timings"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_check_match_publication_complete"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_check_permanent_award_complete"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_close_match_voting_internal"("p_match_id" "uuid", "p_closure_mode" "text", "p_closed_by" "uuid") FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_freeze_closed_voting_result"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_get_match_awards"("p_match_id" "uuid") FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_get_matchday_windows"("p_match_id" "uuid") FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_configured_matchday_fixture"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_finalised_match"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_match_award_publication"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_match_vote_deadline"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_matchday_timing_history"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_permanent_match_award"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_guard_submitted_match_vote"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_manager_adjust_matchday_timings"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_action" "text", "p_expected_timing_version" integer, "p_extension_seconds" integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_manager_cancel_matchday"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_action" "text", "p_expected_timing_version" integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_manager_configure_matchday_timings"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_scheduled_kickoff_at" timestamp with time zone, "p_minutes_per_half" integer, "p_half_time_minutes" integer, "p_expected_match_updated_at" timestamp with time zone, "p_expected_timing_version" integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_manager_finalise_match"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_expected_match_updated_at" timestamp with time zone) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_manager_reschedule_matchday"("p_team_id" "uuid", "p_fixture_id" "uuid", "p_new_kickoff_at" timestamp with time zone, "p_new_meeting_at" timestamp with time zone, "p_expected_timing_version" integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_process_matchday_voting"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."pba_sync_live_matchday_timings"() FROM PUBLIC;
```

```sql
CREATE TABLE IF NOT EXISTS "public"."matchday_timings" (
    "match_id" "uuid" NOT NULL,
    "timing_mode" "text" DEFAULT 'scheduled'::"text" NOT NULL,
    "timing_status" "text" DEFAULT 'scheduled'::"text" NOT NULL,
    "original_kickoff_at" timestamp with time zone NOT NULL,
    "scheduled_kickoff_at" timestamp with time zone NOT NULL,
    "minutes_per_half" integer NOT NULL,
    "half_time_minutes" integer DEFAULT 10 NOT NULL,
    "additional_seconds" integer DEFAULT 0 NOT NULL,
    "scheduled_finish_at" timestamp with time zone NOT NULL,
    "actual_kickoff_at" timestamp with time zone,
    "actual_finish_at" timestamp with time zone,
    "suspended_at" timestamp with time zone,
    "configured_by" "uuid",
    "updated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL,
    "timing_version" integer DEFAULT 1 NOT NULL,
    CONSTRAINT "pba_matchday_actual_finish_check" CHECK ((("actual_finish_at" IS NULL) OR (("actual_kickoff_at" IS NOT NULL) AND ("actual_finish_at" >= "actual_kickoff_at")))),
    CONSTRAINT "pba_matchday_additional_seconds_check" CHECK (("additional_seconds" >= 0)),
    CONSTRAINT "pba_matchday_finished_check" CHECK ((("timing_status" <> 'finished'::"text") OR ("actual_finish_at" IS NOT NULL))),
    CONSTRAINT "pba_matchday_half_duration_check" CHECK ((("minutes_per_half" >= 5) AND ("minutes_per_half" <= 90))),
    CONSTRAINT "pba_matchday_interval_check" CHECK ((("half_time_minutes" >= 0) AND ("half_time_minutes" <= 60))),
    CONSTRAINT "pba_matchday_scheduled_finish_check" CHECK (("scheduled_finish_at" = ("scheduled_kickoff_at" + "make_interval"("mins" => (("minutes_per_half" * 2) + "half_time_minutes"), "secs" => ("additional_seconds")::double precision)))),
    CONSTRAINT "pba_matchday_suspension_check" CHECK (((("timing_status" = 'suspended'::"text") AND ("suspended_at" IS NOT NULL)) OR (("timing_status" <> 'suspended'::"text") AND ("suspended_at" IS NULL)))),
    CONSTRAINT "pba_matchday_timing_mode_check" CHECK (("timing_mode" = ANY (ARRAY['scheduled'::"text", 'live'::"text"]))),
    CONSTRAINT "pba_matchday_timing_status_check" CHECK (("timing_status" = ANY (ARRAY['scheduled'::"text", 'in_progress'::"text", 'suspended'::"text", 'finished'::"text", 'postponed'::"text", 'abandoned'::"text"]))),
    CONSTRAINT "pba_matchday_version_check" CHECK (("timing_version" >= 1))
);
```

```sql
CREATE TABLE IF NOT EXISTS "public"."matchday_timing_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "match_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "reason" "text",
    "previous_timings" "jsonb",
    "revised_timings" "jsonb" NOT NULL,
    "changed_by" "uuid",
    "timing_version" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL,
    CONSTRAINT "pba_matchday_history_action_check" CHECK (("action" = ANY (ARRAY['configure'::"text", 'adjust_kickoff'::"text", 'adjust_duration'::"text", 'adjust_interval'::"text", 'extend_match'::"text", 'start'::"text", 'switch_live'::"text", 'switch_scheduled'::"text", 'suspend'::"text", 'resume'::"text", 'finish'::"text", 'postpone'::"text", 'reschedule'::"text", 'abandon'::"text"]))),
    CONSTRAINT "pba_matchday_history_previous_check" CHECK ((("previous_timings" IS NULL) OR ("jsonb_typeof"("previous_timings") = 'object'::"text"))),
    CONSTRAINT "pba_matchday_history_reason_check" CHECK ((("reason" IS NULL) OR (("char_length"("reason") >= 1) AND ("char_length"("reason") <= 500)))),
    CONSTRAINT "pba_matchday_history_revised_check" CHECK (("jsonb_typeof"("revised_timings") = 'object'::"text")),
    CONSTRAINT "pba_matchday_history_version_check" CHECK (("timing_version" >= 1))
);
```

```sql
CREATE TABLE IF NOT EXISTS "public"."match_voting_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "match_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'waiting'::"text" NOT NULL,
    "opened_at" timestamp with time zone,
    "closed_at" timestamp with time zone,
    "published_at" timestamp with time zone,
    "opened_by" "uuid",
    "closed_by" "uuid",
    "published_by" "uuid",
    "manager_award_membership_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "voting_outcome" "text",
    "total_valid_votes" integer,
    "closed_result_snapshot" "jsonb",
    CONSTRAINT "match_voting_sessions_check" CHECK ((("status" <> 'published'::"text") OR (("published_at" IS NOT NULL) AND ("closed_at" IS NOT NULL) AND ("manager_award_membership_id" IS NOT NULL)))),
    CONSTRAINT "match_voting_sessions_outcome_check" CHECK ((("voting_outcome" IS NULL) OR ("voting_outcome" = ANY (ARRAY['single_winner'::"text", 'joint_winners'::"text", 'no_votes'::"text"])))),
    CONSTRAINT "match_voting_sessions_status_check" CHECK (("status" = ANY (ARRAY['waiting'::"text", 'open'::"text", 'closed'::"text", 'published'::"text", 'cancelled'::"text"]))),
    CONSTRAINT "match_voting_sessions_vote_count_check" CHECK ((("total_valid_votes" IS NULL) OR ("total_valid_votes" >= 0))),
    CONSTRAINT "pba_closed_result_snapshot_required" CHECK (((("status" = ANY (ARRAY['closed'::"text", 'published'::"text"])) AND ("closed_result_snapshot" IS NOT NULL)) OR (("status" <> ALL (ARRAY['closed'::"text", 'published'::"text"])) AND ("closed_result_snapshot" IS NULL))))
);
```

## Application and migration boundary

Stage 47F.0 report replacement is present in working source. New timing/finalisation/award RPC wiring is deferred to 47H. Local migrations do not fully represent the live schema; scheduler, finalisation and timing window functions require reconciliation.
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
## Open verification and recovery limitations

- Full integration, effective authenticated-role permissions, concurrency and end-to-end app testing remain outstanding. No fresh TypeScript/ESLint checks performed in recovery. Earlier terminal showed checks without displayed errors after 47F.0 replacement.
- Live database changes are not fully represented by local migrations; do not replay or push migrations until reconciled. Schema exports are not full data/auth/storage/role or disaster recovery backups.
- Scheduler success means cron command completed; JSON failure raises WARNING, not an exception. Internal processing success, sustained workload performance and deadline boundary races still need integration verification.
- No application/database changes made during recovery; no Git commit or push authorised by this document. Review and approve separately.

---

# Historical document (retained verbatim)

# PBA — Current checkpoint (2 January 2027)

Product name: PBA. Repository remains MatchVote. This current section supersedes conflicting historical material below. Historical material is retained for traceability, not as current implementation instructions.

Current stack: Expo SDK 58, React Native, TypeScript, Expo Router, Supabase remote PostgreSQL/Auth/RLS. Permanent player identities separate from memberships and account links. Core tables: player_identities, player_memberships, player_account_links, teams, team_staff, team_supporters, fixtures, team_events, team_venues, live_matches, match_squad_players, match_periods, match_events, match_voting_sessions, match_voting_candidates, match_voting_geofences, match_voting_attendance, match_votes, match_award_winners. Match reporting supports live and manual modes. Full time completes fixture but finalisation is separate. Voting RPCs are currently private pending app integration; SECURITY DEFINER with empty search path and explicit authorisation. Relevant UI: src/app/matchday-squad.tsx, src/components/PermanentMatchReport.tsx, PermanentFootballOperations.tsx, PermanentTeamVenues.tsx, ChildFootball.tsx. Verify actual schemas and function definitions before migrations; this is not a schema dump.


## Stage 47 database implementation inventory (conversation-derived; verify live definitions)
All voting tables have RLS and no direct client grants. SECURITY DEFINER RPCs use empty search_path. Voting RPC access remains disabled pending integration.
- team_supporters: unique team/user, active/unfollowed, timestamps; follow by joining code, idempotent unfollow/list.
- match_voting_sessions: unique match, waiting/open/closed/published/cancelled; manager selection, opened/closed/published metadata, outcome and total_valid_votes.
- match_voting_candidates: session/membership key, references match squad snapshot.
- match_votes: unique session/voter, candidate FK, voter nullable on account deletion; anonymous ballots retain tally.
- match_voting_geofences: session key, coordinates, radius 8047m, test flag, configuration metadata.
- match_voting_attendance: unique session/voter, distance, accuracy, verification time; no raw supporter coordinates stored.
- match_award_winners: unique match/membership/type, one manager award per match; PBA votes positive, manager votes null; candidate and squad FKs.
- live_matches: finalisation_status pending/finalised, finalised_at/by; completed prerequisite.

### RPC contracts (parameter names/signatures to verify before implementation)
| RPC | Purpose / important behaviour |
|---|---|
| pba_follow_team(text) | Active team code, verified profile presence, nonadmin, idempotent follow |
| pba_unfollow_team(uuid) | Own follow only, idempotent |
| pba_get_my_followed_teams() | Own active follows |
| pba_match_supporter_eligibility(uuid) | Verified email, active follow, excludes admin, manager and own-team players |
| pba_staff_prepare_match_voting(uuid,uuid,double precision,double precision,timestamptz,boolean) | Active staff, confirmed squad, optimistic version, candidates/geofence, pre-kickoff only |
| pba_refresh_match_voting_status(uuid) | Locks match/session; opens final period at <=600 normal seconds remaining or completed live match; never reopens |
| pba_distance_metres(double precision,double precision,double precision,double precision) | Haversine, validates bounds |
| pba_verify_match_attendance(uuid,double precision,double precision,double precision,timestamptz) | Live attendance, conservative distance + accuracy, idempotent |
| pba_get_supporter_matchday_status(uuid) | Own attendance/vote and availability; no totals |
| pba_get_match_voting_candidates(uuid) | Eligible verified supporter while open; nonremoved squad snapshots |
| pba_submit_match_vote(uuid,uuid) | One ballot, same-choice retry receipt, different choice rejected |
| pba_manager_select_match_award(uuid,uuid,uuid,timestamptz) | Manager only, completed match, pending finalisation, candidate selection/change; same-choice retry |
| pba_manager_close_match_voting(uuid,uuid,timestamptz) | Manager only, completed match, open session; locks, validates candidates, counts all ballots, closes and stores outcome/total; no permanent awards |

Kickoff guard disabled until integration; squad invalidation trigger enabled. Match clock, report and schedule RPCs already used by app. Completed fixture sync trigger enabled. Match event eligibility replay prevents events after dismissal and invalid second yellows. Match clock version trigger advances updated_at monotonically. Current closure does not freeze winner IDs or prevent closed ballot mutation. Finalisation must address this before publication.

---

# Historical reference — 20 December 2026 (superseded where conflicting)

# MatchVote — Technical Architecture

Last updated: 20 December 2026

## Development environment

- MacBook Air.
- VS Code.
- Node.js and npm.
- Expo SDK 58 at the recorded checkpoint.
- React Native.
- TypeScript.
- Expo Router.
- Git and GitHub.
- Supabase planned for the backend.

Local repository:

~/Development/MatchVote

GitHub repository:

https://github.com/carlosdevpro/MatchVote

Start development server:

npx expo start --clear --port 8083

TypeScript verification:

npx tsc --noEmit

## Application structure

src/app/
    _layout.tsx
    index.tsx
    create-club.tsx
    club-dashboard.tsx
    club-settings.tsx
    create-team.tsx
    team-dashboard.tsx
    team-settings.tsx
    player-account.tsx
    membership-requests.tsx
    register-player.tsx
    manage-players.tsx
    player-profile.tsx
    edit-player.tsx
    player-photo.tsx
    voting.tsx

src/components/
    ActionButton.tsx
    ClubLogo.tsx
    PlayerAvatar.tsx
    ParticipationCard.tsx
    PlayerSelection.tsx

src/context/
    ClubContext.tsx
    PlayerAccountContext.tsx
    PlayerContext.tsx
    ThemeContext.tsx
    LocaleContext.tsx

src/hooks/
    useAppTheme.ts
    useLocale.ts

src/constants/
    appTheme.ts
    demoData.ts
    devDemoData.ts
    translations/en-GB.ts
    translations/en-US.ts

src/lib/
    clubs.ts
    teams.ts
    playerAccounts.ts
    players.ts
    voting.ts
    formatting.ts

src/types/
    index.ts

This is a reference map of known files, not an exhaustive
filesystem listing. Inspect current files before editing.

## Application state

ClubContext manages clubs, teams, active club selection,
active team selection and team management operations.

PlayerContext maintains separate collections of global
player identities and team memberships.

ThemeContext manages application appearance and club branding.

LocaleContext manages British and American English preferences.

Current state is in memory and is not permanently stored.

## Provider hierarchy

LocaleProvider
  ClubProvider
    PlayerAccountProvider
      PlayerProvider
        AppThemeProvider
          AppNavigation

## Global player identity model

PlayerIdentity contains:

- id
- registrationNumber
- firstName
- lastName
- dateOfBirth
- photoUri
- createdAt
- createdBy

PlayerMembership contains:

- id
- playerId
- teamId
- season
- shirtNumber
- preferredPosition
- status
- origin (direct or request)
- joinedAt
- leftAt
- createdAt
- createdBy

Membership statuses:

- pending
- active
- archived
- rejected
- withdrawn

TeamPlayer combines a PlayerIdentity with the relevant
PlayerMembership for display within a team.

Legacy Player types and helper functions still exist
during the migration. Do not remove without checking
all references.

## Data relationships

Club -> multiple Teams

Team -> multiple PlayerMemberships

PlayerIdentity -> multiple PlayerMemberships

PlayerMembership -> one PlayerIdentity and one Team

A membership is specific to a team and season.

The same player can belong to multiple teams and clubs.

Prevent duplicate blocking membership records for the same
player, team and season. Withdrawn history is excluded from
this restriction; a fresh request has a new membership ID.

Archiving a membership must not delete the global
player identity or affect other memberships.

## Identifiers

Club ID:
Permanent internal club reference.

Team ID:
Permanent internal team reference.

Team joining code:
Six-character code used to request membership.

Player internal ID:
Development PID identifier.
Future database-generated UUID.

Player registration number:
MVP-K7R4X9 format.

Membership ID:
Independent MVM development identifier.
Future database-generated UUID.

The public registration number must not replace
internal IDs used for database relationships or navigation.

## Registration number rules

Prefix: MVP-
Code length: six characters
Alphabet: ABCDEFGHJKLMNPQRSTUVWXYZ23456789
Total possible combinations: 1,073,741,824

Accept lowercase and uppercase input.
Accept input with or without the MVP prefix.
Normalise unnecessary whitespace.
Exclude O, I, 0 and 1.

Development generation uses Math.random and checks
existing identities for collisions.

Production generation must use server-side logic and
database uniqueness constraints.

Registration numbers are identifiers, not passwords
or authentication credentials.

## Theme architecture

Use appTheme.ts and useAppTheme.

Support light and dark appearance.
Support independent club branding.
Use reusable spacing, typography and radius tokens.
Use ActionButton for consistent application buttons.

Do not overwrite the separate original theme.ts file.

## Localisation

British English and American English foundations exist.

Examples:
Football / Soccer
Manager / Coach
Squad / Roster
Shirt Number / Jersey Number
Match / Game

Device locale and manual preference are supported.

Remaining screens require localisation integration.
Language preference must not determine country of residence.

## Future Supabase architecture

Planned entities include:

- User profiles
- Clubs
- Club memberships
- Teams
- Team memberships
- Player identities
- Player memberships
- Player account links
- Player claim requests
- Player membership requests
- Audit records
- Seasons
- Fixtures
- Match events
- Votes
- Awards
- Notifications

These are proposed entities, not implemented tables.

Use database migrations, unique constraints and
Row Level Security.

Do not expose a global directory of youth players.

Photographs must use appropriately protected storage.

Production access must be enforced on the server,
not merely hidden in the user interface.

## Statistics architecture

Record match events against the relevant player,
team, fixture and season.

Maintain team-specific statistics.

Allow combined statistics across authorised memberships.

Avoid double counting shared players or match records.

Preserve historical records when memberships end.

Separate statistics by sport where appropriate.

## Development account ownership and request lifecycle

PlayerAccount contains id, firstName, lastName and createdAt.
PlayerAccountLink contains id, accountId, playerId, relationship
(self, parent, guardian), status (pending, active, revoked) and createdAt.
PlayerAccountContext selects fictional accounts; playerAccounts.ts checks
account existence, identity existence and active authorised links.

Club Administration initiates pending existing-player requests and may
withdraw its selected team's pending requests for the current season.
The Parent / Player Account portal shows linked identities, active
memberships and incoming pending requests. Only an active authorised
account link permits acceptance or decline in PlayerContext. Acceptance
sets active and joinedAt; decline sets rejected. Withdrawal sets withdrawn
and preserves the record. Other memberships remain unchanged.
Outgoing tracking filters all, pending, accepted, declined and withdrawn.
Origin distinguishes direct registration from requests.

These are client-side prototype checks, not authentication or server
authorisation. Exclusive account mode, cross-club isolation, direct
permission tests, age eligibility and full audit timestamps remain open.
New-player direct registration and club editing of global identity still
need reconciliation with ownership requirements. Notifications are in-app
counts, not push notifications.
