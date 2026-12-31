# Dev branch integration audit

Audited `dev` / `origin/dev` at `93ba59ddfe41cc0389e6003916a3a4a27e378489`.
Remote branch refs were refreshed from origin before comparison.

## Result

**No missing branch commits or omitted feature integration were found in this audit.**
All seven current feature/fix/backup branch tips are ancestors of `dev`, with
zero commits in `dev..branch`. All current origin branch heads are also included.
Local `dev` equals `origin/dev`; the stash list was empty.

| Branch                                 | Tip        | Integration into dev                                                            | Missing commits |
| -------------------------------------- | ---------- | ------------------------------------------------------------------------------- | --------------: |
| `fix/playback-race-fast-switch`        | `f08e86d2` | Direct ancestry; includes playback race, tray, Genre colors, theme and branding |               0 |
| `fix/song-info-route-edit`             | `dfc3a25d` | Merge `7bbad307`                                                                |               0 |
| `feat/song-info-play-hide-scrollbars`  | `90df809c` | Merge `27ed2a3b`                                                                |               0 |
| `feat/artwork-loading-cache`           | `f89f7798` | Merge `df3c44ad`                                                                |               0 |
| `feat/similar-tracks-scrolling-titles` | `83f8a21f` | Merge `9a8a43f3`                                                                |               0 |
| `backup/scroll-restoration-uat`        | `ea804921` | Merge `b7bc179f`                                                                |               0 |
| `fix/scroll-restoration-followups`     | `0c0a4ff5` | Merge `93ba59dd`                                                                |               0 |

The current `main`/`origin/main` baseline (`31e78586`) is also an ancestor.
There are 28 commits above that baseline: 22 non-merge commits and six merge commits.
The final merge tree exactly matches its feature-branch parent (`0c0a4ff5`), so
the last merge itself did not drop or alter any follow-up file content.

## Current-source checks

History reachability was supplemented with source inspection of the main feature paths:

| Feature group               | Current evidence                                                                                                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playback race / blocking    | Load generation checks, serialized native-operation chain and preload sequence guards remain in `PlaybackService`; SMTC metadata generation guards remain in `audioEngine`.      |
| Tray / shortcut restore     | `showAndRestoreMainWindow()` and its entry points remain in `main.ts`.                                                                                                           |
| Genre readability / theme   | Genre uses `getGenreCardColors`; theme View Transition/warm-up and optimistic settings update remain.                                                                            |
| Branding / updater policy   | NoraX name/version/credits remain; automatic update preference remains disabled as requested.                                                                                    |
| Song edit / Additional info | Edit and Info remain sibling routes; Additional info defaults open.                                                                                                              |
| Song cover Play/Pause       | `SongInfoPlayButton` remains wired into Song Info and toggles the current song.                                                                                                  |
| Hide scrollbars             | Preference, Appearance checkbox, document class and global CSS remain; its historical half-done status is unchanged.                                                             |
| Artwork loading/cache       | Image fade/decode handling and background crossfade remain; the file protocol still sets immutable image-cache headers and leaves audio streams uncached.                        |
| Similar Tracks              | Successful playback navigates to the chosen song; request guards and per-song DSP pending state remain.                                                                          |
| Scrolling titles            | Player/Song Info, Home card opt-in and per-area Playlist/Album/Genre/Search preferences remain. The six Home section files are unchanged since the accepted title/header branch. |
| Scroll restoration          | History/scroller snapshot stores, mouse Back guards, pre-navigation capture, page integrations and windowed lists remain; Settings remains excluded.                             |
| Accepted follow-ups         | Listening Activity periods, deferred Settings, batched invalidation, multi-playlist import and isolated UAT tools remain.                                                        |

No first-parent revert commit was found between the current main baseline and dev.
Old virtualizer experiments have been replaced by the accepted page-specific
implementations; differences from older branches do not imply those features
are missing.

## Cache state for the next task

- The default **TanStack Query data-cache policy** remains temporarily set to
  `staleTime: 0` / `gcTime: 0` in `src/renderer/src/index.tsx`, per the user's
  explicit request during scroll UAT. This was included intentionally, not lost
  through a merge conflict.
- Individual queries can override those defaults, and suspense queries can retain
  a minimum internal interval. The above is not a claim that every cache is off.
- Artwork HTTP/protocol cache remains present.
- Scroll snapshots are independent of QueryClient and remain enabled.
- This audit does not re-enable caching or change application source/configuration.

## Scope limits

This checks current local/origin refs, recorded merge history and the inspected
feature paths. It is not a new full interactive regression/UAT run of every
screen, nor evidence about unpublished work from deleted refs or other clones.
Tasks that were never implemented (#3, #4, #8b, #10/#10b and #14 upgrades) remain
roadmap items rather than missing merges.
