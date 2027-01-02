//! Output-clock envelopes. These gains never replace the user's base volume.

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct FadeConfig {
    pub enabled: bool,
    pub fade_in_ms: u32,
    pub fade_out_ms: u32,
}

impl Default for FadeConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            fade_in_ms: 500,
            fade_out_ms: 1000,
        }
    }
}

impl FadeConfig {
    pub fn validated(enabled: bool, fade_in_ms: u32, fade_out_ms: u32) -> Result<Self, String> {
        if [fade_in_ms, fade_out_ms]
            .iter()
            .any(|v| !(100..=5000).contains(v) || v % 100 != 0)
        {
            return Err("Track fade durations must be 100..5000 ms in 100 ms steps".into());
        }
        Ok(Self {
            enabled,
            fade_in_ms,
            fade_out_ms,
        })
    }
}

#[derive(Clone, Debug)]
pub struct FadeRuntime {
    pub config: FadeConfig,
    pub media_position: f64,
    pub duration_secs: f64,
    pub duration_known: bool,
    pub sample_rate: u32,
    pub playback_rate: f32,
    intro_elapsed_secs: f64,
    intro_duration_secs: f64,
    intro_active: bool,
    outro_duration_secs: f64,
    outro_anchor: Option<(f64, f32)>,
    playback_current: f32,
    playback_target: f32,
    playback_step: f32,
    playback_remaining: u64,
    pause_after: bool,
}

impl Default for FadeRuntime {
    fn default() -> Self {
        let mut runtime = Self {
            config: FadeConfig::default(),
            media_position: 0.0,
            duration_secs: 0.0,
            duration_known: false,
            sample_rate: 48000,
            playback_rate: 1.0,
            intro_elapsed_secs: 0.0,
            intro_duration_secs: 0.5,
            intro_active: false,
            outro_duration_secs: 1.0,
            outro_anchor: None,
            playback_current: 1.0,
            playback_target: 1.0,
            playback_step: 0.0,
            playback_remaining: 0,
            pause_after: false,
        };
        runtime.begin_track(0.0, false, 48000, 1.0, false);
        runtime
    }
}

impl FadeRuntime {
    pub fn configure(&mut self, config: FadeConfig) {
        let was_enabled = self.config.enabled;
        self.config = config;
        self.outro_anchor = None;
        self.update_durations();
        if !config.enabled {
            self.intro_active = false;
            self.set_playback(1.0, 0, false);
        } else if !was_enabled {
            // Enabling midway must not restart a track's long introduction.
            self.intro_active = false;
        }
    }

    pub fn begin_track(
        &mut self,
        duration: f64,
        known: bool,
        sample_rate: u32,
        rate: f32,
        intro: bool,
    ) {
        self.media_position = 0.0;
        self.duration_secs = if duration.is_finite() {
            duration.max(0.0)
        } else {
            0.0
        };
        self.duration_known = known && self.duration_secs > 0.0;
        self.sample_rate = sample_rate.max(1);
        self.playback_rate = rate.clamp(0.25, 4.0);
        self.intro_elapsed_secs = 0.0;
        self.intro_active = intro && self.config.enabled;
        self.outro_anchor = None;
        self.playback_current = 1.0;
        self.playback_target = 1.0;
        self.playback_remaining = 0;
        self.playback_step = 0.0;
        self.pause_after = false;
        self.update_durations();
    }

    pub fn begin_next_track(&mut self, duration: f64, known: bool, rate: f32) {
        let transient = (
            self.playback_current,
            self.playback_target,
            self.playback_step,
            self.playback_remaining,
            self.pause_after,
        );
        self.begin_track(duration, known, self.sample_rate, rate, true);
        (
            self.playback_current,
            self.playback_target,
            self.playback_step,
            self.playback_remaining,
            self.pause_after,
        ) = transient;
    }

    fn update_durations(&mut self) {
        let requested_in = self.config.fade_in_ms as f64 / 1000.0;
        let requested_out = self.config.fade_out_ms as f64 / 1000.0;
        let scale = if self.duration_known {
            (self.duration_secs / self.playback_rate as f64 / (requested_in + requested_out))
                .min(1.0)
        } else {
            1.0
        };
        self.intro_duration_secs = requested_in * scale;
        self.outro_duration_secs = requested_out * scale;
    }

