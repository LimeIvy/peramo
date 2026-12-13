use super::conversation_audio::{AudioWindow, ConversationAudio};
use super::{exceeds_speech_threshold, speech_threshold_power};
use std::path::Path;
use whisper_rs::{WhisperVadContext, WhisperVadContextParams};

pub(super) const MODEL_RESOURCE: &str = "resources/silero/ggml-silero-v6.2.0.bin";
const FRAME_SAMPLES: usize = 512;
const HISTORY_SAMPLES: usize = 16 * FRAME_SAMPLES;
const SPEECH_PROBABILITY: f32 = 0.5;

pub(super) struct ConversationVad {
    model: WhisperVadContext,
    pending: Vec<f32>,
    history: Vec<f32>,
    threshold_power: f32,
}

impl ConversationVad {
    pub fn new(path: &Path, threshold_db: Option<f32>) -> Result<Self, String> {
        let path = path.to_str().ok_or("Silero VADのモデルパスが不正です。")?;
        let mut params = WhisperVadContextParams::new();
        params.set_n_threads(1);
        let model = WhisperVadContext::new(path, params)
            .map_err(|error| format!("Silero VADモデルを読み込めませんでした: {error}"))?;
        Ok(Self {
            model,
            pending: Vec::new(),
            history: Vec::new(),
            threshold_power: speech_threshold_power(threshold_db, -50.0),
        })
    }

    pub fn push(
        &mut self,
        samples: &[f32],
        finishing: bool,
        audio: &mut ConversationAudio,
    ) -> Result<Vec<AudioWindow>, String> {
        self.pending.extend_from_slice(samples);
        let count = if finishing {
            self.pending.len()
        } else {
            self.pending.len() / FRAME_SAMPLES * FRAME_SAMPLES
        };
        if count == 0 {
            return Ok(Vec::new());
        }
        // The bundled Whisper API resets Silero's recurrent state each call.
        // Replay the recent context and apply its decisions only to new frames.
        let start = self.history.len();
        self.history.extend(self.pending.drain(..count));
        self.model
            .detect_speech(&self.history)
            .map_err(|error| format!("Silero VADの発話検出に失敗しました: {error}"))?;
        let probabilities = self.model.probabilities();
        if probabilities.len() != self.history.len().div_ceil(FRAME_SAMPLES) {
            return Err("Silero VADのフレーム数が一致しません。".into());
        }
        let windows = self.history[start..]
            .chunks(FRAME_SAMPLES)
            .zip(&probabilities[start / FRAME_SAMPLES..])
            .filter_map(|(frame, probability)| {
                let speech = *probability >= SPEECH_PROBABILITY
                    && exceeds_speech_threshold(frame, self.threshold_power);
                audio.push_frame(frame, speech)
            })
            .collect();
        let excess = self.history.len().saturating_sub(HISTORY_SAMPLES);
        self.history.drain(..excess);
        Ok(windows)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::recorder::WHISPER_SAMPLE_RATE;

    #[test]
    fn bundled_silero_rejects_silence_hum_and_impulses() {
        let path = Path::new(env!("CARGO_MANIFEST_DIR")).join(MODEL_RESOURCE);
        let rate = WHISPER_SAMPLE_RATE as usize;
        let mut vad = ConversationVad::new(&path, None).unwrap();
        let mut audio = ConversationAudio::new(rate);
        let samples: Vec<_> = (0..4 * rate)
            .map(|index| {
                let hum = if (rate..3 * rate).contains(&index) {
                    (index as f32 * std::f32::consts::TAU * 120.0 / rate as f32).sin() * 0.02
                } else {
                    0.0
                };
                let click = if index % 1801 < 12 && index >= rate {
                    0.12
                } else {
                    0.0
                };
                hum + click
            })
            .collect();
        for chunk in samples.chunks(1280) {
            assert!(vad.push(chunk, false, &mut audio).unwrap().is_empty());
            assert!(audio.draft().is_none());
        }
        assert!(vad.push(&[], true, &mut audio).unwrap().is_empty());
        assert!(audio.finish().is_none());
    }
}
