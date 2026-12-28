# Navigation and playback task status

## #15 — Similar Tracks synchronization

Implemented. Playing a similar track or Play all navigates to the successfully
loaded song's detail page. Back returns to the previous detail page. Normal
player skips do not change the viewed route.

## #16 — Navigation scroll restoration

**Partial UAT — in progress.** Songs passed the reported UAT. Artists works
in the latest reported UAT and remains half-done pending repeated checks.
Albums restores scroll correctly in the latest reported UAT, with a brief
flash on Back. The initial row restoration was adjusted to address the flash
and still needs UAT. Verify responsive layouts and repeated Back/Forward.

## #17 — Optional scrolling titles

Implemented with a default-off preference. Long titles in Now Playing,
Mini Player, Fullscreen Player and Song Info can scroll. Reduced motion
and the battery animation preference are respected.
