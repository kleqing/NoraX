import { shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { useRef } from 'react';

// On return, preserve the manual offset through the first playback sync.
// The next active line or an explicit auto-scroll toggle resumes following.
export function useLyricsAutoScroll(songId: number, activeLine: number, enabled = true) {
  const state = useRef({
    songId,
    restored: shouldRestoreScroll(),
    activeLine: null as number | null,
    enabled,
    resumed: false
  });
  const current = state.current;
  if (current.songId !== songId) {
    current.songId = songId;
    current.restored = false;
  }
  if (current.activeLine === null && activeLine >= -1) current.activeLine = activeLine;
  if (
    (activeLine >= -1 && current.activeLine !== null && activeLine !== current.activeLine) ||
    enabled !== current.enabled
  )
    current.resumed = true;
  return enabled && (!current.restored || current.resumed);
}
