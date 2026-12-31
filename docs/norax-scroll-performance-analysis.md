# Songs / Settings scroll performance analysis

This is the pre-implementation audit. See the subsequent
[implementation and UAT notes](norax-scroll-performance-implementation.md) for current changes.

Date: 2026-12-31. Baseline: `dev` at `93ba59dd`.

Status: source audit and proposed investigation/fixes only. No application source,
configuration, dependency, cache policy or branch changes in this task. No new
interactive UAT or runtime performance trace has been collected. Existing uncommitted
integration-audit documents are preserved.

## Scope and evidence

The user reports initial scroll stutter in Songs, improving after some scrolling,
and intermittent scroll stutter in Settings. Other library pages have not yet been
confirmed affected. This is separate from the accepted #16 restoration behavior.

Read both referenced chats (`01a2b84e-b1a7-7230-9649-24edaf78b5b3` and
`01a2bca6-0b3c-7380-9a73-a402dcb50f39`), including relevant earlier performance
follow-ups, current tracking/roadmap documents and current implementation.

The earlier scroll chat reported a roughly 100 ms renderer task when mounting
Songs on Back, still present after moving the entrance animation. This is historical
evidence for investigating row mount cost, not a new measurement and not proof of
the cause of the current wheel/scrollbar complaint.

## Findings from current source

### 1. Data retention remains intentionally restricted

- `src/renderer/src/index.tsx` sets default `staleTime: 0`, `gcTime: 0`.
- Inactive ordinary queries can be discarded immediately; stale queries may refetch
  on mount. Active queries remain retained and requests in flight can be shared.
- `useUiPreferences`, sorting/filtering hooks and some other observers override
  freshness with `staleTime: Infinity`. Other Settings consumers use the raw settings
  query with default freshness. A new raw observer may trigger a refetch even when
  another observer considers the same data fresh.
- Installed `node_modules/@tanstack/react-query/src/suspense.ts` raises numeric
  freshness/retention intervals to at least 1,000 ms for suspense queries. Query
  retention also keeps the longest configured GC interval. Therefore this is not
  a statement that every cache or every revisit is cold.
- Artwork protocol cache and history scroll snapshots are separate and still present.

Implication: repeated route/data preparation is a plausible source of navigation
delay and additional work. This alone does not explain steady scrolling inside
an already loaded Songs page: the scroll handler does not fetch another data page.

### 2. Songs already windows DOM rows, but newly visible rows have substantial work

- `components/SongsPage/SongRows.tsx` uses 60 px rows and a buffer of four rows per side.
  It updates its first-row state when scrolling crosses row boundaries. It does not
  mount the entire library as DOM rows.
- `onScroll` checks geometry (`getClientRects`), stores the offset and updates state.
  Geometry reads may be expensive when layout is dirty; their actual cost is unmeasured.
- Each mounted `Song` creates multiple store subscriptions, a settings query observer,
  effects, reaction behavior, router links/buttons, an image and translated menu data.
  Its context-menu array is memoized but initially constructed before a menu is opened.
- Some subscriptions select broad objects (`currentSongData`, `multipleSelectionsData`).
  Whether they cause excess updates during this particular scroll needs a profiler.
- The project already enables React Compiler. Missing an explicit `memo` wrapper is
  not sufficient evidence for a fix; measure remaining row work and subscriptions.
- Covers load eagerly for the rendered window and use `decoding="async"`. Song rows
  explicitly disable image fade-in, so repeated cover fade is not supported as a cause.
- With a body background image, row classes enable backdrop blur. This is a conditional
  paint/compositing candidate, especially at a large window size, not a proven cause.

Hypotheses: initial image loading/decoding/rasterization and initial JavaScript/render
work can make a first pass slower than revisiting a region. Windowing still mounts
new rows as the user reaches them; warming initial rows cannot warm the entire library.
If fresh, previously unseen regions stutter again, ongoing mount/paint cost becomes
more likely than a one-time startup delay alone.

### 3. Settings defers work until the user approaches it

- `components/SettingsPage/SettingsPage.tsx` mounts Appearance and Language immediately,
  and defers 13 other sections via `IntersectionObserver` with `rootMargin: '250px'`.
- Each placeholder is `min-h-40 mb-16`; it does not reserve each section's actual height.
  Replacing placeholders can change content height and the scrollbar's thumb/range.
  Multiple sections can become eligible together during a fast scroll.
- Each deferred section stays mounted after becoming visible until Settings unmounts.
  This directly supports a first-pass versus repeat-pass difference in the same visit.
- Deferral does not code-split these sections: their imports are static. It primarily
  postpones mounting, hooks, queries and effects.
- Several raw `useQuery(settingsQuery.all)` consumers can refetch settings on mount.
  Shared in-flight requests are deduplicated; one observer is not necessarily one IPC call.
- `AudioPlaybackSettings` requests device lists/default device on mount.
- `EqualizerSettings` calls `useUserPreferences`, which observes five preference groups,
  although this component consumes only the equalizer preset.
