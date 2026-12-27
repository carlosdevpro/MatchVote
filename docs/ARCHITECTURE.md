# PBA — Technical Architecture

Last updated: 21 December 2026

<!-- matchvote-checkpoint-2026-12-21 -->
## Current architecture — 21 December 2026
Provider hierarchy now includes FixtureProvider, TeamEventProvider and LiveMatchProvider between PlayerProvider and AppThemeProvider. Fixture and calendar contexts maintain team/season-scoped records and availability. LiveMatchContext and lib/liveMatches.ts, matchEvents.ts, matchVoting.ts and matchStatistics.ts implement match lifecycle, events, awards and derived statistics. Matchday squad snapshots preserve membership identity; TeamPlayer is flat (id is permanent identity, membershipId is membership). Screens include fixtures, player-fixtures, matchday-squad, live-match, voting-leaderboard, team-statistics, season-awards and season-award-voting. Season award voting is currently in memory. All client checks are prototype checks only. Planned Supabase design must enforce server-side role and ownership checks, unique vote constraints, transactional match/award updates, private storage, audit history, server-authoritative deadlines where applicable, and realtime authorised subscriptions. Design reconnect and offline event handling before pitch-side beta. No schema or hosting has yet been deployed.

---

Earlier documentation retained below for historical reference; current checkpoint above takes precedence.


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

## Supabase database foundation — 22 December 2026

The backend foundation consists of 27 public tables:

- profiles
- clubs, teams, club_staff, team_staff
- player_identities
- player_memberships, player_account_links
- team_staff_requests, player_membership_requests,
  player_link_requests
- fixtures, team_events, fixture_availability,
  event_availability
- live_matches, match_squad_players, match_periods,
  match_events
- match_voting_sessions, match_voting_candidates,
  match_votes
- season_voting_sessions, season_voting_candidates,
  season_votes
- season_awards, season_award_winners

All 27 tables have Row Level Security enabled.
Application access is restricted by default.
Profile policies permit users to read and update
their own permitted profile fields.

The eight migrations were applied manually through
the Supabase SQL Editor and saved locally.
Automated migration deployment is not yet configured.

The existing prototype remains in-memory.
Backend integration will proceed incrementally.

---
## 22 December 2026 - Authentication architecture

Supabase Authentication is integrated through AuthContext.

New files:
- src/context/AuthContext.tsx
- src/components/AuthScreen.tsx
- src/app/register.tsx
- src/app/sign-in.tsx
- src/app/my-account.tsx
- src/app/forgot-password.tsx
- src/app/reset-password.tsx

Root layout includes AuthProvider.

The welcome screen redirects authenticated users to My Account.

Automatic database profile creation is implemented through:
supabase/migrations/20261222000900_create_auth_profiles.sql

Real authenticated accounts remain separate from demonstration
accounts and existing prototype team management contexts.

Password recovery currently uses a localhost redirect and
requires further runtime testing.

## Architecture update - 23 December 2026

Player invitations use Supabase Edge Functions, Resend,
email verification codes and authorised development accounts.
Registration approval and permanent identity verification
are separate operations.

Manage Players uses dedicated internal navigation views
while retaining existing permission checks and modal actions.
Transitions respect reduced-motion accessibility preferences.

Development email delivery uses a controlled test inbox.
Production email delivery and hosted invitation links remain
outstanding.

## Identity verification architecture — 27 December 2026

PBA uses dedicated administrator accounts with TOTP MFA,
account separation and historical conflict-of-interest protection.

Private evidence storage:
- Bucket: pba-identity-evidence
- Metadata: public.pba_identity_evidence
- Audit: public.pba_identity_evidence_audit
- Edge Function: identity-evidence
- Applicant route: src/app/identity-verification.tsx
- Administrator component: src/components/AdminPortal.tsx

Applicants retrieve their own pending verification applications.
The Edge Function authorises uploads, checks file size and
signature, transfers files into private storage and records
quarantine status and audit events.

Migration 099 grants required service-role table permissions.
Ordinary accounts retain no direct evidence-table access.

Development uploads are restricted to an explicitly allowlisted
test account. Real identity documents are not permitted.
