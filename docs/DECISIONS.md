# PBA — Project Decisions

Last updated: 21 December 2026

<!-- matchvote-checkpoint-2026-12-21 -->
## Decisions agreed 21 December 2026 (supersede conflicting earlier plans)
- Matchday squad: all selected players receive an appearance on completed matches, including unused substitutes. No starting lineup, substitution tracking or minutes played in current scope.
- Two halves; configurable duration, paused clock, additional time, event corrections, goals, assists, penalties, own goals and cards.
- Match voting opens manually in second half or automatically with ten minutes of normal time remaining; early full time opens voting if needed. Manager selects own award before seeing public results; close only at full time and publish both awards together. Joint public winners supported; zero public votes does not prevent manager award. Match voting currently one vote per eligible account.
- Season statistical awards: Golden Boot, Playmaker, Most Season Votes, Most Voted Player of the Match Awards and Most Manager's Player of the Match Awards. Appearances remain a statistic, not an award.
- Only Players' Player of the Season uses live voting: one vote per registered player, no self-voting by default, no duration or automatic deadline, manager manually closes, live participation and private individual results, reminders for nonvoters. Manager's Player, Most Improved and custom awards use manager selection. Winners private until publication. Presentation and certificates deferred.
- Prioritise production infrastructure over new features. Expo Go for fictional-data mobile testing; Supabase planned backend. Private beta only after security and privacy gates. Hosting provider and commercial plans not finalised.

---

Earlier documentation retained below for historical reference; current checkpoint above takes precedence.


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

## Backend decisions — 22 December 2026

- Supabase selected for authentication and persistence.
- PBA supports independent and club-affiliated teams.
- One account can hold multiple team-specific roles.
- Permanent player identities remain separate from memberships.
- Guardian relationships require verified approval.
- Joining codes and registration numbers are not credentials.
- Database access is denied by default.
- Match voting remains one vote per authorised account.
- Season voting remains one vote per registered player.
- Statistics will be derived from match records.
- Historical matchday squad snapshots will be retained.
- Database timestamps are timezone-aware.
- Public branding is PBA; legacy repository and folder
  names remain unchanged for compatibility.
- No real youth player data before security testing.

---
## 22 December 2026 - Authentication decisions

- Minimum password length remains 10 characters.
- Email confirmation remains mandatory.
- Use default Supabase confirmation links during development.
- Defer custom SMTP and branded verification emails.
- No domain name or website purchase required at this stage.
- Capitalise the first character of names when leaving fields.
- Returning authenticated users enter My Account automatically.
- Account role preferences must not grant database permissions.
- Retain fictional demonstration access during development.
- Do not introduce real children's data before security testing.

## Decisions - 23 December 2026

- Active Squad and Archived Players have dedicated views.
- Requests contains outstanding invitations, incoming
  registrations and membership requests.
- Red badges identify actionable incoming requests.
- Navigation uses a 400ms slide-and-fade transition.
- Two-digit birth years infer the most recent nonfuture year;
  explicit four-digit years are also accepted.
- Signing celebrations are presentation features, not legal
  signatures or evidence of consent.
- Independent identity verification remains mandatory before
  issuing permanent registration numbers.

## Decisions — 27 December 2026

- PBA will initially use manual independent identity verification.
- Paid automated verification may be introduced later.
- Dedicated administrator accounts are authentication and
  administration accounts, not ordinary participation accounts.
- Identity documents must not be exchanged by email.
- Evidence must remain private and quarantined until screened.
- File signature checks are not malware screening.
- Permanent player registration remains separate from ordinary
  free participation.
- Preserve permanent player identity across teams and seasons.
- Season management will support season closure, awards,
  historical statistics and squad rollover.
- Prioritise functional application testing and consolidated
  implementation steps.
