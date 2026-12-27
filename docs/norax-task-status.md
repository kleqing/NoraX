# Navigation and playback task status

## #15 — Similar Tracks synchronization

Implemented. Playing a similar track or Play all navigates to the successfully
loaded song's detail page. Back returns to the previous detail page. Normal
player skips do not change the viewed route.

## #16 — Navigation scroll restoration

**Deferred — known regression.** The attempted restoration changes caused
black frames, incorrect scroll positions and broken album grid layouts.
The implementation was reverted to the dev baseline. Further work needs
Electron verification of Back/Forward, responsive grids, and deep scrolling
before enabling a new restoration mechanism.

## #17 — Optional scrolling titles

Implemented with a default-off preference. Long titles in Now Playing,
Mini Player, Fullscreen Player and Song Info can scroll. Reduced motion
and the battery animation preference are respected.
