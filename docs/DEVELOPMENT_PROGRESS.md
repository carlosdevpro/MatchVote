# MatchVote — Development Progress

Last updated: 13 December 2026

## Latest verified source-code checkpoint

Branch: feature/global-player-identity

Commit: 226cff0

Commit message:
Implement global player identities, team memberships
and permanent registration numbers

The commit was successfully pushed to GitHub.

Git reported a clean working tree and synchronised branch.

TypeScript checks passed.

This is the source-code checkpoint immediately before
the documentation files were introduced.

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
- Existing-player membership requests are not implemented.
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
