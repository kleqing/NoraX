# Navigation and playback task status

Last reconciled: 2026-12-31, against the referenced implementation chat,
the current working tree, and the user's final UAT acceptance.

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

Back/Forward restores exact pixel offsets, including partially hidden rows/cards;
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

- #13 hide-scrollbars remains historically half-done; this acceptance does not claim a new full performance benchmark for that preference.
- Query caching has been re-enabled in the current performance follow-up: five-minute
  inactive retention, 30-second local-data freshness, and settings freshness driven by
  invalidation. Scroll snapshots remain independent. Performance UAT is pending.
- #3's general dropdown redesign, #4 ListenBrainz removal, #8b direct tag writing,
  #10 Biography/#10b MBID resolver and #14 DSP upgrades are not implemented here.
