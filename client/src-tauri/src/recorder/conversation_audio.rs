const PAUSE_MS: usize = 1_000;
const DRAFT_MS: usize = 650;
const WINDOW_SECONDS: usize = 20;
const LEAD_IN_MS: usize = 192;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Boundary {
    Pause,
    Window,
}

pub(super) struct AudioWindow {
    pub samples: Vec<f32>,
    pub boundary: Boundary,
}

pub(super) struct ConversationAudio {
    rate: usize,
    lead_in: Vec<f32>,
    speech: Vec<f32>,
    voiced: usize,
    quiet: usize,
    last_draft: usize,
    continued: bool,
}

impl ConversationAudio {
    pub fn new(rate: usize) -> Self {
        Self {
            rate,
            lead_in: Vec::new(),
            speech: Vec::new(),
            voiced: 0,
            quiet: 0,
            last_draft: 0,
            continued: false,
        }
    }

    pub fn push_frame(&mut self, frame: &[f32], voiced: bool) -> Option<AudioWindow> {
        if voiced {
            self.quiet = 0;
            self.voiced += frame.len();
            self.speech.append(&mut self.lead_in);
        } else if self.voiced > 0 || self.continued {
            self.quiet += frame.len();
        }
        if self.voiced > 0 {
            self.speech.extend_from_slice(frame);
        } else {
            self.lead_in.extend_from_slice(frame);
            let excess = self
                .lead_in
                .len()
                .saturating_sub(self.rate * LEAD_IN_MS / 1000);
            self.lead_in.drain(..excess);
        }
        if self.quiet >= self.rate * PAUSE_MS / 1000 {
            self.take(Boundary::Pause)
        } else if self.speech.len().saturating_sub(self.quiet) >= self.rate * WINDOW_SECONDS {
            self.take(Boundary::Window)
        } else {
            None
        }
    }

    pub fn draft(&mut self) -> Option<&[f32]> {
        let spoken_end = self.speech.len().saturating_sub(self.quiet);
        if spoken_end.saturating_sub(self.last_draft) < self.rate * DRAFT_MS / 1000 {
            return None;
        }
        self.last_draft = spoken_end;
        Some(&self.speech[..spoken_end])
    }

    pub fn finish(&mut self) -> Option<AudioWindow> {
        self.take(Boundary::Pause)
    }

    fn take(&mut self, boundary: Boundary) -> Option<AudioWindow> {
        let mut samples = std::mem::take(&mut self.speech);
        let voiced = std::mem::take(&mut self.voiced);
        let quiet = self.quiet;
        self.last_draft = 0;
        let has_speech = voiced >= self.rate * 60 / 1000 || self.continued;
        self.continued = boundary == Boundary::Window && has_speech;
        if !self.continued {
            self.quiet = 0;
            self.lead_in.clear();
        }
        // Keep a short tail for the decoder without sending the full pause.
        samples.truncate(
            samples
                .len()
                .saturating_sub(quiet.saturating_sub(self.rate / 8)),
        );
        has_speech.then_some(AudioWindow { samples, boundary })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: usize = 1000;

    fn push(audio: &mut ConversationAudio, samples: usize, voiced: bool) -> Vec<AudioWindow> {
        vec![if voiced { 0.1 } else { 0.0 }; samples]
            .chunks(20)
            .filter_map(|frame| audio.push_frame(frame, voiced))
            .collect()
    }

    #[test]
    fn vad_decision_controls_capture_regardless_of_volume() {
        let mut audio = ConversationAudio::new(RATE);
        for _ in 0..20 {
            assert!(audio.push_frame(&[0.7; 20], false).is_none());
        }
        assert!(audio.finish().is_none());
        for _ in 0..5 {
            audio.push_frame(&[0.0001; 20], true);
        }
        assert_eq!(audio.finish().unwrap().samples, vec![0.0001; 100]);
    }

    #[test]
    fn short_reply_retains_audio_before_the_vad_first_marks_speech() {
        let mut audio = ConversationAudio::new(RATE);
        audio.push_frame(&[0.01; 80], false);
        audio.push_frame(&[0.1; 80], true);
        let window = audio.finish().unwrap();
        assert_eq!(&window.samples[..80], &[0.01; 80]);
        assert_eq!(&window.samples[80..], &[0.1; 80]);
    }

    #[test]
    fn drafts_while_speaking_and_keeps_short_pauses_in_the_same_window() {
        let mut audio = ConversationAudio::new(RATE);
        assert!(push(&mut audio, 700, true).is_empty());
        assert!(audio.draft().is_some());
        assert!(push(&mut audio, 600, false).is_empty());
        assert!(push(&mut audio, 200, true).is_empty());
        assert_eq!(push(&mut audio, 1000, false)[0].boundary, Boundary::Pause);
        assert!(audio.finish().is_none());
    }

    #[test]
    fn silence_stays_empty_and_stop_flushes_a_short_spoken_phrase() {
        let mut audio = ConversationAudio::new(RATE);
        assert!(push(&mut audio, 1200, false).is_empty());
        assert!(audio.draft().is_none());
        assert!(audio.finish().is_none());
        push(&mut audio, 185, true);
        let last = audio.finish().unwrap();
        assert_eq!(last.boundary, Boundary::Pause);
        assert_eq!(last.samples.len(), 185);
    }

    #[test]
    fn continuous_audio_rotates_the_window_without_a_translation_boundary() {
        let mut audio = ConversationAudio::new(RATE);
        let windows = push(&mut audio, 20_200, true);
        assert_eq!(windows.len(), 1);
        assert_eq!(windows[0].boundary, Boundary::Window);
        assert_eq!(audio.finish().unwrap().samples.len(), 200);
    }

    #[test]
    fn silence_after_an_exact_window_break_still_finishes_the_utterance() {
        let mut audio = ConversationAudio::new(RATE);
        assert_eq!(push(&mut audio, 20_000, true)[0].boundary, Boundary::Window);
        let windows = push(&mut audio, 1_000, false);
        assert_eq!(windows.len(), 1);
        assert_eq!(windows[0].boundary, Boundary::Pause);
        assert!(windows[0].samples.is_empty());
    }
}
