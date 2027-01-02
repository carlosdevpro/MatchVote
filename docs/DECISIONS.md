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

## Current safeguards

Manager manual closure and award controls coexist with automatic deadline enforcement. Closed voting results and permanent awards are protected. Preserve historical eligibility rules below unless explicitly superseded.
## Open verification and recovery limitations

- Full integration, effective authenticated-role permissions, concurrency and end-to-end app testing remain outstanding. No fresh TypeScript/ESLint checks performed in recovery. Earlier terminal showed checks without displayed errors after 47F.0 replacement.
- Live database changes are not fully represented by local migrations; do not replay or push migrations until reconciled. Schema exports are not full data/auth/storage/role or disaster recovery backups.
- Scheduler success means cron command completed; JSON failure raises WARNING, not an exception. Internal processing success, sustained workload performance and deadline boundary races still need integration verification.
- No application/database changes made during recovery; no Git commit or push authorised by this document. Review and approve separately.

---

# Historical document (retained verbatim)

# PBA — Current checkpoint (2 January 2027)

Product name: PBA. Repository remains MatchVote. This current section supersedes conflicting historical material below. Historical material is retained for traceability, not as current implementation instructions.

Current voting rules supersede earlier parent-only/manual-opening proposals. All verified eligible followers may vote regardless of player relationship, including assistant managers and unrelated fans; manager and own-team players excluded. One vote per account per match. Attendance verified during live match within five miles (8047m); no new attendance after full time, existing verified supporters may vote until closure. Automatic opening at ten minutes normal time remaining, stays open through stoppage/full time until manager closes. Joint highest vote winners each receive full award; zero votes is valid. Manager award independent and mandatory before finalisation; manager can change selection before finalisation. Publish both awards together, no premature permanent awards. Hide totals before publication (implementation decision to review). Live and manual reporting both free; manual attendance timing unresolved. Notifications: kickoff eligible followers, voting opening verified eligible nonvoters, publication all followers; deduplicate. No continuous location history; client GPS spoofing remains a limitation. Future finances: shared team income/spending/balance visible to connected users, private individual fees and bank details, audited transactions.


## Current voting and reporting decisions
- All followers may vote regardless of player relationship; assistant managers eligible, managers and own-team players excluded. Verified email required by current implementation; name validation outstanding.
- One vote per eligible account, verified attendance during live match, may leave after verification. Radius five miles (8047m); implementation requires accuracy <=100m, capture within 60s and no more than 5s future, distance plus accuracy within radius. Client location spoofing remains possible.
- Voting opens automatically with ten minutes of normal time remaining, stays open through stoppage and full time until manager closes. No reopen. Manager award separate and mandatory for finalisation. Joint highest winners each receive full award; zero votes valid outcome. No individual totals or winner identities before publication under current implementation approach.
- Kickoff notification to eligible followers; voting-open notification only verified eligible nonvoters; late arrivals while open; publication notification all followers. No manager manual sends. Deduplicate notifications.
- Live and manual reporting free, same screen; manual has no clock, supports retrospective events without fake times. Manual attendance/voting unresolved; do not invent times. Full time distinct from finalisation.
- Permanent awards only at publication; statistics link membership to global identity. Remove duplicate bottom events and Full Time label in completed report when integrating awards.
- Child privacy review required before exposing full candidate names; test location flag restriction and rate limiting outstanding.

---

# Historical reference — 20 December 2026 (superseded where conflicting)

# MatchVote — Project Decisions

Last updated: 20 December 2026

This document records agreed product and technical decisions.

## D001 — Product scope

MatchVote is a complete sports club and team management
platform, with match voting at its core.

It is intended for youth and adult sports.

## D002 — Football first

Develop football functionality first.

Keep the architecture adaptable to additional sports.

## D003 — Global player identity

A player receives one permanent global identity.

Do not create a new identity merely because the player
joins another team, club or season.

