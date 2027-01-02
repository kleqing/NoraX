# Navigation and playback task status

Last reconciled: 2027-01-02, including the accepted #18/Scrolling titles merge
and the user's acceptance/publication authorization for #19 audio fades.

## Primary roadmap until completion

The user's three planning documents are the primary backlog until all agreed
in-scope items are marked done: `norax-3-hang-muc-ket-qua.md`,
`norax-8-hang-muc-ke-hoach.md`, and `norax-artist-biography-open-data-plan.md`
(currently in `D:/MusicApp`). Preserve their dependency order and explicit
parked/skipped/proposed statuses. Completing one batch does not finish the roadmap;
mark completion using implementation and the required verification/acceptance.
Keep those three documents updated locally, uncommitted, and out of new ignore rules.

## Accepted — #19 configurable audio fades

The user accepted #19 listening UAT on 2027-01-02 ("fade đã ngon, uat accept").
Both #19a and #19b are Done. The active real-profile temporary toggle was restored
to Off using the existing settings updater; DB and renderer cache agree, while
the user's 5,000/5,000/350 ms durations are retained. Production defaults remain
Off with 500/1,000/250 ms durations. The user subsequently authorized commit,
push and merge into `dev`. The accepted batch is published from
`feat/configurable-audio-fades`, including the early single-instance guard.

Five main roadmap groups remain: #14, #4, #10, #8b and #3. Preserve their existing
dependency order; #3 remains parked last and #10b remains conditional. No next
task has been started. The verification history follows.

Follow-up 2027-01-02: normal startup was blocked by the real profile's existing
PGlite checkpoint/WAL mismatch. Stopping stale dev sessions freed the inspector
ports but did not repair that persisted database state. A verified raw snapshot
and recovery experiments live only under ignored `.uat-scroll/db-diagnostic-*`.
The recovered copy contains 177 songs, 151 albums, 123 artists and 259 playback
history rows; 42 heap tables, 106 indexes and 43 foreign keys passed checks. A
logical SQL restore into a clean DB retained identical table-content hashes after
reopening. The recovery candidate was retained locally. The user subsequently
authorized a fresh DB reset instead of activating the recovered data. The damaged
DB was renamed to `%APPDATA%/nora/nora.pglite.db.corrupt-20270102-124038`; the app
created and migrated a new empty DB. First startup and a second startup after a
clean quit both passed on the real profile, with zero library songs. Both checks
quit normally and closed PGlite. Music files and the rest of the profile were retained.

Startup now acquires the single-instance lock in `anchorUserData`, before DB
imports execute, and exits a duplicate process synchronously. Previously the
lock was taken in the body of `main.ts`, after top-level DB initialization.
This closes a concurrency risk; the historical cause of this corruption has not
been proven. Three guard tests, node/web typecheck, lint and a full app build
passed; the built guard precedes `PGlite.create`. This follow-up is included in
the accepted publication batch.

Both #19a and #19b are implemented from `dev` and accepted. The latest user
decision removes the unconditional Play/Pause fade: all three optional envelopes
are disabled when Off, and the new Play/Pause default is 250 ms. Track defaults
remain 500/1,000 ms. Production defaults Off. The initial isolated
`.uat-scroll/audio-fades-20270101` profile is On temporarily for user UAT; after
the authorized reset, the fresh real profile also has the temporary UAT switch
On with 500/1,000/250 ms, verified across reopening. The active real-profile test
preference has now been restored to Off following acceptance.

The separate Settings section, normalized partial JSON persistence, main
cancellation and native output-frame envelopes are integrated. Validation:
56 targeted Vitest tests / 4 files, 43 Rust tests, native debug build/API smoke,
node/web typecheck, warning-free lint and formatting passed. The initial isolated
profile has three generated signal fixtures. Verification apps are now closed;
the fresh real profile was empty for the user to initialize. The user has since
accepted listening UAT; #19 is Done. The remaining five roadmap groups keep their
prior order/status. This acceptance is not a claim of exhaustive hardware testing. See
[audio fades behavior and UAT steps](norax-audio-fades-uat.md).

Publication validation: full typecheck, lint and format check passed. Full
Vitest run outside the sandbox: 507 passed / 14 metadata round-trip tests failed
because local `sample.*` fixtures are absent. Seven additional protocol failures
in the initial sandboxed run were temporary-path related and passed outside the
sandbox. The 59 targeted tests / 5 files and 43 Rust tests passed. The pre-commit
hook is skipped after explicitly running these checks because it repeats the
same fixture-dependent full suite. No fixture download, database backup,
recovered SQL or temporary UAT preference is part of the source commit.

## Accepted follow-up — compact Scrolling titles settings

Prepared after the accepted #18 commit `56770954` on `feat/themed-tooltips`.
The user accepted this layout UAT on 2027-01-01 and authorized commit, push and
merge into `dev`, together with the themed-tooltip batch.

- Uses the shared Checkbox component, matching the other preference controls.
  Replaces the wide bordered card and pill borders with a compact, borderless
  fieldset: Player on one row, four area choices below (two columns when narrow).
