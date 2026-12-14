# APR Day 9 Real Lesson Vertical Slice

## Day 9 objective
Replace the technical placeholder lesson at `/apr/primeira-conexao/lessons/enter-the-connection` with the first Founder-approved, real instructional vertical slice for Academia Português Reconectado.

The learner transformation is: “With guided support, the learner begins a first exchange in Brazilian Portuguese by opening contact, sharing one safe and personally true point of reference, and inviting a simple response.”

## Approved content package
- Content package ID: `APR-R1-RM01-L01-D9`
- Version: `1.0`
- Manifest version: `1.0.0-day9-controlled-slice`

## Founder approval boundary
“I approve APR-R1-RM01-L01-D9 — Minimum Controlled Lesson 1 Content Package v1.0 for Day 9 instructional vertical-slice implementation, including its target Portuguese, Spanish Bridge, model and human-audio script, recognition item, spoken prompt, controlled feedback, retry, reflection, accessibility route, five-step mapping, content boundaries, academic nonclaims, and acceptance criteria. This approval authorizes internal Day 9 implementation only. It does not approve the complete Lesson 1, formal Evidence, Progress, Completion, R1A activation, external pilot use, public release, or final audio until the required human recording and reviews are complete.”

## Implementation base and branch
- Base commit: `3909f8372f0681765ef5738ae3b85a698d0a5413`
- Base identity: Day 8 session-closure merge
- Draft [PR #9](https://github.com/ledogloopi-tech/freelingo-apr-poc/pull/9) branch: `codex/implement-apr-day-9-lesson-slice`

## Manifest identity
- Lesson ID: `APR-R1-RM-01-L01`
- Module ID: `APR-R1-RM-01`
- Content package ID: `APR-R1-RM01-L01-D9`
- Version: `1.0.0-day9-controlled-slice`
- Title: `Enter the Connection`
- Internal title: `Day 9 Controlled Instructional Vertical Slice`
- Content status: `approved-day9-instructional-slice`
- Estimated minutes: `8`
- Current step count: `5`
- Practice classification: `instructional-practice-only`
- Authorized for pilot: `false`
- Authorized for public release: `false`

## Controlled content and asset IDs
- `APR-R1-RM01-L01-D9`
- `APR-CNT-R1-RM01-L01-D9-ORI-001`
- `APR-BRG-R1-RM01-L01-D9-001`
- `APR-AUD-R1-RM01-L01-D9-MDL-001`
- `APR-TXT-R1-RM01-L01-D9-TR-001`
- `APR-INT-R1-RM01-L01-D9-REC-001`
- `APR-PRN-R1-RM01-L01-D9-001`
- `APR-CNT-R1-RM01-L01-D9-PRG-001`
- `APR-PRM-R1-RM01-L01-D9-SPK-001`
- `APR-FBK-R1-RM01-L01-D9-001`
- `APR-PRM-R1-RM01-L01-D9-RTY-001`
- `APR-PRM-R1-RM01-L01-D9-REF-001`
- `APR-CNT-R1-RM01-L01-D9-CLS-001`
- `APR-ALT-R1-RM01-L01-D9-WRT-001`
- `APR-AUD-R1-RM01-L01-D9-TMP-001`

## Implemented five-step flow
1. Human-purpose orientation in Spanish.
2. Portuguese model language, learner-controlled transcript, optional Spanish meaning, Spanish Bridge, pronunciation guidance, pragmatic notice, and optional temporary generated model audio.
3. Required controlled recognition decision about communicative purpose.
4. Personally true spoken Practice with protected Original, separate Latest retry, optional transcript, deterministic guidance, optional retry, and session-only written Practice alternative.
5. Session-only reflection and controlled session closure.

## Schema changes
- Added step-level `content_ids`.
- Added manifest-level `content_package_id`, `practice_classification`, `authorization_notice`, and structured `session_closure`.
- Added structured information-step fields for model script, controlled transcript, translation, Bridge, pronunciation, pragmatic guidance, and model audio configuration.
- Added recording-step fields for production frame, privacy notice, Practice notice, retry instruction, and written alternative.
- Added required bounded `confirmed_transcript` to the feedback request.
- Added machine-readable `feedback_case` to the feedback response.

## Deterministic feedback rules
The backend uses conservative, content-specific normalization and classification. It recognizes only approved greeting, self-identification, preference, and invitation forms for this bounded Practice. It prioritizes Spanish-shaped `me gusta`. It recognizes `Gosto de música`, `Gosto muito de música`, and `Eu gosto bastante de cinema` as preference forms. It only gives the missing-`de` cue for the bounded lesson example `Gosto música` (including optional `Eu`); ambiguous `gosto` forms receive neutral guidance, not a correction. Missing-component feedback remains content-specific.

## Written Practice alternative
The written alternative is intentionally selected by the learner, session-only, limited to 240 characters, and can satisfy the Step 4 gate when non-empty. It is not oral performance, spoken Evidence, pronunciation proof, or formal equivalent Evidence.

## Audio boundary
Temporary generated audio is requested only after explicit learner action, uses the approved server-side script, and is disclosed as non-final test audio. No final human audio asset was added.

## Session-only boundary
Recordings, object URLs, transcript drafts, confirmed transcript text, written Practice, feedback state, retries, and reflection remain frontend/browser-session state. No APR persistence, database model, migration, Completion, Progress, or Evidence endpoint was added.

## Files changed
- Backend APR manifest, schemas, router, and tests.
- Frontend APR lesson player, model audio, transcript, feedback/retry, recorder, closure, and tests.
- APR GitHub Actions workflow.
- Day 9 documentation and founder test guide.

## Tests run
See final implementation report for exact commands and results.

## Workflow changes
The APR frontend workflow command now includes `frontend/tests/app/apr-day9-real-lesson.test.tsx` while preserving the existing focused APR test list.

## Preserved Days 1–8 guarantees
Authentication, protected APR access, `APR_POC_ENABLED=false` default, request cancellation, stale-response protection, object-URL cleanup, protected Original recording, separate replaceable Latest retry, optional transcription, learner transcript editing and confirmation, optional generated audio, optional feedback, optional retry, restart confirmation, exit routing, reflection preservation before confirmed restart, and session-only technical state were preserved.

## Approved instructional content
The approved orientation, Portuguese model and transcript, Spanish Bridge, pronunciation guidance, pragmatic notice, recognition item, Practice prompt, written alternative, deterministic feedback cases, retry instruction, reflection prompt, and closure copy became controlled instructional content.

## Temporary content
Generated model audio remains temporary provider-generated test audio and is not final Academy audio.

## Deferred scope
Complete Lesson 1, formal Evidence, Evidence Definitions, Capability Observations, Progress, Completion, scoring, proficiency assessment, R1A activation, external pilot, public release, final human audio, unrestricted AI tutoring, audio analysis, and pronunciation analysis remain deferred.

## Known external-service constraints
TTS and STT depend on configured providers. Their failures are treated as technical failures and do not block reflection, written Practice, playback, session closure, or safe exit.

## Final implementation commit
Final commit SHA is reported in the final implementation report because embedding a Git commit's own SHA in tracked content changes that SHA.

## Final-audit corrections

- Restored Days 1–8 behavior tests using the current lesson fixture and labels. They cover protected boundaries, absence of inherited learning/billing calls, permission and recorder cleanup, the recording deadline and MIME fallbacks, exact Original/retry transcription requests, text confirmation, duplicate and stale request handling, safe audio URL cleanup, optional feedback and retry, Strict Mode, reflection, Restart, and Exit.
- Restored mounted-state initialization on effect setup so development-mode remounts do not discard valid audio, transcription, or feedback responses. Cancellation and stale-response checks remain active.
- Replaced learner-visible prototype IDs, file metadata, and raw statuses with Spanish labels. The module entry opens the private practice. The approved model, prompts, session-only disclosures, and academic nonclaims are unchanged.
- Added the pragmatic guidance ID to the information step and the register above. Backend validation checks the information blocks are registered.
- No transfer workflow, refresh marker, final human audio, or new persistence is included.

## Validation and merge gate

- Candidate local validation: 86 APR backend tests on Python 3.14, 59 focused APR frontend tests across 8 files, plus Ruff, frontend ESLint, TypeScript, and formatting checks. These are automated checks, not the iPhone walkthrough.

- The [GitHub checks for the feedback-only commit](https://github.com/ledogloopi-tech/freelingo-apr-poc/commit/832059cb6961f9491e9985e07b87dd54dc3ee724/checks) passed on Python 3.14 and the APR frontend workflow.
- For the current candidate, run the same focused GitHub checks (Python 3.14 backend pytest; frontend lint, typecheck, and APR Vitest suites) and use the [draft PR checks](https://github.com/ledogloopi-tech/freelingo-apr-poc/pull/9/checks) as the source of truth for its latest head.
- The private, authenticated iPhone walkthrough in [the Founder test guide](APR_DAY9_FOUNDER_TEST_GUIDE.md) is still required; no pilot or public release is authorized. Use a private staging deployment with HTTPS and configured audio services; do not publish the prototype to obtain a preview. Keep the PR draft and unmerged until the walkthrough and final audit pass.
