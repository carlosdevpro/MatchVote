# MatchVote — Technical Architecture

Last updated: 13 December 2026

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
- joinedAt
- leftAt
- createdAt
- createdBy

Membership statuses:

- pending
- active
- archived
- rejected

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

Prevent duplicate membership records for the same
player, team and season.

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