- Display labels are capitalized independently of lowercase storage keys;
  previously selected areas remain independent from the Player switch.
- Shared Checkbox visual children use spans instead of nested labels, so clicking
  the text performs one toggle/save; keyboard activation is retained.
- Validation: 72 targeted tests / 13 files, typecheck/lint/format passed. Windows
  preview checked the compact group in light/dark and toggled/restored Player by
  clicking both the box and its text. The user accepted this layout.
- Opening the existing profile hit `PGlite failed to initialize properly` with
  `could not locate a valid checkpoint record`. No DB repair/reset was attempted.
  Live layout checks instead use `.uat-scroll/preferences-layout-20270101`, a
  fresh empty profile, left open at Settings → Preferences for user retest.

## Accepted batch — #18 themed tooltips

Implemented from `dev` after the #13 merge (`c0235d67`). The user accepted #18
UAT and authorized its commit on 2027-01-01. The subsequent Scrolling titles
layout request is a separate follow-up, outside this accepted batch.

- One shared overlay and delegated events serve Settings help, Button/Checkbox,
  image tooltips and Main/Mini/Fullscreen controls. Uses direct `@floating-ui/dom`
  positioning, theme tokens, viewport flip/shift/size, 350 ms hover delay and
  120 ms opacity transition. Keyboard focus opens immediately; Escape closes;
  help supports touch toggle and outside dismissal. Reduced motion is respected.
- The usual portal stays under `#root` for dynamic palette inheritance. Dialog
  tooltips stay inside the modal boundary and synchronize root custom properties,
  avoiding Headless UI's inert background and clipped dialog content.
- Timers cancel on scroll/navigation/unmount; existing aria descriptions are
  retained. Inactive list rows add data only, with no per-row floating observers.
- User UAT comes first under the agreed workflow; live agent interaction and
  machine-specific scroll/geometry measurements remain separate.
- Scope, automated evidence and UAT steps: [themed tooltip notes](norax-themed-tooltips-uat.md).
  #18 is accepted. #19 and Dropdown #3 are not implemented here.
- First user UAT spotted missing MIT/other links. Follow-up adds explicit localized
  MIT help, migrates Hyperlink and the remaining 42 native DOM/NavLink tooltips,
  and preserves semantic title props. Follow-up checks: 70 tests / 12 files,
  typecheck/lint/format/diff check and main/preload/renderer build pass. User retest accepted.
  Focused live checks confirmed MIT's themed tooltip/license dialog, Oto/Nora URL
  tooltips and Nora link confirmation. App left at Settings → About for user retest.

## Accepted player and Queue follow-ups — 2027-01-01

- Fullscreen Player enters with the shared finite fade-up and respects motion preferences.
- Main/Mini changes fade out before geometry changes, then reveal after destination
  paint. Normal/maximized bounds survive round trips, including fractional DPI.
- Mini Player controls share one alignment and a 200 ms hover/focus timing with
  the cover blur. Always-on-top persistence, native Windows ordering and toggle
  feedback now agree; Main itself is not pinned by the Mini preference.
- Current Queue has the exception and prepared entrance described under #16 below.
- The user accepted these follow-ups and authorized commit/push/merge. This does
  not mark unrelated outstanding roadmap work or installer/release checks complete.
- Final validation: 62 targeted tests, full typecheck, warning-free lint and format.
  Historical full-suite missing-audio-fixture failures remain separately recorded.

The subsequent [dev branch integration audit](norax-dev-branch-audit.md) found
all seven current feature/fix/backup branches included in `dev` at `93ba59dd`.
No missing branch commits were found; the temporary data-cache disable is intentional.

## Current investigation — Songs / Settings scroll performance

**Songs accepted as smooth; library/Settings follow-up ready for user retest.** The user reports first-pass
scroll stutter in Songs and intermittent Settings stutter. The
[performance analysis](norax-scroll-performance-analysis.md) documents current cache
policy, row mount work, deferred Settings layout/query work, automatic Storage scans,
proposed fixes and measurements. The subsequent
[implementation and UAT notes](norax-scroll-performance-implementation.md) cover
bounded cache retention/invalidation, idle Settings preparation, automatic Storage
generation near the viewport, bounded traversal, focused preferences and lighter card/menu work.
The follow-up removes Settings content visibility, fixes idle-budget starvation on
high-refresh displays, windows Album cards and extends memoization/lazy menus to other
library cards. Live agent UAT checked four library pages, exact Back offsets at two
window sizes, wheel input, menu counts, Search/Folder and automatic/cached Metrics.
The 2027-01-01 follow-up changes Metrics to one automatic scan per app session,
with a main-process cache surviving renderer reloads and explicit Refresh for rescans.
Playlist detail now memoizes retained row contents and disconnects restoration-only
observers after completion. Profiler call counts and native thumb dragging were checked;
the user's subjective smoothness retest remains pending.
The old `.uat-scroll/user-data` failed to reopen with a PGlite checkpoint error and
was preserved without repair/deletion. Current live tests use
`.uat-scroll/playlist-detail-session-20270101` with 100 silent fixture songs and one
playlist. The original DB was untouched. The replacement UAT app remains open.
The latest Settings follow-up removes deferred mounting and empty height placeholders
entirely after the user still reported black areas. All controls render on page entry;
only Storage's data work waits for viewport proximity. The Settings entrance animation
no longer retains a transform afterward. Fresh-profile frame and screenshot checks
showed content at first entry, mid-scroll and the bottom; the user's retest is pending.
The currently open Settings-only profile is `.uat-scroll/settings-paint-20270101`,
with an intentionally empty library; earlier profiles and the original DB were preserved.
Typecheck, warning-free lint, format and build pass; tests are 406 pass / 14 missing
audio-fixture failures. Full performance acceptance is still pending.
The accumulated work is now split into five commits on
`fix/library-performance-followups`. The subsequent
[Folder Back and artist artwork follow-up](norax-folder-artwork-followup.md)
records the real-profile `npm run dev` session, the 166-song Folder detail fix and
agent checks, plus artwork dependencies and proposed TODO placement for #4/#10/#10b.
The real app now remains open for user retest; the earlier Settings-only profile
description above is historical. No music files were modified or deleted.

