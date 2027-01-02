import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const engineCallbacks: Record<string, ((...args: unknown[]) => void) | undefined> = {};

vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => [] },
  app: { getPath: () => 'C:\\tmp' }
}));

vi.mock('../../../../src/main/db/db', () => ({
  db: {}
}));

vi.mock('../../../../src/main/fs/resolveFilePaths', () => ({
  removeDefaultAppProtocolFromFilePath: (p: string) =>
    p.replace(/^nora:[/\\]+localfiles[/\\]+/i, '').split('?')[0]
}));

vi.mock('../../../../src/main/core/audioEngine', () => ({
  default: {
    load: vi.fn().mockResolvedValue({ durationSecs: 180, sampleRate: 44100, channels: 2 }),
    preload: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    seek: vi.fn(),
    setVolume: vi.fn(),
    setVolumeWithRamp: vi.fn(),
    configureAudioFades: vi.fn(),
    setPlaybackEnvelope: vi.fn(),
    isPlaying: vi.fn().mockReturnValue(false),
    isEnded: vi.fn().mockReturnValue(false),
    getPosition: vi.fn().mockReturnValue(12),
    getDuration: vi.fn().mockReturnValue(180),
    setDevice: vi.fn(),
    setPlaybackRate: vi.fn(),
    setEqGains: vi.fn(),
    setPlaybackStatus: vi.fn(),
    onEnded: vi.fn((cb) => {
      engineCallbacks.ended = cb;
    }),
    onTransitioned: vi.fn((cb) => {
      engineCallbacks.transitioned = cb;
    }),
    onError: vi.fn((cb) => {
      engineCallbacks.error = cb;
    }),
    onTick: vi.fn((cb) => {
      engineCallbacks.tick = cb;
    }),
    onDevicesChanged: vi.fn((cb) => {
      engineCallbacks.devices = cb;
    })
  }
}));

