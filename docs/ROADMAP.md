# PBA — Development Roadmap

Last updated: 21 December 2026

<!-- matchvote-checkpoint-2026-12-21 -->
## Active roadmap — Stage 6 production readiness (21 December 2026)
This section supersedes older next-step priorities; historical numbered work remains for reference.
- [x] Stage 3 fixtures, calendar and availability prototype; pushed checkpoint 9aef81c.
- [x] Stage 4 live match, reporting and match voting prototype.
- [x] Stage 5 dashboard, leaderboard, statistics and simplified season awards prototype.
- [x] Expo Go mobile launch and latest TypeScript check (owner confirmed).
- [ ] 6A Documentation, commit, push and verify checkpoint.
- [ ] 6B Supabase project and development connection.
- [ ] 6C Database schema, migrations, constraints and access policy design.
- [ ] 6D Authentication, registration and recovery.
- [ ] 6E Server-enforced roles, ownership, guardian verification and isolation tests.
- [ ] 6F Persistent clubs, teams, identities and memberships.
- [ ] 6G Persistent fixtures, calendar and availability.
- [ ] 6H Persistent matches, voting, statistics and awards.
- [ ] 6I Realtime sync, concurrency and reconnect/offline reliability.
- [ ] 6J Notifications.
- [ ] 6K Production demo exclusion, error handling, regression and security testing.
- [ ] 6L Privacy, safeguarding, retention/deletion, backups and recovery.
- [ ] 6M Secure private beta deployment after readiness review.
- [ ] 6N Native distribution testing (TestFlight/Android as appropriate).
Deferred: award publication/history, presentation, certificates, premium features. Existing ownership, duplicate detection, archiving, localisation and security gaps remain tracked; resolve release-critical gaps before real data. No production deployment yet.

---

Earlier documentation retained below for historical reference; current checkpoint above takes precedence.


## Current development phase

Step 21 — Team and Player Management

## Completed steps

- [x] 21.1 Active team selection
- [x] 21.2 Individual team dashboard
- [x] 21.3 Manage Team navigation
- [x] 21.4 Team settings
- [x] 21.5 Player registration
- [x] 21.6 Squad management
- [x] 21.7.1 Player update types
- [x] 21.7.2 Player validation
- [x] 21.7.3 Player context functions
- [x] 21.7.4 Individual player profiles
- [x] 21.7.4A Development demo mode
- [x] 21.7.5 Squad profile navigation
- [x] 21.7.6 Player editing
- [x] 21.7.7 Player photographs
- [x] 21.7.7A.1 Global player identity types
- [x] 21.7.7A.2 Global player data functions
- [x] 21.7.7A.3 PlayerContext restructuring
- [x] 21.7.7A.4.1 Profile registration numbers
- [x] 21.7.7A.4.2 Registration success screen
- [x] 21.7.7A.4.3 Squad registration numbers and search
- [x] 21.7.7A.4.3A Shorter alphanumeric registration format
- [x] 21.7.7A.4.3B Demo registration number migration

- [x] 21.7.7A.4.4 Edit player registration number references
- [x] 21.7.7A.4.5 Final registration number integration checks
- [x] 21.7.7A.5 Register new or existing players (functional prototype)

## Next steps

- [ ] 21.7.7A.6 Duplicate player detection interface
- [ ] 21.7.7A.7 Squad membership integration
- [ ] 21.7.7A.8 Global player profile integration
- [ ] 21.7.7A.9 Multiple team memberships
- [ ] 21.7.7A.10 Cross-team integration testing
- [ ] 21.7.8 Archive and restore player memberships
- [ ] 21.7.9 Final player management testing
- [ ] 21.8 Coaching staff management
- [ ] 21.9 Parent and player membership management
- [ ] 21.10 Final testing and Git checkpoint

## Future workstreams

The following are planned workstreams, not fixed
development step numbers or delivery dates.

### Account and membership management

- Player accounts.
- Parent and guardian accounts.
- Multiple children under one account.
- Club administrators.
- Managers and assistants.
- Membership requests and approval.
- Player identity claiming and ownership.
- Secure invitation links.
- Account recovery.
- Appropriate transfer of control as children mature.

### Match management

- Fixtures and calendar.
- Opponents and venues.
- Availability.
- Team selection.
- Starting lineups.
- Substitutes.
- Live scores.
- Match events.
- Match notifications.

