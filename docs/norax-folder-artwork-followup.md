# Folder Back restoration and artist artwork follow-up

## Scope and branch

Work continues from `dev` at `93ba59dd` on `fix/library-performance-followups`.
The accumulated changes were split before this follow-up:

- `e9becf12`: Settings entry rendering and per-session Storage scans.
- `f725ea0b`: local query retention and IPC invalidation.
- `1c76ee7a`: windowed library cards and deferred menu construction.
- `71378bc1`: retained detail rows and restoration observer cleanup.
- `82874b0b`: investigation and UAT documentation.

No push or merge was performed. The user expressly prohibited modifying or deleting
anything in `D:\Music`. Testing used navigation and read-only library APIs. No reset,
resync, tag edit, blacklist or delete action was invoked. The real Nora database was
retained; ordinary app startup/session persistence and artist artwork discovery can
update Nora's own data and cache.

## Folder detail fix

Folder detail still fetched folder metadata in an effect, then fetched songs in a
second effect. Its entrance began before that waterfall and Virtuoso's measurement
and restoration completed. Returning from Song Info therefore repeated work during
the visible entrance.

The route now prepares a combined folder/song query, with sort/filter preferences
resolved consistently in the loader and component. Cached data is retained under
the existing local-data policy, with IPC invalidation for library and song updates.
The detail uses `DetailSongRows` and only starts its entrance after measurement and
scroll restoration. History keys use the actual encoded pathname. Empty or removed
folders and filters yielding no songs return an empty list instead of retaining old
rows.

### Agent verification, 2027-01-01

- Stopped the existing app normally and restarted with **`npm run dev`**, without
  `NORAX_UAT_USER_DATA`. Confirmed `%APPDATA%\nora`, using the existing real library.
- The real folder contained 166 songs. Opened Song Info through a rendered song link
  and used router history Back at 13%, 52% and the bottom. Before/after offsets were
  respectively 1183.3333, 4730.8330 and 9099.1660 CSS px, unchanged within each trial.
  All sampled restored frames already had rows at the expected offset, including
  the first visible entrance frames (24, 24 and 19 mounted rows).
- Native wheel input moved from 2456.6665 to 4406.6665 px. Across 100 sampled frames,
  none had zero visible song links. A captured image of the middle of the folder
  showed populated rows, artwork and a normal scrollbar.
- 37 focused query/cache/restoration tests passed. Includes cold preparation and
  cached revisit, missing/empty folder, empty song result, preference precedence,
  and folder invalidation after edits, deletes and folder updates.
- Typecheck, repository lint with warnings denied, and formatting pass.
- Runtime evidence and helpers are ignored under `.uat-scroll/folder-real-*`.

These checks establish restored positions and populated rendering in this session;
subjective smoothness still needs the user's retest. The app remains open.

## Artist artwork: observed behavior and cause

First Artists visit in this fresh app session returned 116 artists: 58 already had
online artwork URLs, 58 did not. The buffered list mounted 64 cards. At approximately
0.6 s, 51/64 image elements had loaded; at 1.6 s, 60/64; at 3.6 s, 64/64. These are
single-session observations for rendered images (including fallbacks), not network
benchmarks or a claim that all artists acquired online artwork.

For local artist ID 46, the initial DB result had no online artwork or MBID. Merely
opening Artists did not discover its artwork. Opening its Artist Info caused the
online query to succeed and its DB artwork URL appeared after about 3 s. The list
was then revisited. No bulk artwork scan was triggered.

There are two independent waits:

1. A saved URL still needs an image request, decode and initial paint when cold.
   URLs in the DB do not imply a durable local bitmap cache.
2. A missing URL is only discovered from Artist Info, through
   `artistQuery.fetchOnlineInfo` → `app/getArtistArtworks` → `getArtistInfoFromNet`.
   Artist cards do not request discovery.

Artwork currently comes from **Deezer**, optionally selected via MusicBrainz MBID
URL relationships; a Deezer name search is the fallback. The orchestration also
awaits ListenBrainz metadata in `Promise.all` before palette generation and saving
new artwork URLs. Thus ListenBrainz latency can delay saving a Deezer result. The
existing in-flight map deduplicates concurrent detail requests, but provides no
persistent missing-result cooldown for future list background discovery.

## Relationship to the existing plans

Reviewed the local `norax-8-hang-muc-ke-hoach.md` and
`norax-artist-biography-open-data-plan.md`. This follow-up changes no provider code
and does not claim implementation of #4, #10 or #10b.

| Plan                      | Consequence for artwork                                                                                                                                                                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #4: remove ListenBrainz   | Keep Deezer discovery/storage and artwork IPC working independently. Remove the coupled LB wait without removing the artwork path. LB-assisted MBID discovery disappears, so MBID coverage may fall; Deezer name fallback still exists, with its identity risks.            |
| #10: Biography            | Biography is text from a separate provider pipeline, not a replacement artwork source. The plan requires one shared MusicBrainz scheduler for artwork and biography, including retries/backoff. Keep their results, events and failures independent.                        |
| #10b: MBID resolver       | Changes how identities become known. A future artwork cache must incorporate identity changes and reject obsolete in-flight results. Name-only artwork matching must not be reused as authoritative biography identity. This task need not block cached-image improvements. |
| #12: artwork improvements | Existing image/protocol behavior addresses displaying known URLs; it does not trigger missing-artist discovery. A measured, bounded warm-up is a distinct follow-up.                                                                                                        |

### Proposed TODO placement

- [ ] At #4's artwork integration boundary, separate artwork orchestration/results
      from ListenBrainz metadata and keep the existing artwork IPC contract compatible.
      Verify offline and missing-art behavior as well as successful discovery.
- [ ] Before enabling list-triggered discovery, share the MusicBrainz scheduler
      required by #10. Reuse that scheduler instead of introducing another rate gate.
- [ ] Add a bounded background discovery queue for visible/near-visible artist
      cards, with detail requests prioritized, deduplication, timeout/backoff, a missing
      result cooldown, and stale identity checks before saving. Work starts after the
      list is usable; it must not block startup or fetch all artists at launch.
- [ ] Separately profile cold known-URL images and protocol caching. If justified,
      cache the bitmap in Nora's own cache and decode a small near-viewport set. Keep a
      local/default image visible while online work is pending.
- [ ] Keep #10b's identity resolution independent; invalidate artwork misses when
      identity changes rather than waiting until the entire roadmap finishes.

This need not be the final roadmap task. Known-image caching can be improved
independently; separating the online artwork boundary alongside #4 avoids writing
a second temporary pipeline. Background discovery should follow that boundary and
the shared scheduler, before or alongside #10 when appropriate. Do not call the
current combined Artist Info endpoint for every artist card: that would also fan
out ListenBrainz work and palette generation.