vi.mock('../../../../src/main/core/sendAudioData', () => ({
  default: vi.fn(async (songId: number) => ({
    songId,
    title: `Song ${songId}`,
    artists: [{ artistId: 1, name: 'Artist' }],
    duration: 180,
    path: `nora://localfiles/C:/music/${songId}.mp3`,
    reaction: 'neutral',
    isKnownSource: true,
    isBlacklisted: false
  })),
  recordSongPlayback: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('../../../../src/main/core/sendAudioDataFromPath', () => ({
  default: vi.fn(async (filePath: string) => ({
    songId: 999,
    title: 'External Song',
    duration: 120,
    path: filePath,
    reaction: 'neutral',
    isKnownSource: false,
    isBlacklisted: false
  }))
}));

vi.mock('../../../../src/main/db/queries/playback', () => ({
  getPlaybackPreferences: vi.fn().mockResolvedValue({
    id: 1,
    volume: 65,
    isMuted: false,
    repeatMode: 'false',
    isShuffling: false,
    playbackRate: 1.0,
    selectedAudioDevice: ''
  }),
  getPlaybackSession: vi.fn().mockResolvedValue({
    id: 1,
    currentSongId: 10,
    stoppedPosition: 25
  }),
  getPlaybackQueue: vi.fn().mockResolvedValue({
    id: 1,
    position: 0,
    songIds: [10, 20, 30],
    queueBeforeShuffle: null,
    metadata: { queueType: 'songs' }
  }),
  updatePlaybackPreferences: vi.fn().mockResolvedValue(undefined),
  updatePlaybackSession: vi.fn().mockResolvedValue(undefined),
  updatePlaybackQueue: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('../../../../src/main/db/queries/userPreferences', () => ({
  getUserEqualizerPreset: vi.fn().mockResolvedValue(null)
}));

vi.mock('../../../../src/main/db/queries/settings', () => ({
  getUserSettings: vi.fn().mockResolvedValue({ enableSmartAutoPlay: false })
}));

vi.mock('../../../../src/main/db/queries/songs', () => ({
  getAllSongs: vi.fn().mockResolvedValue({ data: [] })
}));

vi.mock('../../../../src/main/recommendations/recommendationEngine', () => ({
  getSongRadioQueue: vi.fn().mockResolvedValue([])
}));

vi.mock('../../../../src/main/core/updateSongListeningData', () => ({
  default: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('../../../../src/main/other/discordRPC', () => ({
  clearDiscordRpcActivity: vi.fn(),
  setDiscordRpcActivity: vi.fn()
}));

vi.mock('../../../../src/main/logger', () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn()
  }
}));

import audioEngine from '../../../../src/main/core/audioEngine';
import sendAudioData, { recordSongPlayback } from '../../../../src/main/core/sendAudioData';
import { getUserSettings } from '../../../../src/main/db/queries/settings';
import { PlaybackService } from '../../../../src/main/playback/PlaybackService';
import { getSongRadioQueue } from '../../../../src/main/recommendations/recommendationEngine';

const flushMicrotasks = () => new Promise((resolve) => setTimeout(resolve, 15));

type SongData = Awaited<ReturnType<typeof sendAudioData>>;
type AudioMeta = Awaited<ReturnType<typeof audioEngine.load>>;

const makeSongData = (songId: number): SongData => ({
  songId,
  title: `Song ${songId}`,
  artists: [{ artistId: 1, name: 'Artist' }],
  duration: 180,
  path: `nora://localfiles/C:/music/${songId}.mp3`,
  reaction: 'neutral',
  isKnownSource: true,
  isBlacklisted: false
});

const createDeferred = <T>() => {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });
  return { promise, resolve: resolvePromise, reject: rejectPromise };
};

const defaultAudioMeta: AudioMeta = { durationSecs: 180, sampleRate: 44100, channels: 2 };

describe('PlaybackService', () => {
  let service: PlaybackService;
  let sentEvents: Array<{ channel: string; payload: unknown }>;
  let sentNotifications: Array<{ messageCode: string; data?: Record<string, unknown> }>;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(audioEngine.isPlaying).mockReturnValue(false);
    vi.mocked(audioEngine.isEnded).mockReturnValue(false);
    vi.mocked(getUserSettings).mockResolvedValue({ enableSmartAutoPlay: false } as never);
    vi.mocked(getSongRadioQueue).mockResolvedValue([]);
    sentEvents = [];
    sentNotifications = [];
    service = new PlaybackService();
    service.configure({
      sendToRenderer: (channel, payload) => {
        sentEvents.push({ channel, payload });
      },
      sendNotification: (messageCode, data) => {
        sentNotifications.push({ messageCode, data });
      }
    });
    await service.initialize();
  });

  afterEach(() => {
    service.destroy();
    vi.useRealTimers();
    vi.mocked(audioEngine.load).mockReset().mockResolvedValue(defaultAudioMeta);
    vi.mocked(sendAudioData)
      .mockReset()
      .mockImplementation(async (songId: number) => makeSongData(songId));
  });

  it('hydrates preferences, queue, and restores paused session song at stoppedPosition', () => {
    const state = service.getStateSnapshot();
    expect(state.volume).toBe(65);
    expect(state.isPlaying).toBe(false);
    expect(state.currentSong?.songId).toBe(10);
    expect(state.position).toBe(25);
    expect(audioEngine.seek).toHaveBeenCalledWith(25);
    expect(audioEngine.preload).toHaveBeenCalled();
  });

  it('gates 100ms positionTick IPC events on renderer visibility', () => {
    sentEvents = [];
    service.setRendererVisible(false);
    engineCallbacks.tick?.({ position: 30, timestampMs: 1000, isPlaying: true });
    expect(sentEvents.filter((e) => e.channel === 'playback/positionTick')).toHaveLength(0);

    service.setRendererVisible(true);
    const ticks = sentEvents.filter((e) => e.channel === 'playback/positionTick');
    expect(ticks.length).toBeGreaterThanOrEqual(1);
    expect((ticks[ticks.length - 1].payload as { position: number }).position).toBe(30);
  });

  it('advances queue on track end and preloads next track', async () => {
    await service.playSong(10, true);
    vi.clearAllMocks();

    await engineCallbacks.ended?.();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(service.queue.currentSongId).toBe(20);
    expect(audioEngine.load).toHaveBeenCalled();
  });

  it('keeps playback active and does not reload with autoPlay=false on gapless transition', async () => {
    await service.playSong(10, true);
    await new Promise((resolve) => setTimeout(resolve, 10));
    vi.clearAllMocks();

    await engineCallbacks.transitioned?.('C:/music/20.mp3');
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(service.queue.currentSongId).toBe(20);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
    expect(audioEngine.load).not.toHaveBeenCalled();
    expect(audioEngine.preload).toHaveBeenCalled();
  });

  it('rewinds queue to track 1 paused without recording history and notifies when last song ends', async () => {
    await service.playSong(30, true);
    await flushMicrotasks();
    vi.clearAllMocks();

    await engineCallbacks.ended?.();
    await flushMicrotasks();

    expect(service.queue.position).toBe(0);
    expect(service.queue.currentSongId).toBe(10);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(sendAudioData).toHaveBeenCalledWith(10, false);
    expect(audioEngine.load).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ autoPlay: false })
    );
    expect(sentNotifications).toContainEqual({
      messageCode: 'QUEUE_RESTARTED_FROM_TOP',
      data: undefined
    });
  });

  it('rewinds queue to track 1 paused and notifies on manual skipForward at last song', async () => {
    await service.playSong(30, true);
    await flushMicrotasks();
    vi.clearAllMocks();

    await service.skipForward('USER_SKIP');
    await flushMicrotasks();

    expect(service.queue.position).toBe(0);
    expect(service.queue.currentSongId).toBe(10);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(sendAudioData).toHaveBeenCalledWith(10, false);
    expect(sentNotifications).toContainEqual({
      messageCode: 'QUEUE_RESTARTED_FROM_TOP',
      data: undefined
    });
  });

  it('handles 1-song queue with repeat-all and repeat-off on natural end and manual skip', async () => {
    service.queue.replaceQueue([42], 0);
    await service.playSong(42, true);
    await flushMicrotasks();

    // Repeat All enabled on 1-song queue -> seeks to 0 and keeps playing
    service.setRepeatMode('repeat');
    await flushMicrotasks();
    vi.clearAllMocks();

    await engineCallbacks.ended?.();
    await flushMicrotasks();
    expect(audioEngine.seek).toHaveBeenCalledWith(0);
    expect(audioEngine.resume).toHaveBeenCalled();
    expect(service.getStateSnapshot().isPlaying).toBe(true);

    // Repeat Off on 1-song queue -> pauses at 0:00 and notifies
    service.setRepeatMode('false');
    await flushMicrotasks();
    vi.clearAllMocks();

    await service.skipForward('USER_SKIP');
    await flushMicrotasks();
    expect(audioEngine.pause).toHaveBeenCalled();
    expect(audioEngine.seek).toHaveBeenCalledWith(0);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(sentNotifications).toContainEqual({
      messageCode: 'QUEUE_RESTARTED_FROM_TOP',
      data: undefined
    });
  });

  it('eagerly preloads Smart Auto-Play without mutating queue until gapless transition', async () => {
    vi.mocked(getUserSettings).mockResolvedValue({ enableSmartAutoPlay: true } as never);
    vi.mocked(getSongRadioQueue).mockResolvedValue([101, 102, 103]);

    await service.playSong(30, true);
    await flushMicrotasks();

    expect(getSongRadioQueue).toHaveBeenCalledWith(30, 10);
    expect(service.queue.songIds).toEqual([10, 20, 30]);
    expect(service.getStateSnapshot().upNextSong?.songId).toBe(101);
    expect(audioEngine.preload).toHaveBeenCalledWith('C:/music/101.mp3', 180);

    await engineCallbacks.transitioned?.('C:/music/101.mp3');
    await flushMicrotasks();

    expect(service.queue.songIds).toEqual([10, 20, 30, 101, 102, 103]);
    expect(service.queue.currentSongId).toBe(101);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('commits buffered Smart Auto-Play tracks on manual skipForward from last song', async () => {
    vi.mocked(getUserSettings).mockResolvedValue({ enableSmartAutoPlay: true } as never);
    vi.mocked(getSongRadioQueue).mockResolvedValue([201, 202]);

    await service.playSong(30, true);
    await flushMicrotasks();
    expect(service.queue.songIds).toEqual([10, 20, 30]);

    vi.clearAllMocks();
    await service.skipForward('USER_SKIP');
    await flushMicrotasks();

    expect(getSongRadioQueue).not.toHaveBeenCalled();
    expect(service.queue.songIds).toEqual([10, 20, 30, 201, 202]);
    expect(service.queue.currentSongId).toBe(201);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('clears buffered Smart Auto-Play preload when refreshNextTrackPreload is called after disabling', async () => {
    vi.mocked(getUserSettings).mockResolvedValue({ enableSmartAutoPlay: true } as never);
    vi.mocked(getSongRadioQueue).mockResolvedValue([301, 302]);

    await service.playSong(30, true);
    await flushMicrotasks();
    expect(service.getStateSnapshot().upNextSong?.songId).toBe(301);

    vi.mocked(getUserSettings).mockResolvedValue({ enableSmartAutoPlay: false } as never);
    await service.refreshNextTrackPreload();
    await flushMicrotasks();

    expect(service.getStateSnapshot().upNextSong).toBeNull();

    // Even if engine fires transitioned from stale standby slot, it rewinds instead of playing 301
    await engineCallbacks.transitioned?.('C:/music/301.mp3');
    await flushMicrotasks();
    expect(service.queue.position).toBe(0);
    expect(service.queue.currentSongId).toBe(10);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
  });

  it('waits for in-flight initialize() in whenReady() and broadcasts state/queue on completion', async () => {
    const freshService = new PlaybackService();
    const sentEvents: Array<{ channel: string; payload: unknown }> = [];
    freshService.configure({
      sendToRenderer: (channel, payload) => {
        sentEvents.push({ channel, payload });
      }
    });

    let resolveEqualizer!: (value: null) => void;
    const { getUserEqualizerPreset } =
      await import('../../../../src/main/db/queries/userPreferences');
    vi.mocked(getUserEqualizerPreset).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveEqualizer = resolve;
        })
    );

    const initPromise = freshService.initialize();
    let readyResolved = false;
    const readyPromise = (async () => {
      await freshService.whenReady();
      readyResolved = true;
    })();

    await flushMicrotasks();
    expect(readyResolved).toBe(false);

    resolveEqualizer(null);
    await Promise.all([initPromise, readyPromise]);

    expect(readyResolved).toBe(true);
    expect(sentEvents.map((e) => e.channel)).toContain('playback/stateChanged');
    expect(sentEvents.map((e) => e.channel)).toContain('playback/queueChanged');

    // Subsequent whenReady() resolves immediately
    await expect(freshService.whenReady()).resolves.toBeUndefined();
  });

  it('updates current song reaction and auto-skips on dislike only when next track is available', async () => {
    await service.playSong(10, true);
    await flushMicrotasks();

    service.updateCurrentSongReaction('liked');
    expect(service.getStateSnapshot().currentSong?.reaction).toBe('liked');

    service.updateCurrentSongReaction('disliked');
    expect(service.getStateSnapshot().currentSong?.reaction).toBe('disliked');

    // Queue is [10, 20, 30] at index 0 -> should skip to 20
    const skipped = await service.skipForwardIfNextAvailable();
    await flushMicrotasks();
    expect(skipped).toBe(true);
    expect(service.getStateSnapshot().currentSong?.songId).toBe(20);

    // Move to last song (index 2) with repeat=false and smartAutoPlay=false -> should NOT skip
    await service.playSong(30, true);
    await flushMicrotasks();
    const skippedAtEnd = await service.skipForwardIfNextAvailable();
    expect(skippedAtEnd).toBe(false);
    expect(service.getStateSnapshot().currentSong?.songId).toBe(30);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('keeps the latest playSong request when sendAudioData resolves out of order', async () => {
    await flushMicrotasks();
    vi.clearAllMocks();
    const pendingSends = new Map<number, ReturnType<typeof createDeferred<SongData>>>();
    for (const songId of [101, 102, 103]) {
      pendingSends.set(songId, createDeferred<SongData>());
    }
    vi.mocked(sendAudioData).mockImplementation(
      (songId) => pendingSends.get(songId)?.promise ?? Promise.resolve(makeSongData(songId))
    );

    const requestA = service.playSong(101, true);
    const requestB = service.playSong(102, true);
    const requestC = service.playSong(103, true);

    // Resolve the latest request first, then let the two stale requests finish out of order.
    pendingSends.get(103)!.resolve(makeSongData(103));
    await flushMicrotasks();
    expect(service.getStateSnapshot().currentSong?.songId).toBe(103);

    pendingSends.get(102)!.resolve(makeSongData(102));
    pendingSends.get(101)!.resolve(makeSongData(101));

    const [resultA, resultB, resultC] = await Promise.all([requestA, requestB, requestC]);
    expect(resultC.songId).toBe(103);
    expect(resultB.songId).toBe(103);
    expect(resultA.songId).toBe(103);

    expect(vi.mocked(audioEngine.load)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(audioEngine.load).mock.calls[0][0]).toContain('103.mp3');
    expect(service.getStateSnapshot().currentSong?.songId).toBe(103);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
    expect(recordSongPlayback).toHaveBeenCalledTimes(1);
    expect(recordSongPlayback).toHaveBeenCalledWith(103, expect.objectContaining({ songId: 103 }));
  });

  it('serializes native loads and never publishes a stale in-flight load result', async () => {
    await flushMicrotasks();
    vi.clearAllMocks();
    const pendingSendA = createDeferred<SongData>();
    vi.mocked(sendAudioData).mockImplementation((songId) => {
      if (songId === 101) return pendingSendA.promise;
      return Promise.resolve(makeSongData(songId));
    });

    const pendingLoadA = createDeferred<AudioMeta>();
    const pendingLoadB = createDeferred<AudioMeta>();
    let activeNativeLoads = 0;
    let maxActiveNativeLoads = 0;
    vi.mocked(audioEngine.load).mockImplementation(async (filePath) => {
      activeNativeLoads += 1;
      maxActiveNativeLoads = Math.max(maxActiveNativeLoads, activeNativeLoads);
      try {
        return await (filePath.includes('101.mp3') ? pendingLoadA.promise : pendingLoadB.promise);
      } finally {
        activeNativeLoads -= 1;
      }
    });

    const requestA = service.playSong(101, true);
    pendingSendA.resolve(makeSongData(101));
    await flushMicrotasks();
    expect(vi.mocked(audioEngine.load)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(audioEngine.load).mock.calls[0][0]).toContain('101.mp3');

    const requestB = service.playSong(102, true);
    await flushMicrotasks();
    // B's native load is queued behind A instead of running concurrently.
    expect(vi.mocked(audioEngine.load)).toHaveBeenCalledTimes(1);
    expect(maxActiveNativeLoads).toBe(1);

    pendingLoadA.resolve({ durationSecs: 111, sampleRate: 44100, channels: 2 });
    await flushMicrotasks();
    // A is stale: it must not publish state or history, and B now starts loading.
    expect(service.getStateSnapshot().currentSong?.songId).toBe(10);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(vi.mocked(audioEngine.load)).toHaveBeenCalledTimes(2);
    expect(vi.mocked(audioEngine.load).mock.calls[1][0]).toContain('102.mp3');
    expect(recordSongPlayback).not.toHaveBeenCalledWith(101, expect.anything());

    pendingLoadB.resolve({ durationSecs: 222, sampleRate: 44100, channels: 2 });
    const [resultA, resultB] = await Promise.all([requestA, requestB]);
    expect(resultA.songId).toBe(102);
    expect(resultB.songId).toBe(102);
    expect(maxActiveNativeLoads).toBe(1);

    const state = service.getStateSnapshot();
    expect(state.currentSong?.songId).toBe(102);
    expect(state.isPlaying).toBe(true);
    expect(state.duration).toBe(222);
    expect(recordSongPlayback).toHaveBeenCalledWith(102, expect.objectContaining({ songId: 102 }));
  });

  it('does not let a stale native load rejection break the newer queued load', async () => {
    await flushMicrotasks();
    vi.clearAllMocks();
    const pendingSendA = createDeferred<SongData>();
    vi.mocked(sendAudioData).mockImplementation((songId) => {
      if (songId === 101) return pendingSendA.promise;
      return Promise.resolve(makeSongData(songId));
    });

    const pendingLoadA = createDeferred<AudioMeta>();
    let loadCallCount = 0;
    vi.mocked(audioEngine.load).mockImplementation(async () => {
      loadCallCount += 1;
      if (loadCallCount === 1) return pendingLoadA.promise;
      return defaultAudioMeta;
    });

    const requestA = service.playSong(101, true);
    pendingSendA.resolve(makeSongData(101));
    await flushMicrotasks();
    const requestB = service.playSong(102, true);
    await flushMicrotasks();

    pendingLoadA.reject(new Error('stale decode failure'));
    const [resultA, resultB] = await Promise.all([requestA, requestB]);

    expect(resultA.songId).toBe(102);
    expect(resultB.songId).toBe(102);
    expect(vi.mocked(audioEngine.load)).toHaveBeenCalledTimes(2);
    expect(service.getStateSnapshot().currentSong?.songId).toBe(102);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('ignores a stale sendAudioData rejection when a newer playSong request is active', async () => {
    await flushMicrotasks();
    vi.clearAllMocks();
    const pendingSendA = createDeferred<SongData>();
    vi.mocked(sendAudioData).mockImplementation((songId) => {
      if (songId === 101) return pendingSendA.promise;
      return Promise.resolve(makeSongData(songId));
    });

    const requestA = service.playSong(101, true);
    const requestB = service.playSong(102, true);
    pendingSendA.reject(new Error('stale metadata failure'));

    const [resultA, resultB] = await Promise.all([requestA, requestB]);
    expect(resultA.songId).toBe(102);
    expect(resultB.songId).toBe(102);
    expect(service.getStateSnapshot().currentSong?.songId).toBe(102);
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('playSong moves the queue position without duplicate loading and awaits the selected song', async () => {
    await flushMicrotasks();
    vi.clearAllMocks();

    const result = await service.playSong(20, true);
    await flushMicrotasks();

    expect(result.songId).toBe(20);
    expect(service.queue.currentSongId).toBe(20);
    expect(service.getStateSnapshot().currentSong?.songId).toBe(20);
    expect(vi.mocked(audioEngine.load)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(audioEngine.load).mock.calls[0][0]).toContain('20.mp3');
    expect(recordSongPlayback).toHaveBeenCalledWith(20, expect.objectContaining({ songId: 20 }));
  });

  it('discards stale preload results after playback moves to another track', async () => {
    await flushMicrotasks();
    vi.clearAllMocks();

    const stalePreload = createDeferred<SongData>();
    let useStalePreload = true;
    vi.mocked(sendAudioData).mockImplementation((songId) => {
      if (songId === 30 && useStalePreload) {
        useStalePreload = false;
        return stalePreload.promise;
      }
      return Promise.resolve(makeSongData(songId));
    });

    await service.playSong(20, true);
    await flushMicrotasks();
    expect(vi.mocked(sendAudioData)).toHaveBeenCalledWith(30, false);

    await service.playSong(30, true);
    await flushMicrotasks();
    expect(service.getStateSnapshot().upNextSong).toBeNull();

    stalePreload.resolve(makeSongData(30));
    await flushMicrotasks();

    expect(service.getStateSnapshot().upNextSong).toBeNull();
    expect(vi.mocked(audioEngine.preload)).not.toHaveBeenCalledWith('C:/music/30.mp3', 180);
  });

  it('keeps all optional fades off by default and removes the old unconditional 250ms ramp', async () => {
    expect(audioEngine.configureAudioFades).toHaveBeenCalledWith(false, 500, 1000);
    vi.clearAllMocks();
    await service.play();
    await service.pause();
    expect(audioEngine.resume).toHaveBeenCalledOnce();
    expect(audioEngine.pause).toHaveBeenCalledOnce();
    expect(audioEngine.setVolumeWithRamp).not.toHaveBeenCalled();
    expect(
      vi.mocked(audioEngine.setPlaybackEnvelope).mock.calls.every((call) => call[1] === 0)
    ).toBe(true);
    expect(service.getStateSnapshot().volume).toBe(65);
  });

  it('uses the configured 250ms default only when enabled and prepares gain before resume', async () => {
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    vi.clearAllMocks();
    let settled = false;
    const playing = service.play().then(() => {
      settled = true;
      return undefined;
    });
    expect(audioEngine.setPlaybackEnvelope).toHaveBeenNthCalledWith(1, 0, 0, false);
    expect(audioEngine.setPlaybackEnvelope).toHaveBeenNthCalledWith(2, 1, 250, false);
    expect(vi.mocked(audioEngine.setPlaybackEnvelope).mock.invocationCallOrder[1]).toBeLessThan(
      vi.mocked(audioEngine.resume).mock.invocationCallOrder[0]
    );
    await vi.advanceTimersByTimeAsync(249);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await playing;
    expect(settled).toBe(true);
  });

  it('settles replaced Play/Pause commands and retargets a playing native envelope without resetting gain', async () => {
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true, playPauseFadeMs: 400 });
    const first = service.play();
    vi.mocked(audioEngine.isPlaying).mockReturnValue(true);
    const paused = service.pause();
    await first;
    vi.mocked(audioEngine.setPlaybackEnvelope).mockClear();
    const last = service.play();
    await paused;
    expect(audioEngine.setPlaybackEnvelope).toHaveBeenCalledExactlyOnceWith(1, 400, false);
    await vi.advanceTimersByTimeAsync(1000);
    await last;
    expect(audioEngine.pause).not.toHaveBeenCalled();
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('keeps the pause request authoritative while native renders its tail', async () => {
    await service.playSong(10, true);
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const paused = service.pause();
    engineCallbacks.tick?.({ position: 13, timestampMs: 1, isPlaying: true });
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    await vi.advanceTimersByTimeAsync(250);
    await paused;
    engineCallbacks.tick?.({ position: 14, timestampMs: 2, isPlaying: true });
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    engineCallbacks.tick?.({ position: 14, timestampMs: 3, isPlaying: false });
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(audioEngine.setPlaybackEnvelope).toHaveBeenCalledWith(0, 250, true);
    expect(audioEngine.pause).not.toHaveBeenCalled();
  });

  it('cancels a pending native pause on seek and settles its caller', async () => {
    await service.playSong(10, true);
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const paused = service.pause();
    service.seek(44);
    await paused;
    await vi.advanceTimersByTimeAsync(1000);
    expect(audioEngine.pause).toHaveBeenCalledOnce();
    expect(audioEngine.seek).toHaveBeenLastCalledWith(44);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
  });

  it.each(['stop', 'destroy'] as const)(
    'settles the active fade on %s without waiting for its timer',
    async (method) => {
      vi.useFakeTimers();
      service.configureAudioFades({ enableAudioFades: true, playPauseFadeMs: 500 });
      const command = service.play();
      service[method]();
      await command;
      await vi.advanceTimersByTimeAsync(600);
      expect(audioEngine.pause).not.toHaveBeenCalled();
    }
  );

  it('keeps base volume and mute independent from the active playback envelope', async () => {
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const command = service.play();
    vi.mocked(audioEngine.setPlaybackEnvelope).mockClear();
    service.toggleMute(true);
    service.setVolume(35);
    expect(audioEngine.setVolume).toHaveBeenLastCalledWith(0);
    service.toggleMute(false);
    expect(audioEngine.setVolume).toHaveBeenLastCalledWith(0.35);
    expect(audioEngine.setPlaybackEnvelope).not.toHaveBeenCalled();
    expect(service.getStateSnapshot()).toMatchObject({ volume: 35, isMuted: false });
    await vi.advanceTimersByTimeAsync(250);
    await command;
  });

  it('cancels a pause on settings Off and preserves the requested paused state', async () => {
    await service.playSong(10, true);
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const command = service.pause();
    service.configureAudioFades({ enableAudioFades: false, playPauseFadeMs: 450 });
    await command;
    await vi.advanceTimersByTimeAsync(1000);
    expect(audioEngine.pause).toHaveBeenCalledOnce();
    expect(audioEngine.configureAudioFades).toHaveBeenLastCalledWith(false, 500, 1000);
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(service.getStateSnapshot().volume).toBe(65);
  });

  it('cannot send an old delayed pause to the next loaded song', async () => {
    await service.playSong(10, true);
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const command = service.pause();
    await service.playSong(20, true);
    await command;
    await vi.advanceTimersByTimeAsync(1000);
    expect(audioEngine.pause).not.toHaveBeenCalled();
    expect(service.getStateSnapshot()).toMatchObject({
      isPlaying: true,
      currentSong: { songId: 20 }
    });
  });

  it('honors Pause arriving while the new song metadata is still loading', async () => {
    const metadata = createDeferred<SongData>();
    vi.mocked(sendAudioData).mockImplementation((id) =>
      id === 20 ? metadata.promise : Promise.resolve(makeSongData(id))
    );
    const loading = service.playSong(20, true);
    await service.pause();
    metadata.resolve(makeSongData(20));
    await loading;
    expect(audioEngine.load).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ autoPlay: false })
    );
    expect(service.getStateSnapshot().isPlaying).toBe(false);
  });

  it('honors Play arriving during a paused load without resuming the old song', async () => {
    const metadata = createDeferred<SongData>();
    vi.mocked(sendAudioData).mockImplementation((id) =>
      id === 20 ? metadata.promise : Promise.resolve(makeSongData(id))
    );
    vi.mocked(audioEngine.resume).mockClear();
    const loading = service.playSong(20, false);
    await service.play();
    expect(audioEngine.resume).not.toHaveBeenCalled();
    metadata.resolve(makeSongData(20));
    await loading;
    expect(audioEngine.load).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ autoPlay: true })
    );
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('restarts an enabled repeated track through native load to prepare its introduction', async () => {
    await service.playSong(10, true);
    service.setRepeatMode('repeat-1');
    service.configureAudioFades({ enableAudioFades: true });
    vi.mocked(audioEngine.load).mockClear();
    engineCallbacks.ended?.();
    await flushMicrotasks();
    expect(audioEngine.load).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ autoPlay: true })
    );
    expect(service.getStateSnapshot()).toMatchObject({
      currentSong: { songId: 10 },
      isPlaying: true
    });
  });

  it('preserves a requested pause across a gapless transition, including after the native pause tick', async () => {
    await service.playSong(10, true);
    await flushMicrotasks();
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const paused = service.pause();
    engineCallbacks.tick?.({ position: 0.1, timestampMs: 1, isPlaying: false });
    engineCallbacks.transitioned?.('C:/music/20.mp3');
    await vi.advanceTimersByTimeAsync(250);
    await paused;
    expect(service.getStateSnapshot()).toMatchObject({
      currentSong: { songId: 20 },
      isPlaying: false
    });
    expect(audioEngine.pause).not.toHaveBeenCalled();
  });

  it('settles the pending fade on native error and can play again', async () => {
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const playing = service.play();
    engineCallbacks.error?.('Device unavailable');
    await playing;
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    const retry = service.play();
    await vi.advanceTimersByTimeAsync(250);
    await retry;
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });

  it('restarts cleanly if the file ends before a requested pause ramp finishes', async () => {
    await service.playSong(10, true);
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    const paused = service.pause();
    engineCallbacks.ended?.();
    await paused;
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    vi.mocked(audioEngine.isEnded).mockReturnValue(true);
    vi.mocked(audioEngine.load).mockClear();
    await service.play();
    expect(audioEngine.load).toHaveBeenCalledOnce();
    expect(service.getStateSnapshot()).toMatchObject({
      currentSong: { songId: 10 },
      isPlaying: true
    });
  });

  it('rolls back a failed resume without leaving a pending transition', async () => {
    vi.useFakeTimers();
    service.configureAudioFades({ enableAudioFades: true });
    vi.mocked(audioEngine.resume).mockImplementationOnce(() => {
      throw new Error('Device lost');
    });
    await expect(service.play()).rejects.toThrow('Device lost');
    expect(service.getStateSnapshot().isPlaying).toBe(false);
    expect(audioEngine.pause).toHaveBeenCalledOnce();
    expect(sentEvents.some(({ channel }) => channel === 'playback/error')).toBe(true);
    const retry = service.play();
    await vi.advanceTimersByTimeAsync(250);
    await retry;
    expect(service.getStateSnapshot().isPlaying).toBe(true);
  });
});
