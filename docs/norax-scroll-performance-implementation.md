# Library / Settings performance implementation and UAT

Implemented on `dev`, starting from `93ba59dd`, following the
[source analysis](norax-scroll-performance-analysis.md).

Status: the user accepted Songs as smooth. The follow-up for the other library
pages, blank Settings sections and automatic Metrics has been implemented and
checked in the running UAT app; the user's retest is pending. The first implementation
round did not launch the app, as originally requested. The follow-up used only
`.uat-scroll/user-data`, with the user's authorization. The 2027-01-01 follow-up uses
the separate profile documented below after the old UAT DB failed to reopen. The original DB was not
opened, migrated, edited or deleted. No branch/commit/push was created.

## Changes

- Inactive queries are retained in memory for five minutes. Local library/search/
  history/preference data is fresh for 30 seconds; settings observers share infinite
  freshness with explicit event-driven invalidation. Online query freshness keeps
  its existing rules. This does not preload all data or persist it across restarts.
- IPC invalidation now covers retained detail/list data for edits, removals, blacklists,
  listening data and related changes. Duplicate and overlapping family keys within
  one batch are coalesced. Regression tests verify new data is fetched after events.
- Removed the root App's unused preference observers and made keyboard shortcuts
  and Equalizer subscribe only to the preference data they consume. No playback
  initialization was removed; the unused hook only queried preference data.
- After repeated reports of black areas, Settings now renders all actual sections
  on page entry. The Settings route remains a separate chunk; this is not whole-app
  startup preloading. Per-section lazy mounting, guessed heights and the idle task
  scheduler were removed. Proximity now gates Storage scanning only, never controls.
- Settings keeps a 250 ms fade-up using a Web Animation without a forwards fill.
  Its computed transform returns to `none` afterward instead of retaining the CSS
  entrance transform on the long scrolling page. Other pages' animations are unchanged.
- Settings' route no longer waits for the unparsable-song list before showing its
  first sections. That data is requested by its consuming section when needed.
- Storage automatically starts its bounded asynchronous scan when its section comes
  within 600 px of the Settings viewport, including if Settings is initially positioned
  there. Rendering the controls does not itself start the scan.
  Results now remain cached for the whole app session, in both the renderer and main
  process, including renderer reloads. There is no timer expiry or automatic retry
  loop after a failed attempt. Generate/Refresh explicitly requests a new scan;
  concurrent requests share the in-flight scan. Restarting the main process starts
  a new session. A failed refresh retains the previous successful result.
  Unrelated preference changes invalidate settings data without invalidating Metrics.
- Storage scans the project directory in dev instead of its parent. It reuses each
  app-data subtree total, avoids duplicate same-volume disk queries, bounds concurrent
  file-stat operations to 16, yields between batches and skips symlinks/junctions.
  Windows disk queries use hidden, noninteractive PowerShell without loading profiles.
- Song menu labels/action arrays and menu header data are prepared on menu opening.
  Row store subscriptions select current/playing/reaction/selection booleans or values
  relevant to that row. Playback visibility no longer requires an effect/state roundtrip.
  Memoization preserves overlapping rows when the scroll window moves and props match.
- Artist, Album, Genre and Playlist cards now also prepare menus only on opening,
  subscribe to per-card selection state and read the queue when an action runs.
  Queue appends use new arrays. Their overlapping cards are memoized; main Artist/Genre
  pages prepare stable song-ID arrays. Folder menus are lazy and collapsed subfolder
  elements are not prepared until expansion.
- Artists, Albums and Genres share a windowed row renderer with two buffer rows on
  either side and retain their original page/snapshot namespaces. Albums previously
  mounted every card behind `content-visibility`. Playlist rows and shared Virtuoso
  list/grid renderers also reduce their buffer from five rows to two.

The accepted scroll snapshot namespaces and pixel-offset behavior are retained.
No dependency, database schema, migration or native-engine change was needed.

## Validation

- Typecheck, lint and format check passed.
- Electron Vite production build passed without launching Electron. Existing large
  chunk / mixed static-dynamic ReleaseNotes import warnings remain.
- 31 new regression tests cover cache reuse and invalidation, bounded traversal,
  scan scope/deduplication, initial Settings contents before viewport effects,
  automatic Metrics on proximity, session retention/explicit refresh/failure handling,
  and observer cleanup with late content, Back buttons and Suspense-hidden DOM.