    fn intro_gain(&self) -> f32 {
        if !self.config.enabled || !self.intro_active || self.intro_duration_secs <= 0.0 {
            return 1.0;
        }
        (self.intro_elapsed_secs / self.intro_duration_secs).clamp(0.0, 1.0) as f32
    }

    fn outro_gain(&self) -> f32 {
        if !self.config.enabled || !self.duration_known || self.outro_duration_secs <= 0.0 {
            return 1.0;
        }
        let remaining =
            ((self.duration_secs - self.media_position) / self.playback_rate as f64).max(0.0);
        if let Some((anchor_remaining, gain)) = self.outro_anchor {
            if anchor_remaining > 0.0 {
                return (gain as f64 * remaining / anchor_remaining).clamp(0.0, 1.0) as f32;
            }
        }
        (remaining / self.outro_duration_secs).clamp(0.0, 1.0) as f32
    }

    pub fn gain(&self) -> f32 {
        self.intro_gain() * self.outro_gain() * self.playback_current
    }

    pub fn set_playback(&mut self, target: f32, duration_ms: u32, pause_after: bool) {
        // Absorb an incomplete long introduction into the transient ramp. A
        // pause/resume then uses only the Play/Pause duration, without a jump.
        self.playback_current *= self.intro_gain();
        self.intro_active = false;
        self.playback_target = target.clamp(0.0, 1.0);
        self.pause_after = pause_after && self.playback_target == 0.0;
        let frames = (duration_ms as f64 * self.sample_rate as f64 / 1000.0).round() as u64;
        if frames == 0 {
            self.playback_current = self.playback_target;
            self.playback_remaining = 0;
            self.playback_step = 0.0;
        } else {
            self.playback_remaining = frames;
            self.playback_step = (self.playback_target - self.playback_current) / frames as f32;
        }
    }

    pub fn frames_until_pause(&self) -> Option<u64> {
        if self.pause_after {
            Some(self.playback_remaining)
        } else {
            None
        }
    }

    /// Advance exactly one consumed output frame; true means pause at this frame.
    pub fn advance(&mut self) -> bool {
        self.media_position += self.playback_rate as f64 / self.sample_rate as f64;
        self.intro_elapsed_secs += 1.0 / self.sample_rate as f64;
        if self.playback_remaining > 0 {
            self.playback_current += self.playback_step;
            self.playback_remaining -= 1;
            if self.playback_remaining == 0 {
                self.playback_current = self.playback_target;
                self.playback_step = 0.0;
            }
        }
        self.pause_after && self.playback_remaining == 0
    }

    pub fn seek(&mut self, position: f64) {
        self.media_position = position.max(0.0);
        self.intro_active = false;
        self.outro_anchor = None;
        self.playback_current = 1.0;
        self.playback_target = 1.0;
        self.playback_remaining = 0;
        self.playback_step = 0.0;
        self.pause_after = false;
    }

    pub fn change_rate(&mut self, rate: f32) {
        let gain = self.outro_gain();
        let intro_progress = self.intro_gain() as f64;
        self.playback_rate = rate.clamp(0.25, 4.0);
        self.outro_anchor = None;
        self.update_durations();
        if self.intro_active {
            self.intro_elapsed_secs = intro_progress * self.intro_duration_secs;
        }
        if self.duration_known && (gain < 1.0 || self.outro_gain() < 1.0) {
            let remaining =
                ((self.duration_secs - self.media_position) / self.playback_rate as f64).max(0.0);
            self.outro_anchor = Some((remaining, gain));
        }
    }

