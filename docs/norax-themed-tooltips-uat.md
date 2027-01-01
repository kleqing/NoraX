# Themed tooltips — task #18

Implementation prepared from `dev` at `c0235d67`. The user accepted #18 UAT and
authorized its commit on 2027-01-01, after the missing MIT/other link coverage was
completed. The checklist and pending-retest notes below describe that verification
history. The separate Scrolling titles layout follow-up is outside this acceptance.

## Implementation

`TooltipProvider` owns a single overlay. Triggers declare text through
`tooltipProps`; `HelpTooltip` supplies the focusable Settings help button. Event
delegation avoids hooks, floating observers and portals per list row. Positioning
uses direct dependency `@floating-ui/dom` 1.8.1; the formerly proposed
`@floating-ui/react` interaction package is no longer maintained according to its
[official documentation](https://floating-ui.com/docs/usehover).

- Hover opens after 350 ms; keyboard focus opens immediately. Escape dismisses
  the tooltip and consumes that key while leaving focus on the trigger.
- The pointer can cross the 8 px gap into the tooltip. Leaving both ends closes
  it. Clicking an action dismisses its tooltip and retains the action behavior.
- The Lyrics help button supports touch toggle; outside touch closes it. Action
  buttons continue to activate on their first tap.
- `role="tooltip"` and `aria-describedby` identify the current explanation.
  Existing description IDs are preserved. Icon action buttons retain a name
  after removal of native `title`.
- Flip/shift and maximum dimensions keep the overlay inside the viewport, with
  8 px margins and a 360 px maximum width. Text wraps and preserves newlines.
- Light/dark colors and borders use NoraX tokens. The normal portal is a sibling
  of app content under `#root`, outside clipped page/list containers. For body
  portals used by modal dialogs, the tooltip is a child of the outer dialog,
  outside the animated/clipped panel; root inline palette variables synchronize
  while mounted. It does not live under the inert background.
- Opacity transitions take 120 ms; OS reduced motion, app reduced motion and
  the existing battery animation policy suppress them through the app's motion
  class. Position listeners/observers run only while visible; hover-gap pointer
  tracking exists only during that crossing. Timers, subscriptions and ARIA are
  cleaned up on scroll, navigation, trigger removal and provider teardown.

## Migrated groups

- Shared Button, Checkbox and Img tooltip options. Checkbox now displays the
  supplied help string; the previous expression incorrectly replaced it with
  the generic disabled message. A disabled Checkbox with explicit help remains
  focusable for that explanation, while its input stays disabled.
- Settings: Lyrics `?`, startup disabled explanation, Recommendation help,
  Storage segments/timestamp, About build timestamp/GitHub image, statistics and
  playback-rate slider.
- Main, Mini and Fullscreen: shared controls, Queue/Lyrics/window-mode links,
  player titles/artist text/unknown-source indicator, seek and volume sliders.
  Main's extra-settings icon is now a named keyboard-accessible button.
- Follow-up after the user's MIT/link report: MIT has an explicit localized
  App license tooltip; shared Hyperlink uses its destination URL. Converted the
  remaining 42 native DOM/NavLink title attributes, including library labels,
  file paths, diagnostics, release dates, Search/lyrics hints, unavailable artist/
  track links, and Additional Information help. The latter now has a focusable
  help button; the Fullscreen return link has the correct accessible name.

The follow-up audit parsed JSX to distinguish actual DOM tooltip attributes
from semantic component props (song/page/dialog titles). There are no remaining
direct native `title` attributes on intrinsic JSX elements or the DOM-forwarding
NavLink in the renderer source. Semantic component titles and the document/window
title are retained. There is no generic Dropdown redesign (#3) or audio fade
configuration (#19). Tooltip content is plain text; the existing Recommendation
help button still opens its interactive explainer dialog.

## Automated evidence

Follow-up checks: **70 tests / 12 files passed**, including **28 tooltip tests**;
full `npm run typecheck`, lint, format-check and diff check passed. Direct
`electron-vite build` passed for main/preload/renderer; it did not rebuild the
native audio engine or package an installer. The build still reports large
chunks and an ineffective dynamic import for ReleaseNotesPrompt.

The three tooltip test files cover delayed hover/cancellation, focus/blur,
Escape, preservation of ARIA, gap traversal, rapid trigger switching, scroll and
navigation dismissal, touch/outside dismissal, unmount and listener cleanup,
text updates, one overlay with 1,000 buttons, stable list-child render counts,
modal palette synchronization, and viewport boundaries using real positioning
middleware with deterministic geometry. DOM interaction tests use the development
dependency `happy-dom`; positioning calls in the provider tests are mocked.
An additional link regression file uses real English/Vietnamese translations
to verify MIT hover and activation, Hyperlink destination hover, confirmation
retention, keyboard/direct opening, and Additional Information keyboard help.

The automated checks verify behavior and allocation structure. They are not measured
before/after scroll frame timings, real Chromium rendering, hardware touch,
screen-reader qualification, or a packaged-installer test.

## Focused live follow-up

After the user's missing-link report, Windows Computer Use checked the debug app
on the real profile at `http://localhost:5173/#/main-player/settings`. MIT displayed
the themed `App license` tooltip after focus restoration and opened its license
dialog. Shift+Tab to Oto Music and Nora displayed their full destination URLs in
themed overlays. Enter on Nora opened the correct link-confirmation dialog; that
dialog was dismissed without opening the external site. The app is left at
Settings → About for user retest. This focused check does not qualify all newly
migrated library/path hints or all themes/window sizes.

## First user UAT

Run `npm run dev` from the repository (restart the dev process if dependency
changes have not been picked up). Keep that debug app open if a problem appears
so the agent can reproduce it after your report, per the agreed workflow.

1. In Settings → Lyrics, hover the `?`, then leave before 350 ms. The first hover
   should show themed multiline text; the quick pass should show nothing later.
2. Move from `?` into the tooltip slowly. Use Tab to focus the help button, then
   Escape and Tab away. Focus should remain predictable; no second native tooltip
   should appear. Check the Recommendation help and its explainer dialog too.
3. Switch light/dark and dynamic theme. Inspect Storage, About, the startup
   disabled explanation, and an open tooltip when changing the palette.
   In About specifically, hover MIT, Nora, Oto Music and the contact link;
   confirm the MIT license prompt and URL confirmation still open correctly.
4. Inspect controls at the top/bottom/right edges in Main, Mini and Fullscreen.
   Resize the window and try your normal DPI/zoom. Tooltips should stay readable,
   in the window, and clear of the trigger where there is enough space.
5. Hover a list action, then scroll/navigate away before it opens. Open and close
   a prompt. There should be no orphan tooltip, delayed tooltip from the old page,
   blocked action, or unexpected Queue/playback/selection change.
6. Enable reduced motion (and battery animation reduction when applicable).
   Tooltip behavior should remain, with no opacity animation. If touch is
   available, try the help toggle and outside dismissal.

The user has now accepted the implemented #18 group. This acceptance does not
qualify every possible display/library configuration or a packaged installer.
