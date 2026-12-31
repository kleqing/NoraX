# Navigation and playback task status

Last reconciled: 2026-12-31, against the referenced implementation chat,
the current working tree, and the user's final UAT acceptance.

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
- Settings defers distant sections; query invalidations are deduplicated per IPC batch.
- Folder selection uses the themed scrollbar; playlist import supports multiple files.
- UAT tools use an isolated profile or renderer-only metadata fixtures, with generated data excluded from Git.

## Explicit remaining limits

- #13 hide-scrollbars remains historically half-done; this acceptance does not claim a new full performance benchmark for that preference.
- Query data caching remains temporarily disabled as the user requested; scroll snapshots are stored separately. Re-enabling cache is a separate decision.
- #3's general dropdown redesign, #4 ListenBrainz removal, #8b direct tag writing,
  #10 Biography/#10b MBID resolver and #14 DSP upgrades are not implemented here.