    pub fn change_sample_rate(&mut self, sample_rate: u32) {
        let new_rate = sample_rate.max(1);
        if self.playback_remaining > 0 {
            let seconds = self.playback_remaining as f64 / self.sample_rate as f64;
            self.playback_remaining = (seconds * new_rate as f64).round().max(1.0) as u64;
            self.playback_step =
                (self.playback_target - self.playback_current) / self.playback_remaining as f32;
        }
        self.sample_rate = new_rate;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn runtime(duration: f64, known: bool) -> FadeRuntime {
        let mut value = FadeRuntime::default();
        value.configure(FadeConfig::validated(true, 500, 1000).unwrap());
        value.begin_track(duration, known, 1000, 1.0, true);
        value
    }

    #[test]
    fn native_validation_and_default_off() {
        assert!(!FadeRuntime::default().config.enabled);
        for duration in [0, 99, 101, 5100, u32::MAX] {
            assert!(FadeConfig::validated(true, duration, 1000).is_err());
        }
    }

    #[test]
    fn intro_and_outro_use_output_clock() {
        let mut value = runtime(3.0, true);
        assert_eq!(value.gain(), 0.0);
        for _ in 0..250 {
            value.advance();
        }
        assert!((value.gain() - 0.5).abs() < 0.001);
        for _ in 0..2250 {
            value.advance();
        }
        assert!((value.gain() - 0.5).abs() < 0.001);
        for _ in 0..500 {
            value.advance();
        }
        assert!(value.gain() < 0.001);
    }

    #[test]
    fn short_track_regions_are_scaled_without_overlap() {
        let mut value = runtime(0.3, true);
        assert!((value.intro_duration_secs + value.outro_duration_secs - 0.3).abs() < 1e-8);
        for _ in 0..100 {
            value.advance();
        }
        assert!((value.gain() - 1.0).abs() < 0.01);
        for _ in 0..200 {
            value.advance();
            assert!(value.gain() >= 0.0 && value.gain() <= 1.0);
        }
        assert!(value.gain() < 0.001);
    }

    #[test]
    fn unknown_duration_never_uses_guessed_outro() {
        let mut value = runtime(3.0, false);
        for _ in 0..3000 {
            value.advance();
        }
        assert_eq!(value.gain(), 1.0);
    }

    #[test]
    fn pause_absorbs_intro_and_resume_retargets_without_long_fade() {
        let mut value = runtime(10.0, true);
        for _ in 0..100 {
            value.advance();
        }
        let before = value.gain();
        value.set_playback(0.0, 150, true);
        assert!((before - value.gain()).abs() < 1e-6);
        for _ in 0..50 {
            assert!(!value.advance());
        }
        let current = value.gain();
        value.set_playback(1.0, 150, false);
        assert!((current - value.gain()).abs() < 1e-6);
        for _ in 0..150 {
            assert!(!value.advance());
        }
        assert!((value.gain() - 1.0).abs() < 1e-6);
    }

    #[test]
    fn seek_does_not_repeat_intro_and_tail_reschedules() {
        let mut value = runtime(10.0, true);
        value.seek(4.0);
        assert_eq!(value.gain(), 1.0);
        value.seek(9.5);
        assert!((value.gain() - 0.5).abs() < 1e-5);
        value.seek(0.0);
        assert_eq!(value.gain(), 1.0);
    }

    #[test]
    fn rate_change_during_tail_is_continuous_and_finishes_at_end() {
        let mut value = runtime(10.0, true);
        value.seek(9.5);
        let before = value.gain();
        value.change_rate(2.0);
        assert!((value.gain() - before).abs() < 1e-6);
        for _ in 0..250 {
            value.advance();
        }
        assert!(value.gain() < 0.001);
        assert!((value.media_position - 10.0).abs() < 1e-6);
    }

    #[test]
    fn rate_change_rescales_short_track_regions_and_preserves_intro_gain() {
        let mut value = runtime(0.3, true);
        for _ in 0..50 {
            value.advance();
        }
        let before = value.gain();
        value.change_rate(2.0);
        assert!((value.intro_duration_secs + value.outro_duration_secs - 0.15).abs() < 1e-8);
        assert!((value.gain() - before).abs() < 1e-6);
        for _ in 0..125 {
            value.advance();
        }
        assert!(value.gain() < 0.001);
    }

    #[test]
    fn device_rate_change_preserves_pause_wall_time() {
        let mut value = runtime(10.0, true);
        value.seek(1.0);
        value.set_playback(0.0, 150, true);
        for _ in 0..50 {
            assert!(!value.advance());
        }
        value.change_sample_rate(2000);
        assert_eq!(value.frames_until_pause(), Some(200));
        for _ in 0..199 {
            assert!(!value.advance());
        }
        assert!(value.advance());
    }

    #[test]
    fn disable_cancels_optional_envelopes_and_preserves_position() {
        let mut value = runtime(10.0, true);
        value.seek(9.9);
        value.set_playback(0.0, 150, true);
        value.configure(FadeConfig::default());
        assert_eq!(value.gain(), 1.0);
        assert_eq!(value.media_position, 9.9);
        assert_eq!(value.frames_until_pause(), None);
    }
}