- Full suite with the plain temporary directory: **406 passed, 14 failed, 420 total**.
  All 31 new regression tests passed. The failures require missing
  `test/assets/sample.*` audio fixtures for metadata round-trip tests. Fixtures were
  not downloaded.
- The sandbox's default temporary path contains `#`, which causes seven unchanged
  file-protocol tests to return 404. Those tests pass when TEMP/TMP point to a plain
  ignored directory under `node_modules/.cache/`; only the test process environment
  was changed. This is not a protocol-code modification.

## Follow-up live UAT evidence

Tested the existing running Electron UAT profile, not the original library. The
fixture has 80 artists/albums/genres, 40 regular playlists and 80 root folders,
mostly default artwork. The window was returned to its original size and kept open.

- At the original window size, mounted Artist cards decreased from 80 to 48–56,
  Album cards from 80 to 36–38 in the sampled scroll region, and Genre cards from
  40–44 to 28–32. These are mounted DOM counts, not missing library items.
- Native Electron wheel-input checks on Artists/Albums/Genres/Playlists moved the
  intended scrollers; the largest sampled frame gap was about 12.2 ms, with none
  over 33 ms in those wheel runs. This is a short development-build observation,
  not a comprehensive performance benchmark or a guarantee for real artwork.
- Two detail/Back offsets per page across those four pages, repeated at a smaller
  1100 × 800 window, retained their exact browser-reported offsets (16 traversals).
  End-of-list checks reached the last fixture card at both window sizes.
- Menu headers correctly changed from 2 selected items to 3 on all four card types.
- Search Show all reached the last Artist/Album/Genre/Playlist result using matching
  `UAT Artist` / `UAT Album` / `UAT Genre` / `UAT Playlist` queries. Folder Back retained
  the measured 410.833 px offset with all 80 roots present.
- All 15 Settings sections had visible content after preparation; a screenshot of
  Storage/Advanced confirmed actual painted contents rather than just headers.
- Metrics had zero fetches while Storage was far below the viewport, then one fetch
  on proximity. The cold scan took about 1,723 ms. Leaving/reopening Settings kept
  the same generated timestamp and fetch count. An isolated refresh took about
  1,666 ms while 309 frame samples had a maximum gap of about 6.2 ms.
- The longer trace combining Metrics with page exit/re-entry included one 72.7 ms
  frame gap. The isolated refresh above separates scan responsiveness from navigation;
  this follow-up does not claim that every Settings navigation frame is stall-free.

Dev tests use the live router for navigation/Back. Direct hash edits bypass history
bookkeeping and are not used as evidence of restoration correctness. Debugger helpers,
screenshots and raw results are kept under the ignored `.uat-scroll` directory.

## 2027-01-01 — Session Metrics and playlist-detail follow-up

The user requested session-only automatic Metrics and reported that playlist-detail
scrolling still felt less responsive, even if short frame-gap checks looked good.

- Main-process Metrics caching enforces one automatic attempt per app session.
  Explicit refresh passes `true` through preload/IPC and updates the renderer cache
  via a mutation. Ordinary reads, cache invalidations or a renderer reload cannot
  start another directory walk. Both successful data and failed automatic attempts
  wait for explicit refresh or an app restart; a failed manual refresh does not
  discard the last successful result.
- Detail row contents are memoized before calling the page's `renderSong` callback.
  The playlist callback creates per-song menu arrays, which previously changed the
  Song props for retained rows and defeated Song's memoization on scroll.
- Restoration-only Resize/Mutation observers disconnect as soon as restoration
  finishes or the user cancels it. The snapshot scroll listener and late-content
  waiting behavior remain. Playlist queue actions read the current queue when used
  rather than subscribing the whole page to queue updates.

Live checks used a new `.uat-scroll/playlist-detail-session-20270101` profile with
100 existing silent UAT WAVs and one regular playlist. The old `.uat-scroll/user-data`
failed to reopen with an invalid checkpoint error from PGlite; it was preserved
without deleting or repairing files. No cause of that checkpoint error was established.
The failed test launch was stopped; the replacement UAT app is left open.

The first profiler attempt was blocked by an automatic approval-review usage limit.
After the stated reset time passed, the reviewed profiler operation ran successfully.
The notes below are actual new measurements, not the earlier frame-gap observations:

