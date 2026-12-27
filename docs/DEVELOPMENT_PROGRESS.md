# PBA — Development Progress

Last updated: 21 December 2026

<!-- matchvote-checkpoint-2026-12-21 -->
## Latest checkpoint — 21 December 2026
Last verified pushed commit: 9aef81c (Stage 3 fixtures, calendar and availability), branch feature/global-player-identity. Stage 4 and 5 changes local, awaiting commit. Owner terminal confirmed npx tsc --noEmit passed after simplified season awards; owner confirmed app opens on phone via Expo Go. Installer backups excluded via .gitignore.
Stage 3: fixtures, calendar, per-player availability, parent access and event availability. Stage 4: matchday squads, two-half clock, additional time, event reporting/corrections, penalties, own goals, cards, parent live view, availability reminders, match voting and dual awards. Stage 5: dashboard, voting leaderboard, season statistics, automatic awards, simplified Players' Player voting and manager-selected awards. Owner confirmed simplified awards working; this is not exhaustive regression or security testing.
Outstanding: award publication/history, presentation and certificates; persistence, authentication, authorisation, real-time sync, push notifications, offline reliability, privacy and safeguarding. Recheck fixture rescheduling/reconfirmation, completed-match statistics, multi-account/team isolation and voting concurrency. Next: commit/push and verify, then Supabase setup. No real data or production deployment yet.

---

Earlier documentation retained below for historical reference; current checkpoint above takes precedence.


## Latest verified source-code checkpoint

Branch: feature/global-player-identity

Last verified pushed commit: 9414b75 (15 December session; verified 20 December).
Previous checkpoint: 23b1963 — global player lookup and eligibility.
Current 20 December changes are local and not yet committed.
Final terminal check: zero TypeScript errors; 8 modified and 3 new source
files; tracked diff +555/-197, excluding new files.

## Completed functionality

### Application foundations

- Expo and React Native application.
- TypeScript.
- Expo Router navigation.
- Welcome screen.
- Existing match voting prototype.
- Light and dark appearance.
- Reusable theme system.
- British and American English localisation foundations.

### Club management

- Club registration.
- Club dashboard.
- Club selection.
- Club branding and colours.
- Club logo upload, preview and removal.
- Team registration within clubs.
- Active and archived team lists.
- Team restoration.

### Team management

- Individual team dashboard.
- Active team selection.
- Team settings.
- Team name and age-group editing.
- Permanent team identifier.
- Fixed team joining code.
- Joining code clipboard functionality.
- Team archiving and restoration.
- Live squad counts.

### Player management

- Player registration.
- Squad management.
- Name and shirt-number searching.
- Position filters.
- Active and archived squad views.
- Individual player profiles.
- Player detail editing.
- Player photograph management.
- Reusable PlayerAvatar component.
- Player registration success screen.
- Permanent registration number copying.
- Registration number searching.

Player membership archiving and restoration are not
yet implemented, despite archived views being present.

### Global player identity

- Separate PlayerIdentity and PlayerMembership types.
- TeamPlayer combined display type.
- Separate identity and membership generation functions.
- Unique public player registration number generation.
- Registration number normalisation and validation.
- Potential duplicate detection utility.
- Registration number lookup utility.
- Separate identity and membership update functions.
- PlayerContext migrated to separate state collections.
- Shared player identity across multiple teams.
- Team-specific shirt numbers and positions.
- Shared personal details and photographs.
- Unique player counts across a club.
- Registration numbers displayed on profiles,
  registration success screens and squad lists.

Duplicate detection and existing-player linking
are not yet integrated into the registration interface.

### Development demo mode

- One-click Launch Demo Club.
- MatchVote FC.
- Rockets: Under 13s.
- Titans: Under 10s.
- Eagles: Open Age.
- 33 unique fictional player identities.
- 34 active team memberships.
- Rockets: 12 memberships.
- Titans: 11 memberships.
- Eagles: 11 memberships.
- Duplicate-name test players.
- One shared player across Rockets and Titans.
- Deterministic demo registration numbers.

Shared player:
Oliver Smith
Registration number: MVP-DMAAAN
Rockets shirt number: 12
Titans shirt number: 1

All 14 final demo registration tests were confirmed
by the project owner.

## EXACT NEXT STEP

Step 21.7.7A.4.4

Edit Player Screen Registration Numbers.

Review the current complete file:

src/app/edit-player.tsx

Replace any user-facing internal player reference
with the permanent registrationNumber property.

Preserve internal IDs for navigation and record updates.

Do not assume the current file contents.
Request the latest file before supplying replacements.

After completing this step, verify the registration
number throughout all relevant player screens.

## Known limitations and outstanding issues

- No Supabase integration yet.
- No real authentication or authorisation.
- Application data is held in temporary React state.
- Full browser refresh resets temporary records.
- Demo mode is for fictional development data only.
- Player ownership and guardian verification are planned.
- Managers can currently edit shared identity details
  in the prototype; production permissions must restrict this.
- Duplicate detection is not yet connected to the UI.
- Existing-player membership requests are implemented in the fictional prototype.
- Some localisation and theme conversions remain incomplete.
- Browser/header back navigation may bypass unsaved-change
  confirmation on some forms.