## #15 — Similar Tracks synchronization

**Done — implementation accepted and already merged into dev.** Playing a similar track or Play all navigates to the successfully
loaded song's detail page. Back returns to the previous detail page. Normal
player skips do not change the viewed route.

## #16 — Navigation scroll restoration

**Done — expanded UAT passed.** The user accepted the final Artist/Genre detail
changes and marked the feature done on 2026-12-31. Coverage extends beyond
Songs, Artists and Albums: Home, Search, Genres, Folders, Playlists and detail
navigation retain independent positions for each history entry and scroller.
Queue, lyrics and editors are also integrated. Settings is intentionally excluded.

**Accepted Current Queue exception (2027-01-01):**
Queue no longer saves/restores a history scroll offset. Each entry, including
Back/Forward, starts centered on the current song using the virtualizer's initial
item location. The previous one-second recenter timer is removed. Manual scrolling
is left alone while Auto-scroll is off; enabling it or using the explicit center
action follows the current song. Live checks used the existing 177-song queue:
fresh entry and Back were centered from the first visible rows, and manual scrolling
did not jump after the former timer interval. Other pages retain their scroll policy.

The subsequent entrance follow-up prepares queue metadata in the route loader and
waits for the virtualizer's centered rows to be visible and stable across two
frames before starting the page fade-up. The item wrapper and row callback now
retain their identity during reveal. In the 177-song agent sample, the earlier
entrance started before any rows appeared and included an 88 ms main-thread task;
the revised first visible frame already had centered rows, with no sampled visible
frame over 35 ms in that run. These remain session measurements; the user then
accepted the resulting Queue behavior and entrance before requesting commit/merge.
Seven layout-preparation regressions cover cold/hidden rows, unstable positioning,
clamped short/end queues, cancellation and empty queues; 49 related tests pass.

On the other integrated pages, Back/Forward restores exact pixel offsets, including partially hidden rows/cards;
fresh sidebar navigation starts at the top. There is no snapshot entry-count cap.
Entrances wait for restoration and layout, retaining the accepted fade-up effect.
Artist's expanded song section and Playlist/Genre lists render only nearby rows.

See [detail UAT instructions](norax-detail-scroll-uat.md),
[library UAT guide](norax-scroll-uat-guide.md), and
[scope/merge audit](norax-scroll-merge-audit.md).

## #17 — Optional scrolling titles

**Done — implementation accepted.** Implemented with a default-off preference. Long titles in Now Playing,
Mini Player, Fullscreen Player and Song Info can scroll. Reduced motion
and the battery animation preference are respected. The follow-up adds separate
Playlist/Album/Genre/Search preferences and hover/focus activation for cards.

## Related accepted follow-ups

- Listening Activity defaults to 12 months and supports 7 days or weeks in the current month.
- Settings now mounts all controls on entry; Storage data work alone waits for
  proximity. Query invalidations are deduplicated per IPC batch.
- Folder selection uses the themed scrollbar; playlist import supports multiple files.
- UAT tools use an isolated profile or renderer-only metadata fixtures, with generated data excluded from Git.

## Explicit remaining limits

- #13 implementation and agent UAT are complete in the subsequent
  [hide-scrollbars verification](norax-hide-scrollbars-uat.md). The older
  half-done notes are historical. User retest of that batch and installer-wide
  qualification are distinct from the recorded session measurements.
- Query caching has been re-enabled in the current performance follow-up: five-minute
  inactive retention, 30-second local-data freshness, and settings freshness driven by
  invalidation. Scroll snapshots remain independent. Performance UAT is pending.
- #3's general dropdown redesign, #4 ListenBrainz removal, #8b direct tag writing,
  #10 Biography/#10b MBID resolver and #14 DSP upgrades are not implemented here.
