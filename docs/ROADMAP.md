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
## Open verification and recovery limitations

- Full integration, effective authenticated-role permissions, concurrency and end-to-end app testing remain outstanding. No fresh TypeScript/ESLint checks performed in recovery. Earlier terminal showed checks without displayed errors after 47F.0 replacement.
- Live database changes are not fully represented by local migrations; do not replay or push migrations until reconciled. Schema exports are not full data/auth/storage/role or disaster recovery backups.
- Scheduler success means cron command completed; JSON failure raises WARNING, not an exception. Internal processing success, sustained workload performance and deadline boundary races still need integration verification.
- No application/database changes made during recovery; no Git commit or push authorised by this document. Review and approve separately.

---

# Historical document (retained verbatim)

# PBA — Current checkpoint (2 January 2027)

Product name: PBA. Repository remains MatchVote. This current section supersedes conflicting historical material below. Historical material is retained for traceability, not as current implementation instructions.

Current: Stage 47E.2 passed. Next: independent database schema backup; 47F.1 finalisation and permanent awards, including immutable closed tally/winner identities; 47G automatic notifications and server scheduling; 47H app integration and carefully scoped RPC grants; 47I full matchday tests. Resolve manual reporting attendance and historical unprepared matches, child name exposure, concurrency, actual authenticated role tests, GPS limitations and production test-location policy. Kickoff guard remains disabled pending integration. Future proposed sequence: 48 statistics, 49 personal account, 50 sponsorship, 51 fees, 52 payments, 53 team finances, 54 club finances. Not release-ready.


## Current ordered roadmap
1. Recovery: preserve Git historical docs; verify independent schema backup; plan data/auth/storage recovery separately.
2. 47F.1: inspect live closure/session/vote/award definitions; immutable closed tally, protect ballots while permitting account anonymisation; atomic finalisation and publication, mandatory manager award, joint/zero outcomes, stale/retry and duplicate tests.
3. Resolve manual reporting attendance and historical unprepared fixtures; do not silently bypass rules.
4. 47G: scheduler and notification outbox/deduplication, eligibility and delivery tests.
5. 47H: app preparation, location permission, supporter voting, manager award/closure/finalisation, published report; enable only necessary grants and kickoff guard after integration.
6. 47I: full matchday, real roles, concurrency, privacy, own-team player exclusion, manual mode, recovery tests.
7. Proposed stages 48 statistics, 49 personal account, 50 sponsorship, 51 fees/subscriptions, 52 payments, 53 team finances, 54 club finances. Not implemented. Registration backend activation, evidence/erasure safeguards and production readiness remain separate gates.

---

# Historical reference — 20 December 2026 (superseded where conflicting)

# MatchVote — Development Roadmap

Last updated: 20 December 2026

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
