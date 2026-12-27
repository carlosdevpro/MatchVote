# PBA — Project Overview

Last updated: 21 December 2026
Project owner: Carlos Wood

<!-- matchvote-checkpoint-2026-12-21 -->
## Current product scope — 21 December 2026
The prototype now includes club/team/player management, fixtures, calendar, availability, matchday squad, live match reporting, dual match awards, voting leaderboard, statistics and season awards. Matchday selection does not distinguish starters or substitutes. Season awards include automatic statistical awards, Players' Player live voting, Manager's Player, Most Improved and custom manager-selected awards. Presentation and certificates remain planned. Expo Go mobile launch confirmed by owner. Immediate goal is a secure private beta with shared persistent data, not additional features. Supabase is planned; hosting and release arrangements remain to be decided. Fictional data only until real authentication, verified guardian authority, server permissions and privacy safeguards are in place.

---

Earlier documentation retained below for historical reference; current checkpoint above takes precedence.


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

## Current project position — 22 December 2026

PBA — Play. Believe. Achieve.
Every performance counts.

PBA is transitioning from a functional sports management
prototype into a persistent cloud-backed application.

The initial Supabase database foundation is established,
with 27 tables and RLS enabled throughout.

The public experience remains team-first.
Football is the initial sport, with future multi-sport support.

The next milestone is genuine account registration,
followed by secure permanent team and player management.

The application is not yet ready for real youth player data
or public production use.

---
## 22 December 2026 - Project milestone

PBA has successfully created its first genuine authenticated
user account backed by Supabase.

Registration, email confirmation, sign-in, sign-out and
database profile retrieval are operational.

The existing football management prototype remains separate
from permanent authenticated accounts.

The next major milestone is secure permanent team creation
and authorised team membership.

## Current development position - 23 December 2026

PBA - Play. Believe. Achieve.

Permanent team and player registration functionality is
being developed and tested using fictional player data.
Secure invitations and manager registration approval are
implemented. Independent identity verification and remaining
notification workflows are the next priorities.

Not yet ready for real youth player data or external release.

## Project update — 27 December 2026

Product name: PBA — Play. Believe. Achieve.
Legacy MatchVote repository and directory names remain unchanged.

PBA is developing permanent player identities, team memberships,
family participation, independent identity verification,
season management and lifetime performance history.

Manual identity verification is the initial approach.
Automated verification is a potential future enhancement.

The first fictional identity evidence upload has succeeded.
The administrator review dashboard is the next visible milestone.

The application remains a development prototype and is not
ready to process real identity documents or external youth users.
