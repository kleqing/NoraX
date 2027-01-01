# Optional hidden scrollbars — task #13

Implementation and agent UAT completed on 2027-01-01. User retest of this batch
is still separate; the measurements below are session samples, not an installer
qualification or a guarantee for every library size and display.

## Changes

The existing default-off Appearance preference still applies immediately and is
stored in `uiPreferences`, without a migration. The global hidden-scrollbar rule
now resets `scrollbar-gutter` for every descendant, including inline gutters in
virtualized song lists and card rows. Previously the reset covered utility-class
gutters only. Chromium already removed the visible scrollbar gap in the inspected
inline cases; this change also makes their computed gutter consistently `auto`.
There is no new startup preload or native scrolling flag.

The Queue comparison exposed repeated work independent of the preference:
Virtuoso recreated the overlapping draggable song subtrees and per-row menu
arrays while advancing its window. A memoized Queue row now retains that subtree
and menu until its actual inputs change. Selection, translation, indexing and
queue updates remain inputs; drag context and each Song's own subscriptions can
still update normally. Song IDs retain the row identity during reordering.
The accepted initial centering, Auto-scroll and entrance policies remain in place.

Committed drag verification also exposed an older path that recreated the queue
on drop. Drop now calls the existing reorder IPC, preserving the current song and
queue metadata. Global shortcuts respect `defaultPrevented`, so keyboard drag
keys already consumed by a widget do not also control playback or volume.

## Agent checks

- Used `npm run dev` and the real `%APPDATA%/nora` profile, with its existing
  177-song Queue. No library reset or music-file writes were performed.
- The actual Appearance checkbox updates both the root class and saved
  preference without a reload. A full quit and fresh `npm run dev` retained the
  enabled preference. Source bootstrap applies it before rendering the app.
- Compared slow browser wheel input in Off / On / On / Off order, recording RAF
  intervals, long tasks and scroll movement. Hidden native scrollers compute
  `scrollbar-width: none`, `scrollbar-gutter: auto` and no reserved scrollbar lane.
- Songs, Artists, Albums, Genres, Queue and Settings were covered where content
  exceeded the viewport. Folders and Playlists were too short to measure in this
  profile and viewport; they are not counted as performance passes.
- Non-musical DOM fixtures exercise lyrics, Mini lyrics, context-menu,
  folder-selection-list and textarea selectors with wheel, PageDown and emulated
  touch input in both modes. All three inputs continue to scroll. This checks
  the CSS and input path, not a real lyrics-provider request or physical touch
  hardware. Native select popup styling remains controlled by Chromium/Windows;
  this preference does not redesign the general Dropdown component (#3).
- Light/dark CSS variants and reduced-motion preference combinations retain the
  hidden geometry. This is not a full theme-transition performance benchmark.
- Queue keyboard drag initiation, movement, cancellation and committed reorder
  were exercised. The committed move preserved the current song; the original
  order and position were restored afterward. Separately dispatched handled
  Space/ArrowDown events left playback state and volume unchanged. Native select
  keyboard selection works in both scrollbar modes. Menu/remove remains
  available for user retest.
- The original hide-scrollbars preference is restored after the checks.

Before Queue row stabilization, slow-scroll samples included 4–8 frames over
35 ms per pass, with p95 between 24 and 54 ms in both modes. The first comparison
after stabilization had p95 approximately 12 ms in all four passes and no frame
over 35 ms. This isolates a row-rendering cost rather than attributing the earlier
stutter to hiding the scrollbar. Repeat measurements are stored locally.

The final complete comparison after restart covered Songs, Artists, Albums,
Genres, Queue and Settings at approximately 6–7 ms p95 in all four passes per
page, with zero sampled frames over 35 ms. The restarted window was narrower
than the earlier comparison, so these are separate observations rather than an
additional controlled before/after speedup claim.

Validation: full typecheck, lint, format and 42 targeted tests across preference,
settings persistence, Settings sections, detail scroll, Queue layout/manager,
playback service and shortcut resolution. The
historical full-suite missing-audio-fixture failures are not retested or resolved
by this batch.

## Repeating the check

Start the development app with `REMOTE_DEBUGGING_PORT=9333` and
`V8_INSPECTOR_PORT=5858`, then run:

```powershell
node test/benchmarks/scrollbarPreference.benchmark.cjs
```

Keep source edits/HMR and user interaction paused during the run. The runner
temporarily changes and restores appearance preferences, navigates pages and
injects temporary text fixtures. It does not play audio, fetch lyrics, reorder
the queue or change library files. Results go to the existing ignored
`test/benchmarks/reports/scrollbar-preference.json`. To investigate one route,
set `SCROLLBAR_PAGES=queue`; that writes a separate repeat report. Performance
samples are reported rather than asserted against a machine-specific frame rate.

For user UAT, toggle Settings → Appearance → Hide scrollbars, slowly scroll the
same library and Queue regions in both modes, then restart with the option on.
Check menu actions, Queue drag/reorder and any remaining perceived hesitation.
The default remains Off; no preload delay has been added to startup.
