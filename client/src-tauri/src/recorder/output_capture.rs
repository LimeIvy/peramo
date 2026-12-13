use super::{
    exceeds_speech_threshold, recording_model_path, resample_to_16khz, speech_threshold_power,
    transcribe,
};
use std::{
    collections::{HashSet, VecDeque},
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

#[cfg(windows)]
use cpal::{
    FromSample, SampleFormat, SizedSample,
    traits::{DeviceTrait, HostTrait, StreamTrait},
};

const PAUSE: Duration = Duration::from_millis(650);
const PLAYBACK_TAIL: Duration = Duration::from_millis(350);
const MIN_VOICE_MS: usize = 160;
const MAX_SECONDS: usize = 12;
const MAX_PENDING: usize = 4;
const DEFAULT_THRESHOLD_DB: f32 = -40.0;

#[derive(Default)]
pub struct OutputCaptureState {
    stream: Mutex<Option<OutputCapture>>,
    meter: Mutex<Option<(String, cpal::Stream, Arc<Mutex<Utterances>>)>>,
    playback: Arc<Mutex<PlaybackGate>>,
}

#[derive(Default)]
struct PlaybackGate {
    active: HashSet<String>,
    resume_at: Option<Instant>,
}

impl PlaybackGate {
    fn suppressed(&self, now: Instant) -> bool {
        !self.active.is_empty() || self.resume_at.is_some_and(|end| end > now)
    }
}

struct OutputCapture {
    session_id: String,
    _stream: cpal::Stream,
    audio: Arc<Mutex<Utterances>>,
    rate: u32,
    model: PathBuf,
}

#[derive(Default)]
struct Utterances {
    meter: Option<(Instant, f32)>,
    threshold_power: f32,
    partial: Vec<f32>,
    last_voice: Option<Instant>,
    voiced_samples: usize,
    ready: VecDeque<Vec<f32>>,
    stream_error: Option<String>,
    overflow: bool,
}

impl Utterances {
    fn new(threshold_db: Option<f32>) -> Self {
        Self {
            threshold_power: speech_threshold_power(threshold_db, DEFAULT_THRESHOLD_DB),
            ..Self::default()
        }
    }

    fn push(&mut self, mono: Vec<f32>, now: Instant, rate: usize) {
        if let Some(meter) = &mut self.meter {
            let energy = mono.iter().map(|sample| sample * sample).sum::<f32>();
            let level = if mono.is_empty() { 0.0 } else { (energy / mono.len() as f32).sqrt() };
            *meter = (now, level);
            return;
        }
        self.finish_if_quiet(now, rate);
        let voiced = exceeds_speech_threshold(&mono, self.threshold_power);
        if voiced {
            self.last_voice = Some(now);
            self.voiced_samples += mono.len();
        }
        if self.last_voice.is_some() {
            self.partial.extend(mono);
            if self.partial.len() >= rate * MAX_SECONDS {
                self.finish(rate);
            }
        }
    }

    fn finish_if_quiet(&mut self, now: Instant, rate: usize) {
        if self
            .last_voice
            .is_some_and(|last| now.duration_since(last) >= PAUSE)
        {
            self.finish(rate);
        }
    }

    fn finish(&mut self, rate: usize) {
        let audio = std::mem::take(&mut self.partial);
        if self.voiced_samples >= rate * MIN_VOICE_MS / 1000 {
            if self.ready.len() == MAX_PENDING {
                self.ready.pop_front();
                self.overflow = true;
            }
            self.ready.push_back(audio);
        }
        self.last_voice = None;
        self.voiced_samples = 0;
    }
}

#[cfg(windows)]
fn output_device(label: Option<&str>) -> Result<cpal::Device, String> {
    let host = cpal::default_host();
    let Some(label) = label else {
        return host
            .default_output_device()
            .ok_or_else(|| "既定の出力デバイスが見つかりません。".into());
    };
    // WebView device IDs are origin-specific. WASAPI's friendly name is the WebView label.
    let mut matches = host
        .output_devices()
        .map_err(|error| error.to_string())?
        .filter(|device| {
            device.description().is_ok_and(|description| {
                let friendly_name = description
                    .extended()
                    .first()
                    .map(String::as_str)
                    .unwrap_or(description.name());
                friendly_name == label
            })
        });
    let device = matches
        .next()
        .ok_or("選択された出力デバイスが見つかりません。")?;
    if matches.next().is_some() {
        return Err(
            "同じ名前の出力デバイスが複数あります。Windowsのサウンド設定で名前を変更してください。"
                .into(),
        );
    }
    Ok(device)
}

#[cfg(windows)]
fn loopback_stream<T>(
    device: &cpal::Device,
    config: &cpal::StreamConfig,
    audio: Arc<Mutex<Utterances>>,
    playback: Arc<Mutex<PlaybackGate>>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let channels = usize::from(config.channels);
    let rate = config.sample_rate as usize;
    let errors = Arc::clone(&audio);
    // WASAPI enables loopback when an input stream is opened on an output device.
    device
        .build_input_stream(
            config,
            move |input: &[T], _| {
                let now = Instant::now();
                let (Ok(gate), Ok(mut audio)) = (playback.try_lock(), audio.try_lock()) else {
                    return;
                };
                if gate.suppressed(now) {
                    audio.finish(rate);
                    return;
                }
                let mono = input
                    .chunks_exact(channels)
                    .map(|frame| {
                        frame
                            .iter()
                            .map(|sample| sample.to_sample::<f32>())
                            .sum::<f32>()
                            / channels as f32
                    })
                    .collect();
                audio.push(mono, now, rate);
            },
            move |error| {
                if let Ok(mut audio) = errors.lock() {
                    audio.stream_error = Some(error.to_string());
                }
            },
            None,
        )
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn start_output_capture(
    app: tauri::AppHandle,
    state: tauri::State<'_, OutputCaptureState>,
    session_id: String,
    label: Option<String>,
    model_id: Option<String>,
    threshold_db: Option<f32>,
) -> Result<(), String> {
    #[cfg(not(windows))]
    {
        let _ = (app, state, session_id, label, model_id, threshold_db);
        Err("出力音声の取り込みはWindowsに対応しています。".into())
    }
    #[cfg(windows)]
    {
        let model = recording_model_path(&app, model_id)?;
        let device = output_device(label.as_deref())?;
        let format = device
            .default_output_config()
            .map_err(|error| error.to_string())?;
        let config = format.config();
        if config.channels == 0 || config.sample_rate == 0 {
            return Err("出力デバイスの音声形式が不正です。".into());
        }
        let audio = Arc::new(Mutex::new(Utterances::new(threshold_db)));
        let playback = Arc::clone(&state.playback);
        let stream = match format.sample_format() {
            SampleFormat::F32 => loopback_stream::<f32>(&device, &config, audio.clone(), playback),
            SampleFormat::I16 => loopback_stream::<i16>(&device, &config, audio.clone(), playback),
            SampleFormat::I32 => loopback_stream::<i32>(&device, &config, audio.clone(), playback),
            SampleFormat::U16 => loopback_stream::<u16>(&device, &config, audio.clone(), playback),
            format => Err(format!("未対応の出力音声形式です: {format}")),
        }?;
        stream.play().map_err(|error| error.to_string())?;
        *state.stream.lock().map_err(|error| error.to_string())? = Some(OutputCapture {
            session_id,
            _stream: stream,
            audio,
            rate: config.sample_rate,
            model,
        });
        Ok(())
    }
}

#[tauri::command]
pub fn stop_output_capture(
    state: tauri::State<'_, OutputCaptureState>,
    session_id: String,
) -> Result<(), String> {
    let mut slot = state.stream.lock().map_err(|error| error.to_string())?;
    if slot
        .as_ref()
        .is_some_and(|capture| capture.session_id == session_id)
    {
        *slot = None;
    }
    Ok(())
}

#[tauri::command]
pub fn start_output_meter(
    state: tauri::State<'_, OutputCaptureState>,
    session_id: String,
    label: Option<String>,
) -> Result<(), String> {
    #[cfg(not(windows))]
    {
        let _ = (state, session_id, label);
        Err("スピーカーテストはWindowsで利用できます。".into())
    }
    #[cfg(windows)]
    {
        let device = output_device(label.as_deref())?;
        let format = device.default_output_config().map_err(|error| error.to_string())?;
        let config = format.config();
        if config.channels == 0 || config.sample_rate == 0 {
            return Err("出力デバイスの音声形式が不正です。".into());
        }
        let audio = Arc::new(Mutex::new(Utterances {
            meter: Some((Instant::now(), 0.0)),
            ..Utterances::default()
        }));
        let gate = Arc::new(Mutex::new(PlaybackGate::default()));
        let stream = match format.sample_format() {
            SampleFormat::F32 => loopback_stream::<f32>(&device, &config, audio.clone(), gate),
            SampleFormat::I16 => loopback_stream::<i16>(&device, &config, audio.clone(), gate),
            SampleFormat::I32 => loopback_stream::<i32>(&device, &config, audio.clone(), gate),
            SampleFormat::U16 => loopback_stream::<u16>(&device, &config, audio.clone(), gate),
            format => Err(format!("未対応の出力音声形式です: {format}")),
        }?;
        stream.play().map_err(|error| error.to_string())?;
        *state.meter.lock().map_err(|error| error.to_string())? = Some((session_id, stream, audio));
        Ok(())
    }
}

#[tauri::command]
pub fn get_output_meter(
    state: tauri::State<'_, OutputCaptureState>,
    session_id: String,
) -> Result<f32, String> {
    let slot = state.meter.lock().map_err(|error| error.to_string())?;
    let (_, _, audio) = slot.as_ref().filter(|(id, _, _)| id == &session_id)
        .ok_or("スピーカーテストが開始されていません。")?;
    let audio = audio.lock().map_err(|error| error.to_string())?;
    if let Some(error) = &audio.stream_error {
        return Err(error.clone());
    }
    let level = audio.meter.filter(|(at, _)| at.elapsed() < Duration::from_millis(150))
        .map_or(0.0, |(_, level)| level);
    Ok(level)
}

#[tauri::command]
pub fn stop_output_meter(
    state: tauri::State<'_, OutputCaptureState>,
    session_id: String,
) -> Result<(), String> {
    let mut slot = state.meter.lock().map_err(|error| error.to_string())?;
    if slot.as_ref().is_some_and(|(id, _, _)| id == &session_id) {
        *slot = None;
    }
    Ok(())
}

#[derive(serde::Serialize)]
pub struct OutputTranscript {
    text: String,
    overflow: bool,
}

#[tauri::command]
pub async fn transcribe_output_capture(
    state: tauri::State<'_, OutputCaptureState>,
    session_id: String,
    language: String,
) -> Result<Option<OutputTranscript>, String> {
    let (samples, rate, model, overflow) = {
        let slot = state.stream.lock().map_err(|error| error.to_string())?;
        let Some(capture) = slot
            .as_ref()
            .filter(|capture| capture.session_id == session_id)
        else {
            return Ok(None);
        };
        let mut audio = capture.audio.lock().map_err(|error| error.to_string())?;
        if let Some(error) = audio.stream_error.take() {
            return Err(format!("出力音声の取り込みが中断されました: {error}"));
        }
        audio.finish_if_quiet(Instant::now(), capture.rate as usize);
        let Some(samples) = audio.ready.pop_front() else {
            return Ok(None);
        };
        (
            samples,
            capture.rate,
            capture.model.clone(),
            std::mem::take(&mut audio.overflow),
        )
    };
    tauri::async_runtime::spawn_blocking(move || {
        let audio = resample_to_16khz(&samples, rate);
        transcribe(&audio, &language, &model).map(|text| Some(OutputTranscript { text, overflow }))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn set_output_capture_playback(
    state: tauri::State<'_, OutputCaptureState>,
    id: String,
    playing: bool,
) -> Result<(), String> {
    let mut gate = state.playback.lock().map_err(|error| error.to_string())?;
    if playing {
        gate.active.insert(id);
    } else if gate.active.remove(&id) {
        gate.resume_at = Some(Instant::now() + PLAYBACK_TAIL);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn silence_and_short_noise_do_not_form_utterances() {
        let mut audio = Utterances::new(None);
        let now = Instant::now();
        audio.push(vec![0.0; 1000], now, 1000);
        audio.push(vec![0.005; 400], now, 1000);
        audio.push(vec![0.05; 100], now, 1000);
        audio.finish_if_quiet(now + PAUSE, 1000);
        assert!(audio.ready.is_empty());
    }

    #[test]
    fn speech_flushes_even_when_the_endpoint_stops_sending_packets() {
        let mut audio = Utterances::new(None);
        let now = Instant::now();
        let voice = vec![0.05; 400];
        audio.push(voice.clone(), now, 1000);
        audio.finish_if_quiet(now + Duration::from_millis(400), 1000);
        assert!(audio.ready.is_empty());
        audio.finish_if_quiet(now + PAUSE, 1000);
        assert_eq!(audio.ready.pop_front(), Some(voice));
    }

    #[test]
    fn lowering_threshold_keeps_quiet_speech() {
        let mut audio = Utterances::new(Some(-55.0));
        let now = Instant::now();
        let voice = vec![0.005; 400];
        audio.push(voice.clone(), now, 1000);
        audio.finish_if_quiet(now + PAUSE, 1000);
        assert_eq!(audio.ready.pop_front(), Some(voice));
    }
}
