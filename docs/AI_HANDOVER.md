# MatchVote — AI Development Handover

Last updated: 13 December 2026

## Project owner

Carlos Wood.

Carlos is learning application development while
building MatchVote and prefers guided, incremental work.

## Instructions for a new AI assistant

Read all six documentation files before continuing.

- PROJECT_OVERVIEW.md
- DEVELOPMENT_PROGRESS.md
- ROADMAP.md
- ARCHITECTURE.md
- DECISIONS.md
- AI_HANDOVER.md

Treat the current source code as the definitive record
of implementation.

Treat the documentation as the record of intended
requirements, decisions and development progress.

If they conflict, identify the discrepancy before
making changes.

Do not silently change agreed architecture or requirements.

## Required coding instruction format

Work through one development step at a time.

For every existing file modification:

1. State the exact file path.
2. Provide the exact existing searchable code.
3. Explain how to locate it using Command + F.
4. Provide the exact replacement or insertion.
5. Explain precisely where new code belongs.
6. Explain when to save using Command + S.
7. Provide TypeScript verification instructions.
8. Provide functional testing instructions.

Never use vague instructions such as:

- Put this somewhere inside the component.
- Add this near the theme hook.
- Insert this into the main function.

If the current file contents are unknown, request
the complete current file before giving instructions.

For new files, provide complete code with useful comments.

For large existing files, prefer targeted replacements.

Use inline code blocks rather than relying exclusively
on downloadable code files.

## VS Code considerations

VS Code may automatically organise imports.

Unused imports may be removed when saving.

Where practical, add the code that uses an import
before adding the import itself.

Save once the relevant changes are complete.

## Testing approach

Run:

npx tsc --noEmit

Use development demo data to test features.

Check normal behaviour, edge cases and existing
functionality that might be affected.

Wait for Carlos to confirm tests before proceeding.

Do not claim a test has passed without evidence
or confirmation from the project owner.

## Development environment

Repository:

~/Development/MatchVote

GitHub:

https://github.com/carlosdevpro/MatchVote

Development server:

npx expo start --clear --port 8083

Use one terminal for Expo and another for Git
and TypeScript verification.

## Current Git checkpoint

Source-code commit: 226cff0

Branch: feature/global-player-identity

Previous team management checkpoint: 0ca2fd9

The source-code checkpoint was verified as pushed
to GitHub with a clean working tree.

Documentation commits may follow this checkpoint.

Use git status and git log to establish current state.

Do not assume access to the GitHub repository or
local development files unless access is available.

## Exact next development step

21.7.7A.4.4

Edit Player Screen Registration Numbers.

Request the complete current file:

src/app/edit-player.tsx

Review user-facing player references and replace
internal IDs with the public registration number.

Keep internal IDs for navigation and record updates.

Then test and continue through ROADMAP.md.

## Important safeguards

- MatchVote supports youth and adult sports.
- Player identities are global.
- Players or authorised guardians own their identity.
- Team memberships are separate.
- Registration numbers are not authentication.
- Never automatically merge potential duplicates.
- Never expose an unrestricted youth player directory.
- Do not use real children's personal data in testing.
- Do not claim production security currently exists.
- Current application state is temporary.
- Supabase integration remains outstanding.

## Session completion

Update the project documentation before the final
Git commit of each development session.

Record completed steps, known issues, test results
and the exact next development step.

Keep documentation concise, accurate and current.

Do not restart the project from scratch when moving
to a new conversation.
