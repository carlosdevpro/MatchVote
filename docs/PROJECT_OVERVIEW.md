# PBA — authoritative recovery checkpoint 47F.5D.4 (2 January 2027)

This section supersedes conflicting earlier checkpoint statements below. The entire previous document is retained verbatim for history; do not treat its old next steps or status as current. Recovery documentation prepared at RC.5; installation, verification and Git approval remain pending.

- Product PBA; repository MatchVote, `/Users/devcarlos/Development/MatchVote`, branch `feature/global-player-identity`. Last observed HEAD and origin `dd6fdda`; working change `src/components/PermanentMatchReport.tsx` (47F.0), preserved in source archive.
- Database development through 47F.5D.4 installed; previously reported tests: independent timing 137/137, permanent closure 37/37, scheduler 24/24; total 198/198. These are historical results, not reruns during recovery.
- Next development stage: 47F.5E full integration tests, on hold until recovery sign-off. Database installation is not equivalent to app integration.
- SQL in chat for Supabase SQL Editor; app replacements as ZIP with exact paths and timestamped backups. No manual individual code edits, no `supabase db push`, no commit or push without explicit agreement. Verify TypeScript and ESLint before sign-off. Do not repeat completed stages or assume unverified definitions.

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

Current database supports independent matchday timing, permanent voting closure and background scheduling; application integration is outstanding.
## Open verification and recovery limitations

- Full integration, effective authenticated-role permissions, concurrency and end-to-end app testing remain outstanding. No fresh TypeScript/ESLint checks performed in recovery. Earlier terminal showed checks without displayed errors after 47F.0 replacement.
- Live database changes are not fully represented by local migrations; do not replay or push migrations until reconciled. Schema exports are not full data/auth/storage/role or disaster recovery backups.
- Scheduler success means cron command completed; JSON failure raises WARNING, not an exception. Internal processing success, sustained workload performance and deadline boundary races still need integration verification.
- No application/database changes made during recovery; no Git commit or push authorised by this document. Review and approve separately.

---

# Historical document (retained verbatim)

# PBA — Current checkpoint (2 January 2027)

Product name: PBA. Repository remains MatchVote. This current section supersedes conflicting historical material below. Historical material is retained for traceability, not as current implementation instructions.

PBA is a sports management platform, football first, for clubs, teams, staff, players, guardians and supporters. Permanent player identity, independent registration and approved account links; separate seasonal team memberships. Supporters can follow multiple teams using joining codes, without needing a player relationship. Matchday reporting and supporter voting plus manager award; permanent statistics and awards planned. Personal account, sponsorship, subscriptions, payments and transparent team/club finances are future workstreams. Preserve child privacy and consent.


## Current product direction
PBA is a permanent player identity and grassroots football operations platform, not merely a voting app. Personal accounts can follow multiple teams and link authorised players independently of team membership. Football operations include venues, calendar, availability, confirmed matchday squads, live/manual reporting and completed fixtures. Voting and awards backend in development; not released. Future personal account areas include My Players, Teams, Calendar, Finances, Sponsorships, Awards, Notifications and Settings. Team finances should be transparent to connected members at aggregate level, while individual fees and banking details remain private.

---

# Historical reference — 20 December 2026 (superseded where conflicting)

# MatchVote — Project Overview

Last updated: 20 December 2026
Project owner: Carlos Wood

## Vision

MatchVote is a complete sports club and team management
platform, with match voting at its core.

The application is intended for both youth and adult sports.

Football is the first supported sport. The architecture
should allow additional sports to be introduced later.

## Target users

- Club administrators
- Team managers
- Assistant managers
- Coaches
- Players
- Parents and guardians
- Authorised supporters

Support all age groups from Under 5s through to Open Age
and Veterans, including male, female and mixed teams.

## Club and team management

- Register and manage clubs.
- Create multiple teams within a club.
- Support independent teams without a parent club.
- Allow independent teams to join a club later.
- Support multiple club administrators.
- Support multiple managers and assistants.
- Provide club branding, colours and logos.
- Maintain historical seasons and team records.
- Use permanent club and team identifiers.

## Player management

Each player has one permanent global MatchVote identity.

A player can belong to multiple teams and clubs without
requiring a new player identity.

Players or authorised parents and guardians should
ultimately own and control their player identity.

Managers must not automatically gain unrestricted access
to a player's personal information or other clubs.

## Match voting

- Parents' Player of the Match.
- Manager's Player of the Match.
- Configurable eligible voters for youth and adult teams.
- Managers manually open and close voting.
- Parents may vote for their own child.
- Support joint winners.
- Allow managers to publish both awards.
- Notify eligible members when voting opens.
- Private voting breakdown for authorised managers.
- Protect individual voting information and youth privacy.

## Future functionality

- Fixtures and calendars.
- Player availability.
- Team selection and lineups.
- Live scores and match events.
- Goal, half-time and full-time notifications.
- Goals, assists, appearances and clean sheets.
- Match and season statistics.
- Season awards.
- Historical player and team records.
- Multiple sports.
- Subscription and premium functionality.

## Commercial direction

Keep basic participation accessible to players and families.

Explore premium management and analytics features later.

No final subscription prices have been agreed.

Prioritise building a useful, reliable product before
introducing monetisation.

## Platforms

Develop and test the web application first.

Maintain compatibility with native mobile platforms.

Publish to the Apple App Store in a later phase.

## Current prototype — 20 December 2026

Fictional club administration and parent/player account portals support
existing-player membership requests, authorised account acceptance or
decline, club withdrawal and historical tracking. Multiple memberships
remain independent. The application is still in memory, without real
authentication, verified guardianship or persistent storage.

The owner wants to accelerate towards external testing. A private
fictional-data web demonstration is the proposed first release milestone;
real personal data must wait for secure backend and permissions.
