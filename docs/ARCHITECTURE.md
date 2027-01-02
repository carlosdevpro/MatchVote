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