- Storage mounts its storage-usage query automatically; About mounts database-count
  queries. Recommendation mounts the indexing-status query.

Implication: the previous optimization reduced the cost of opening Settings, but moved
some work into the scroll interaction. It did not eliminate that work or stabilize
every section's height. Layout changes and delayed mounts are strong candidates.

### 4. Storage automatically starts a comparatively broad task

- `components/SettingsPage/Settings/StorageSettings.tsx` unconditionally observes
  `settingsQuery.storageMetrics` without an opt-in `enabled` gate.
- `src/main/core/getStorageUsage.ts` invokes `getRootSize(appPath)` twice consecutively.
  On Windows each call launches PowerShell/CIM via `getRootSize.ts`.
- It recursively scans `path.parse(app.getAppPath()).dir`, then app-data and several
  app-data subdirectories again. `getDirSize.ts` fans out asynchronous directory/stat
  operations using `Promise.all` without a concurrency bound.
- The scan target deserves inspection in the dev runtime: if `app.getAppPath()` is the
  repository root, the current code scans its parent directory, potentially including
  sibling projects and dependency trees. The actual runtime path was not measured here.

Implication: this is real unnecessary/background work triggered by reaching Storage.
It uses asynchronous APIs, so it is not proof of a synchronous renderer freeze. It can
still compete for resources and produce subsequent UI/layout updates. Correlation
with the reported stutter requires a runtime trace.

### 5. Development overhead is an amplifier to compare

The root uses StrictMode; development also loads React Query Devtools and the main
window opens DevTools. Compare the same library/window in dev and a production renderer
build. Development overhead should not be treated as the sole cause without that
comparison, nor should removing StrictMode be the first product fix.

## Recommended order of work

1. Capture the current baseline before any cache or layout changes. Separate cold
   entry, first pass into unseen rows/sections, repeat pass, and reopening after leaving
   the page for several seconds. Test wheel and thumb dragging separately.
2. Restore a deliberate data-cache policy: start with settings and local library data,
   bounded inactive retention, and invalidation on actual edits/library updates. Candidate
   values to trial are 30–60 s freshness for library lists and 5–10 min retention;
   stable settings can use longer freshness with reliable invalidation. These are trial
   values, not measured optimal settings. Avoid a blanket forever-fresh policy for all
   online data. Verify edits/import/delete/reactions remain fresh.
3. Address Settings work during scroll: use section-specific estimated/remembered heights,
   prepare lightweight sections incrementally during idle periods, and separate data
   fetching from DOM mounting. Consider `content-visibility: auto` plus intrinsic sizing
   as an alternative after measuring; it does not stop React hooks/queries by itself.
4. Isolate heavy Settings tasks: retain storage results with explicit refresh/expiry,
   avoid repeated automatic directory walks, correct scan scope in dev, avoid duplicate
   root queries and bound scan concurrency. Give Equalizer a focused preference query.
5. Profile Songs commit/mount time. Based on the trace, move menu preparation to menu
   opening, narrow store selectors to row-relevant values, and reduce per-row observer
   work. Preserve selection, reactions, playback behavior and row identity.
6. If image or paint work dominates, trial a small next-window image warm-up and compare
   backdrop blur on/off. Cap image work and retained memory; do not preload every cover.
   Tune the row buffer only after measuring: a larger buffer can add mount work.

Adding `async`/`await` around synchronous React/layout work does not move that work
off the UI thread. Background preparation should be bounded and scheduled with actual
idle opportunities; CPU-heavy transferable calculations may need a worker. A fixed
startup sleep will not address Settings' scroll-triggered mounts or later Song windows.
Selective warm-up is a later refinement once recurring work has been reduced.

## Measurement and UAT agreement

Record frame gaps/slow frames, renderer long tasks and React mount/commit time, section
mounts and scroll-height changes, query/IPC counts and timing, storage task duration,
image activity, and retained memory. Compare repeated runs under the same window size,
display, library and playback/background settings. At 60 Hz a frame has about 16.7 ms;
adjust the budget for the actual display. A 50 ms long-task threshold alone misses
shorter stalls that still drop frames.

Functional regression coverage must include exact Back/Forward offsets, partially
hidden rows, fresh sidebar navigation, sort/filter, selection, settings persistence,
new/edited/deleted music and the accepted fade-up animation. Artist/Album/Genre/Folder/
Search can be sampled afterward; do not claim those pages currently reproduce the issue.

For an implementation round, follow the user's order:

1. Complete the agreed change and relevant static/automated checks; report ready for UAT.
2. The user performs the first UAT and reports any remaining issue.
3. Fix the reported issue, then inspect/test in the debug app the user keeps running.
   Preserve its running session; coordinate interaction if the user is actively using it.
4. The user directly retests before marking the performance issue accepted.

No UAT pass is claimed by this audit. #16's prior functional acceptance remains recorded;
this new performance investigation remains open. Work starts from `dev`, with branching
deferred as requested. No commit/push/merge is part of this analysis.