- Recheck PlayerAvatar integration in player-profile.tsx:
  a previously reviewed version still used initials.
- Three moderate npm audit findings were reported after
  installing expo-localization. Review separately.
  Do not run npm audit fix --force without investigation.

## End-of-session procedure

1. Save all files.
2. Run npx tsc --noEmit.
3. Test the functionality changed during the session.
4. Update this progress document.
5. Update ROADMAP.md and DECISIONS.md where necessary.
6. Run git status.
7. Stage and commit the intended changes.
8. Push the current branch to GitHub.
9. Confirm a clean working tree.
10. Record the latest verified source-code checkpoint.

## 14–20 December 2026 checkpoint

- Completed 21.7.7A.4.4–4.5 registration-number integration.
- Completed 21.7.7A.5 functional prototype: new/existing selection, lookup,
  membership eligibility, optional shirt/position, pending submission and feedback.
- Revised approval authority from club to authorised player account.
- Added demo accounts, active-link permission helpers, account portal, linked
  players, active memberships, incoming counts and acceptance/decline.
- Added outgoing tracking, origin, withdrawal, confirmation and resubmission.
- Owner confirmed all nine R11.6 and all nine R12 interface checks passed.
- Harry Wilson MVP-DMAAAP: Titans retained, Rockets request withdrawn,
  resubmitted and accepted. Oliver Smith MVP-DMAAAN: Rockets and Titans
  retained; Eagles request declined and resubmission blocked.
- Direct context permission tests and multi-club isolation not yet verified.

Next: install updated docs, commit/push and verify clean tree. Then review
MVP release scope and remaining integration gaps before choosing the next
implementation step. No deployment has been performed.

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

## Development checkpoint — 22 December 2026

Stage 6B: Supabase foundation established.

- Development project created.
- Supabase dependencies installed.
- Internal npm package renamed to pba.
- Environment variables configured and ignored by Git.
- Reusable Supabase client created.
- Auth endpoint connectivity confirmed.

Stage 6C: Initial database foundation established.

- Eight SQL migrations created and applied.
- 27 public database tables verified.
- RLS enabled on all 27 tables.
- All eight local migration files present and non-empty.
- TypeScript verification passed.

Outstanding:
- Full migration replay and schema comparison.
- Authenticated security and isolation tests.
- Secure database operations and approval workflows.
- Mobile connectivity and session lifecycle testing.
- Database audit and deletion procedures.
- npm audit reported 14 vulnerabilities:
  2 moderate and 12 high.
- Dependency vulnerabilities require investigation.
  Do not apply forced upgrades without compatibility review.

Next stage: 6D — registration and sign-in.

---
## 22 December 2026 - Authentication checkpoint

Completed and verified:
- Real account registration.
- Email validation.
- Confirmation email delivery.
- Email verification across devices.
- Automatic database profile creation and retrieval.
- Password sign-in.
- Sign-out and subsequent sign-in.
- Automatic authenticated account navigation.

Implemented:
- Name capitalisation.
- Forgot password screen.
- Reset password screen.
- Password reset email request.

Pending:
- Resolve localhost port mismatch.
- Complete password recovery runtime test.
- Verify recovery event handling.
- Verify session persistence across browser restarts.
- Production email delivery and redirects.
- Secure account roles and team permissions.

Current stage: 6D.10.

## Progress - 23 December 2026

- Secure invitation and email verification foundation implemented.
- Team invitation registration and manager approval implemented.
- Independent identity review database foundation implemented.
- Recipient registration and My Players interfaces implemented.
- Signing celebration approved, including signature, club colours,
  confetti and stamp sound.
- Date-of-birth formatting updated and TypeScript check passed.
- Manage Players navigation reorganised into separate views.
- Slide-and-fade navigation transition adjusted to 400ms.
- Final compilation and Git synchronisation to be confirmed.

## Development progress — 27 December 2026

Completed:
- Removed unused registrar architecture.
- Installed dedicated administrator portal and TOTP MFA.
- Implemented administrator account separation.
- Added historical reviewer conflict protection.
- Added private evidence storage, metadata and audit foundations.
- Installed applicant evidence authorisation functions.
- Installed Expo document picker.
- Deployed identity-evidence Edge Function.
- Created applicant Identity Verification screen.
- Corrected React Native absoluteFill compatibility.
- Added detailed upload error reporting.
- Corrected service-role permissions through migration 099.

Confirmed functional results:
- Administrator authentication successful.
- Gianfranco account displays two pending applications.
- Fictional PNG uploaded successfully through PBA.
- Upload service returned successful quarantine confirmation.

Outstanding:
- Administrator verification dashboard.
- Applicant dashboard navigation and player names.
- Required versus optional document presentation.
- Secure document viewing and screening.
- Approval, rejection and further evidence requests.
- Successful independent permanent-number issuance test.
- Failed-upload cleanup and retention procedures.
- Concurrent review protection testing.
- Production security and privacy assessment.
- Seven reported npm vulnerabilities require investigation.

Operational review submission remains suspended.
No real identity documents permitted.