- A controlled run temporarily used the old eager row callback, then immediately
  restored the final memoized-row implementation. In the same 35-event wheel
  sequence, with 18 rows initially mounted and a final offset of 3,937.5 px, the
  Song component's V8 call count was 602 in the eager control versus 122 with row
  memoization. The page's row callback count was 283 versus 122. These are development
  render-call counts (including StrictMode), not an overall speedup percentage.
- Native thumb dragging was calibrated to the app's 0.8 zoom. Across 24 drag steps,
  scrollTop advanced from 0 to 5,425 px. All 145 sampled frames had the required
  visible song indices mounted. The largest frame gap was about 24.4 ms; subjective
  smoothness is still awaiting the user's retest.
- Song Info/Back retained 340.833, 1,506.667 and 4,900.833 px exactly. Descending sort,
  an empty Favorites filter and restoring the full list behaved correctly; index 99
  remained reachable. No songs were removed to test the empty state.
- Read-only filesystem call counting around Metrics found zero `readdir` calls for
  an ordinary repeat read, 6,647 during an explicit refresh, zero for the subsequent
  cached read and zero for a read after renderer reload. The generated timestamp
  remained the refreshed timestamp across the reload. Regression tests separately
  advance time by two days and simulate a new main-process session.

Raw profiler/input results and helper scripts are stored under ignored `.uat-scroll`.
The original library DB remains untouched. No playlist-detail visual UAT pass is
claimed on the user's behalf.

## 2027-01-01 — Remove black Settings placeholders

The user still saw black areas on first entry and when scrolling down after the
previous fix. Inspection found that inactive deferred wrappers still rendered empty
height reservations. Pausing preparation during input could leave those reservations
on screen; removing `content-visibility` alone had not removed this path.

The current version removes those empty wrappers and mounts all Settings content on
entry. This trades some work at Settings entry for stable, already-present controls
throughout scrolling. Expensive Storage scans remain proximity-gated and cached for
the app session. The retained CSS animation transform was also replaced by a finite
Web Animation; it is not claimed that a compositor defect was independently proven.

On fresh `.uat-scroll/settings-paint-20270101`, the first sampled Settings frame
already had all 13 wrapped sections (plus Appearance and Language) and 70 controls,
with zero empty sections across 70 initial frames. Transform returned to `none`.
Native fast-wheel checks at approximately 2,077 px and 5,369 px also found no empty
sections. Actual captured images of Lyrics/Equalizer and Advanced/About showed their
controls and text painted. Images/results are in ignored `.uat-scroll/settings-paint-*`.
This test profile has an empty library intentionally; neither the earlier 100-song
profile nor the original library was cleared or used. User visual retest remains pending.

## User retest

1. Start the debug app normally. Observe startup and first-page responsiveness.
   No artificial startup delay or whole-library preload was introduced.
2. In Songs, scroll slowly and quickly into previously unseen rows. Repeat over the
   same region; compare wheel input and dragging the thumb. Try a maximized window.
3. Open Song Info and Back from a partially hidden row. Repeat at several offsets.
   Check that the original position and accepted fade-up still work.
4. Try Play/Pause, like/dislike, Ctrl/Shift selection and a menu on a selected song.
   Change selection count before reopening the menu; its count/actions should be current.
5. Open Settings and immediately scroll down, then repeat after a short idle period.
   Reopen Settings and resize the window. Check for blank gaps, thumb jumps, missing
   sections and sluggish controls. Change a preference and verify it persists.
6. Scroll near Storage: metrics should load automatically. Leave Settings and return
   at any time in the same app session: results should remain without another scan,
   including after renderer reload. Refresh explicitly computes a new result. A new
   app launch permits one new automatic scan when Storage is approached.
7. Edit metadata, change a reaction or blacklist status, and add/remove playlist songs.
   Return to affected pages and confirm they reflect the changes despite retained cache.

If an issue remains, report the page/section, wheel versus thumb drag, first/repeat
pass and whether playback/background artwork was active. Keep the debug app open.
The follow-up is a fix plus agent testing in that running session, followed by the
user's direct retest. Do not mark performance UAT passed before that acceptance.

Selective artwork warm-up, lighter database list payloads and worker-based CPU work
remain profiling-dependent follow-ups; no broad preload or database query rewrite
was added without a runtime trace establishing the remaining bottleneck.