## D004 — Player ownership

The player or authorised parent or guardian must
ultimately own and control the player identity.

Clubs may initiate registration but must not become
permanent owners of personal player information.

## D005 — Separate memberships

Store team-specific information separately from
the player's permanent personal information.

Shirt numbers, positions, membership status and
membership dates belong to the team membership.

## D006 — Permanent registration numbers

Use the format MVP-K7R4X9.

Six alphanumeric characters following the MVP prefix.

Exclude O, I, 0 and 1.

The registration number remains with the player
throughout their MatchVote history.

## D007 — Registration numbers are not credentials

Knowing a registration number must not automatically
grant access to private information or account ownership.

Existing-player linking must require appropriate approval.

## D008 — Duplicate player detection

Use first name, last name and date of birth to identify
potential duplicate identities.

New player registration should require date of birth
when the registration workflow is updated.

A matching name and date of birth is a warning,
not definitive proof of identity.

Do not automatically merge matching players.

Genuine identical names and dates of birth must be
supported through an appropriate verification process.

Email may support account claiming but is not a
permanent player identity.

## D009 — Membership approval

A team joining code initiates a membership request.

It does not automatically grant access.

Additional player memberships should require approval
from the appropriate authorised person.

## D010 — Fixed team joining codes

Team joining codes remain fixed under normal circumstances.

Emergency regeneration functionality may exist but
should be restricted to authorised administrators.

## D011 — Multiple teams and clubs

Players can belong to multiple teams and clubs.

Parents can manage multiple children under one account.

Club administrators and teams may have multiple
authorised management users.

## D012 — Archiving and history

Archive individual team memberships rather than
deleting the global player identity.

Preserve match statistics and historical records.

Archiving one membership must not affect another club.

## D013 — Voting

Support separate manager and member voting awards.

Parents may vote for their own child.

Support joint winners.

Managers control voting opening, closing and publication.

Voting eligibility should be configurable for adult
and youth teams.

## D014 — Privacy

Managers should only access information necessary
for their authorised team responsibilities.

Other clubs, private contact details and unrelated
player information must not be exposed.

Email control alone does not prove guardian authority.

## D015 — Development approach

Build and test incrementally.

Use fictional development data.

Do not introduce real personal information until
authentication, permissions and secure storage exist.

## D016 — Backend

Supabase is the planned backend.

Current in-memory state is a development prototype.

Database design and security remain to be implemented.

## D017 — Branding

Support club-specific colours and logos.

Support light and dark appearance.

Use reusable theme components.

## D018 — Localisation

Support British and American English.

Additional languages may be introduced later.

Keep regional terminology separate from core data.

## D019 — Git workflow

Use feature branches and incremental commits.

Push completed development checkpoints to GitHub.

Do not merge incomplete features into main.

## D020 — Documentation

Keep project documentation in the repository.

Update development progress at the end of each session.

Use the documentation to transfer development context
between conversations, developers and AI assistants.

## D021 — Existing-player request authority

Agreed 20 December 2026: clubs initiate and track requests but cannot
accept or decline their own requests. An authorised parent/guardian or
adult self account decides. Acceptance adds a membership, not a transfer;
other teams and clubs remain unchanged. Temporary fictional accounts
are development-only and do not establish real guardianship.

## D022 — Withdrawal and history

A club may withdraw its own pending request. Withdrawal is distinct from
decline and preserves history. A new request is allowed after withdrawal;
active, pending, rejected and archived records still block duplicates
for the same player, team and season.

## D023 — Development delivery

Prefer complete plain source files for substantial changes, targeted
unique anchors for small edits, and consolidated functional testing.
Avoid repeated requests for already supplied source. A guarded terminal
script is an alternative when large file copying fails.

## Proposed release priority (not a fixed commitment)

Prioritise a private fictional-data web demonstration, followed by secure
persistent storage, real authentication and permissions before real-data beta.
