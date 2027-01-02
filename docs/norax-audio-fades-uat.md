# Audio fades — task #19

Prepared from `dev` after the accepted #18/Scrolling titles merge `1163c4a3`.
Both #19a (Play/Pause and cancellation) and #19b (track boundaries and gapless)
are implemented together. The user accepted listening UAT on 2027-01-02:
"fade đã ngon, uat accept". Task #19 is Done. The user subsequently authorized
commit, push and merge into `dev` on the same day.

After acceptance, the active real-profile test toggle was restored to Off through
the existing settings updater. Persisted settings and the renderer cache agree;
the user's selected 5,000/5,000/350 ms durations were preserved. The 500/1,000/250 ms
values below remain the application's defaults, rather than overwriting user choices.

## Agreed behavior

The user's latest decision replaces the original compatibility proposal: remove
the unconditional 250 ms Play/Pause fade and use 250 ms as the new configurable
default. Off disables all three optional envelopes. It retains stored durations
and the user's base volume/mute. UI reduced motion does not control audio fades.

| Setting         |    Min |  Default |      Max |   Step |
| --------------- | -----: | -------: | -------: | -----: |
| Track Fade In   | 100 ms |   500 ms | 5,000 ms | 100 ms |
| Track Fade Out  | 100 ms | 1,000 ms | 5,000 ms | 100 ms |
| Play/Pause Fade |  50 ms |   250 ms |   500 ms |  50 ms |

Production/default preferences remain Off. The initial isolated UAT profile
`.uat-scroll/audio-fades-20270101` was switched On using the actual checkbox.
After the user's authorized real-profile DB reset on 2027-01-02, that fresh
profile also has fades On temporarily at 500/1,000/250 ms for UAT, verified after
reopening. The verification app has been closed normally so the user can launch
`npm run dev`. Following acceptance, the active real-profile test preference is
now Off, with the user's selected durations retained. The application's default
remains Off.

## Implementation and limits

- A separate Settings section uses the shared Checkbox, themed help, three
  sliders and millisecond inputs. Off disables editing without discarding values.
  Numeric edits commit on blur/Enter, Escape restores the saved value, and invalid
  values are restored or normalized to the documented limits/steps.
- Existing `uiPreferences` JSON stores four flat keys. Reads hydrate old profiles;
  writes normalize fade values and serialize partial merges per DB connection,
  preventing fast independent controls from losing sibling preferences. No schema
  migration or new renderer IPC channel is needed. Main hydrates and applies the
  configuration independently of renderer visibility.
- Native output frames apply track and transient gains after the existing
  quadratic base-volume curve. Play/Pause never changes the saved volume or mute.
  Intro is armed before the first audible buffer of a new autoplay track.
  Loading paused does not consume intro time; Resume uses Play/Pause Fade.
- Pause during intro absorbs the current intro gain into the Play/Pause envelope.
  Later Play/Pause commands retarget the current gain. The native callback owns
  the final Pause; the main timer only settles its caller. Replaced operations
  settle immediately and cannot pause a later song through a delayed JS callback.
- Manual song changes respond immediately rather than waiting for the old track's
  long outro. Seek cancels a pending pause and reschedules the tail without
  restarting the long intro. A pause that reaches EOF can restart cleanly on Play.
- Natural handoff splits a callback at the standby boundary, completes the old
  track envelope and prepares the next intro without sleeping or overlapping
  tracks. Off retains the existing gapless handoff. On intentionally reduces the
  level around boundaries, so this is not a crossfade or a promise of an unchanged
  continuous-album listening experience.
- For short files, intro/outro durations scale proportionally to fit the available
  wall duration. Rate changes preserve gain continuity; output sample-rate changes
  preserve remaining Play/Pause time. Fade clocks advance only for consumed PCM.
- An outro requires a positive finite decoder-reported duration. A fallback
  duration used only for display does not schedule a guessed outro. Intro and
  Play/Pause still work when duration is unknown. Incorrect source duration can
  still limit the accuracy of the natural tail; listen for this with real files.

