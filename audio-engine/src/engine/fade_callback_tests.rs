use super::*;
use std::sync::atomic::AtomicUsize;

struct Harness {
    state: Arc<Mutex<DecoderState>>,
    ring: Arc<SpscRingBuffer>,
    stop: Arc<AtomicBool>,
    active: Arc<Mutex<Option<ActiveTrackInfo>>>,
    standby: Arc<Mutex<Option<StandbyTrack>>>,
    has_standby: Arc<AtomicBool>,
    eq: Arc<Mutex<EqChain>>,
    transitions: Arc<AtomicUsize>,
}

impl Harness {
    fn new(enabled: bool, duration: f64, known: bool) -> Self {
        let state = DecoderState::new();
        state.is_playing.store(true, Ordering::Release);
        {
            let mut fades = state.fades.lock().unwrap();
            fades.configure(FadeConfig::validated(enabled, 500, 1000).unwrap());
            fades.begin_track(duration, known, 1000, 1.0, true);
        }
        Self {
            state: Arc::new(Mutex::new(state)),
            ring: SpscRingBuffer::new(32768),
            stop: Arc::new(AtomicBool::new(false)),
            active: Arc::new(Mutex::new(None)),
            standby: Arc::new(Mutex::new(None)),
            has_standby: Arc::new(AtomicBool::new(false)),
            eq: Arc::new(Mutex::new(EqChain::new(1000.0))),
            transitions: Arc::new(AtomicUsize::new(0)),
        }
    }

    fn render(&mut self, frames: usize) -> Vec<f32> {
        let mut output = vec![99.0; frames * 2];
        let (playing, ended, presented, volume, cache, fades) = {
            let st = self.state.lock().unwrap();
            (
                st.is_playing.clone(),
                st.is_ended.clone(),
                st.presented_frames.clone(),
                st.volume.clone(),
                st.volume_cache.clone(),
                st.fades.clone(),
            )
        };
        let counter = self.transitions.clone();
        let transitioned: Option<Arc<dyn Fn(String) + Send + Sync>> = Some(Arc::new(move |_| {
            counter.fetch_add(1, Ordering::SeqCst);
        }));
        PlayerEngine::audio_callback_f32(
            &mut output,
            2,
            &mut self.ring,
            &mut self.stop,
            &self.state,
            &self.active,
            &self.standby,
            &self.has_standby,
            &playing,
            &ended,
            &presented,
            &volume,
            &cache,
            &fades,
            &self.eq,
            &None,
            &transitioned,
        );
        output
    }

    fn fill(&self, frames: usize) {
        assert_eq!(self.ring.push_slice(&vec![1.0; frames * 2]), frames * 2);
    }

    fn preload(&self, duration: f64, frames: usize) {
        let buffer = SpscRingBuffer::new(8192);
        buffer.push_slice(&vec![1.0; frames * 2]);
        *self.standby.lock().unwrap() = Some(StandbyTrack {
            file_path: "synthetic-next".into(),
            duration_secs: duration,
            duration_known: true,
            source_sample_rate: 1000,
            source_channels: 2,
            ring_buffer: buffer,
            stop_signal: Arc::new(AtomicBool::new(false)),
            seek_request: Arc::new(Mutex::new(None)),
            playback_rate: Arc::new(Mutex::new(1.0)),
            worker_handle: None,
        });
        self.has_standby.store(true, Ordering::Release);
    }
}

#[test]
fn pcm_intro_and_outro_are_native_and_bounded() {
    let mut h = Harness::new(true, 3.0, true);
    h.fill(3000);
    let pcm = h.render(3000);
    assert_eq!(pcm[0], 0.0);
    assert!((pcm[500] - 0.5).abs() < 0.001);
    assert!((pcm[5000] - 0.5).abs() < 0.001);
    assert!(pcm[5998] < 0.002);
    assert!(pcm.iter().all(|s| *s >= 0.0 && *s <= 1.0));
}

#[test]
fn disabled_is_bit_identical_constant_volume() {
    let mut h = Harness::new(false, 3.0, true);
    h.state
        .lock()
        .unwrap()
        .volume
        .lock()
        .unwrap()
        .set_immediate(0.5);
    h.fill(3000);
    assert!(h.render(3000).iter().all(|s| (*s - 0.25).abs() < 1e-7));
}

#[test]
fn standby_split_resets_only_track_gain_and_counts_remaining_buffer() {
    let mut h = Harness::new(true, 0.3, true);
    h.fill(300);
    h.ring.set_eof(true);
    h.preload(3.0, 2000);
    let pcm = h.render(800);
    assert!(pcm[598] < 0.01);
    assert_eq!(pcm[600], 0.0);
    assert!((pcm[602] - 0.002).abs() < 0.0001);
    assert!((pcm[1598] - 0.998).abs() < 0.001);
    assert_eq!(h.transitions.load(Ordering::SeqCst), 1);
    assert_eq!(
        h.state
            .lock()
            .unwrap()
            .presented_frames
            .load(Ordering::Acquire),
        500
    );
}

#[test]
fn pause_finishes_on_output_frames_and_survives_track_boundary() {
    let mut h = Harness::new(true, 0.05, true);
    h.fill(50);
    h.ring.set_eof(true);
    h.preload(3.0, 1000);
    h.state
        .lock()
        .unwrap()
        .fades
        .lock()
        .unwrap()
        .set_playback(0.0, 150, true);
    let pcm = h.render(500);
    assert!(!h.state.lock().unwrap().is_playing.load(Ordering::Acquire));
    assert_eq!(
        h.state
            .lock()
            .unwrap()
            .presented_frames
            .load(Ordering::Acquire),
        100
    );
    assert!(pcm[300..].iter().all(|s| *s == 0.0));
    assert_eq!(h.ring.available_read(), 900 * 2);
}

#[test]
fn mute_and_volume_edits_do_not_bypass_pause_gain_or_change_base_value() {
    let mut h = Harness::new(true, 10.0, true);
    h.fill(1000);
    let (fades, volume, cache) = {
        let st = h.state.lock().unwrap();
        (st.fades.clone(), st.volume.clone(), st.volume_cache.clone())
    };
    fades.lock().unwrap().seek(1.0);
    fades.lock().unwrap().set_playback(0.0, 150, true);
    h.render(50);
    volume.lock().unwrap().set_immediate(0.0);
    cache.store(0.0f32.to_bits(), Ordering::Release);
    assert!(h.render(50).iter().all(|s| *s == 0.0));
    volume.lock().unwrap().set_immediate(0.5);
    cache.store(0.5f32.to_bits(), Ordering::Release);
    let pcm = h.render(50);
    assert!(pcm.iter().all(|s| *s <= 0.084));
    assert_eq!(volume.lock().unwrap().current, 0.5);
    assert!(!h.state.lock().unwrap().is_playing.load(Ordering::Acquire));
}

#[test]
fn unknown_duration_has_no_guessed_pcm_tail_fade() {
    let mut h = Harness::new(true, 3.0, false);
    h.fill(3000);
    assert!(h.render(3000)[5000..]
        .iter()
        .all(|s| (*s - 1.0).abs() < 1e-6));
}

#[test]
fn contested_fade_command_does_not_drain_audio_or_expose_full_gain() {
    let mut h = Harness::new(true, 3.0, true);
    h.fill(1000);
    let fades = h.state.lock().unwrap().fades.clone();
    let _guard = fades.lock().unwrap();
    assert!(h.render(512).iter().all(|s| *s == 0.0));
    assert_eq!(h.ring.available_read(), 2000);
}