### Voting integration

- Connect voting to real team and fixture records.
- Configurable voting eligibility.
- Open and close voting.
- Manager and member awards.
- Joint winners.
- Publish results.
- Voting notifications.
- Private management analytics.

### Statistics and season management

- Appearances.
- Goals and assists.
- Clean sheets.
- Match awards.
- Team-specific statistics.
- Combined authorised player statistics.
- Season awards.
- Season transitions.
- Historical memberships and records.

### Backend and production security

- Supabase project.
- Database schema and migrations.
- Authentication.
- Row Level Security.
- Secure server-side registration number generation.
- Unique database constraints.
- Private photograph storage.
- Membership and ownership permissions.
- Audit logging.
- Realtime functionality.
- Notification infrastructure.
- Data protection and safeguarding.
- Backup and recovery procedures.

Backend security must be implemented before real
personal data or production users are introduced.

### Product release

- Responsive web testing.
- Native mobile testing.
- Accessibility.
- Automated testing.
- Performance.
- Production deployment.
- Apple App Store publishing.
- Premium features.
- Additional sports.

Review priorities as development progresses.
Do not treat this roadmap as an immutable schedule.

## Release readiness checkpoint — 20 December

R11 withdrawal and R12 interface tests passed. Before real-data testing:
- Verify direct context permissions, exclusive account mode and cross-club isolation.
- Reconcile direct new-player registration and global identity editing with ownership.
- Address age eligibility, duplicate identity warnings and registration input edge cases.
- Implement persistent storage, real authentication, verified links and server permissions.
- Review audit trail, privacy, safeguarding and secure photo storage.

Suggested near-term priority: private fictional-data web demo, subject to
MVP scope review. Existing numbered roadmap remains in place.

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

## Roadmap checkpoint — 22 December 2026

- [x] 6A — Prototype checkpoint
- [x] 6B — Supabase foundation and Auth connectivity
- [x] 6C — Initial database schema and RLS coverage
- [ ] 6D — Registration, sign-in and session management
- [ ] 6E — Secure roles, permissions and access testing
- [ ] 6F — Permanent club, team and player management
- [ ] 6G — Fixtures, calendar and availability persistence
- [ ] 6H — Live matches, voting, statistics and awards
- [ ] 6I — Realtime and offline synchronisation
- [ ] 6J — Notifications
- [ ] 6K — Production readiness and error handling
- [ ] 6L — Privacy, safeguarding and security verification
- [ ] 6M — Private beta
- [ ] 6N — TestFlight and Android distribution

Stage 6C completion refers to the initial schema foundation,
not full database security certification.

---
## 22 December 2026 - Roadmap checkpoint

Stage 6D - Authentication:
- Registration and email verification: complete.
- Sign-in and sign-out: complete.
- Automatic profile creation: complete.
- Returning-user navigation: complete.
- Password recovery: installed, testing outstanding.

Next:
1. Complete password recovery.
2. Finish authentication session testing.
3. Stage 6E - Secure roles and account onboarding.
4. Stage 6F - Permanent teams and player identities.
5. Connect existing football management functionality
   to the permanent backend.

Production email configuration, mobile redirects, security
testing and safeguarding remain required before external beta.

## Current priorities - 23 December 2026

Stage 6F.16:
- Complete independent identity verification workflow.
- Correct pending verification labels and invitation controls.
- Complete recipient notifications and unread badge behaviour.
- Complete end-to-end registration security testing.

Before external testing:
- Configure verified email sender and hosted HTTPS links.
- Remove development email routing restrictions safely.
- Complete privacy, safeguarding and permission checks.

Continue with permanent fixtures, availability, calendar,
live matches, voting, statistics and awards.

## Roadmap update — 27 December 2026

Stage 6F.16:
- A: Remove registrar architecture — complete.
- B: Independent verification foundations — installed.
- C: Private evidence upload — fictional web test successful.
- D: Applicant screen — initial version working; integration pending.
- E: Administrator verification dashboard — next.
- F: Approval, rejection and additional evidence workflow — pending.
- G: Permanent number issuance and security testing — pending.
- H: Future automated verification integration.

Stage 6F.17: Permanent season management foundations.
Stage 6G: Permanent fixtures, availability and calendar.
Stage 6H: Live matches, voting, statistics and awards.

Continue toward private external testing after the required
functional, security, privacy and safeguarding checks.