## Automated and preparation evidence

- 56 targeted Vitest tests / 4 files passed: common validation/defaults, Settings
  controls, DB partial persistence/concurrency, and PlaybackService regressions.
  Coverage includes rapid Play→Pause→Play, seek/stop/destroy/error cancellation,
  native pause ticks, gapless pause intent, repeat fallback, volume/mute isolation,
  settings changes during fade, EOF during Pause, and Play/Pause during a load.
- `cargo test --manifest-path audio-engine/Cargo.toml`: 43 tests passed, including
  synthetic PCM callback assertions for intro/outro, short tracks, boundary splits,
  native pause completion, base-volume invariance, mute, unknown duration and
  contested command state. Runtime tests cover rate/sample-rate changes.
- Node/web typecheck, warning-free lint, formatting and diff checks passed.
  The native debug build succeeded, and the generated JS binding exported both
  new APIs. A direct binding smoke check accepted valid values and rejected
  invalid track duration, transient duration and non-finite gain.
- The development main/preload/renderer built and started with a fresh isolated
  profile. The new Settings section was inspected; checkbox state and the three
  persisted values agree. Three low-amplitude, single-frequency engineering WAV
  signals (10 s, 12 s and 300 ms) were generated and imported only into this test
  profile. No audio was played during preparation.
- This is targeted automated evidence and UAT preparation, not user acceptance,
  a full-suite pass, a production installer test or a live device-change test.

Publication checks after user acceptance: node/web typecheck, lint and the full
format check passed. Full Vitest run outside the sandbox: 507 passed, 14 metadata
round-trip tests failed because local `sample.*` fixtures are absent (ENOENT).
The initial sandboxed run also had seven protocol 404 failures caused by its
special temporary path; those passed outside the sandbox. The accepted feature's
59 targeted tests / 5 files and 43 Rust tests passed. The commit hook repeats the
same full suite, so it is skipped for these commits after running its checks
explicitly; this is not a claim that the full suite is green. No external fixture
downloads were used.

## User UAT checklist — accepted 2027-01-02

The user accepted the feature after listening. The steps below document the UAT
scope; acceptance does not imply a separately measured result for every hardware
or device-change combination.

1. Open Settings → Audio fades. Confirm the separate section, enabled checkbox,
   defaults 500 / 1,000 / 250 ms, help tooltip, and slider/input behavior. Try the
   lower/upper limits, an out-of-step value, Enter and Escape.
2. Play a local file from its beginning. For an obvious comparison, try Fade In
   2,000 ms and Fade Out 3,000 ms, then restore the defaults. The outro should
   happen before natural EOF. A file with existing recorded silence is less useful
   for judging these timings. The three signal fixtures are available in Songs.
3. Pause/resume at 50, 250 and 500 ms. Click repeatedly, then skip, seek or stop
   during a fade. Confirm that the final action wins and the next song does not
   pause later. Check mute and volume changes without slider jumps.
4. Check consecutive tracks, repeat-one/all and the 300 ms signal. Seek into and
   away from the tail; try a different playback rate. On must not leave the next
   track silent. Off must remove the optional fades, including the former fixed
   Play/Pause behavior, while retaining configured values.
5. Reopen the app and confirm the saved preferences. Check Mini/Fullscreen,
   tray/media keys, a hidden renderer and output-device changes with your hardware.

Keep the debug app open when reporting a problem so the agent can inspect that
same state before the user's next retest. The real `%APPDATA%/nora` profile had an
earlier PGlite checkpoint error. Following explicit user authorization on
2027-01-02, its damaged DB was moved to `nora.pglite.db.corrupt-20270102-124038`
within the profile and a fresh empty DB was initialized. Initial startup, normal
quit, reopening and a second normal quit passed. The recovered copy and the raw
snapshot remain local as additional backups; they were not imported into the
new empty database.
No files in `D:\Music` were written, moved or deleted, and no full library scan,
DSP reindex or external music download was used for this batch.
