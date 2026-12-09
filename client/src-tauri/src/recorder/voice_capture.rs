use super::{
    RecorderState, Recording, RecordingPurpose, convert_to_mono, resample_to_16khz, start_capture,
    stop_capture, transcribe,
};
use crate::model_manager;
use serde::Serialize;
use std::{
    path::PathBuf,
    time::{Duration, Instant},
};
use tauri::{AppHandle, State};

pub(super) const CAPTURE_LIMIT_SECONDS: usize = 22;
const READING_LIMIT: Duration = Duration::from_secs(20);
const START_LIMIT_MS: u32 = 5_000;
const START_DETECTION_GRACE: Duration = Duration::from_millis(5_200);
const SPEECH_RMS: f32 = 0.012;

pub(super) struct VoiceCapture {
    id: String,
    model_path: Option<PathBuf>,
    prompt: Option<PromptStart>,
}

struct PromptStart {
    sample_offset: usize,
    started_at: Instant,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceCaptureStatus {
    level: f32,
    speech_started: bool,
    expired: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceReadResult {
    transcript: String,
    response_time_ms: u32,
    samples: Vec<f32>,
    sample_rate: u32,
}

fn matches_capture(recording: &Recording, id: &str) -> bool {
    matches!(&recording.purpose, RecordingPurpose::Voice(voice) if voice.id == id)
}

#[tauri::command]
pub(crate) fn start_voice_capture(
    app: AppHandle,
    state: State<'_, RecorderState>,
    capture_id: String,
    device_id: String,
    model_id: Option<String>,
) -> Result<(), String> {
    let model_path = model_id
        .map(|id| {
            let dir = model_manager::model_dir(&app, "whisper")?;
            model_manager::installed_whisper_model_path(&dir, &id)
        })
        .transpose()?;
    start_capture(
        &state,
        Some(device_id),
        RecordingPurpose::Voice(VoiceCapture {
            id: capture_id,
            model_path,
            prompt: None,
        }),
    )
}

#[tauri::command]
pub(crate) fn mark_voice_prompt(
    state: State<'_, RecorderState>,
    capture_id: String,
) -> Result<(), String> {
    let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
    let recording = slot.as_mut().ok_or("読み上げの録音がありません")?;
    let RecordingPurpose::Voice(voice) = &mut recording.purpose else {
        return Err("読み上げの録音がありません".into());
    };
    if voice.id != capture_id || voice.model_path.is_none() {
        return Err("読み上げの録音がありません".into());
    }
    if voice.prompt.is_none() {
        let samples = recording
            .samples
            .lock()
            .map_err(|error| error.to_string())?;
        voice.prompt = Some(PromptStart {
            sample_offset: samples.data.len(),
            started_at: Instant::now(),
        });
    }
    Ok(())
}

#[tauri::command]
pub(crate) fn get_voice_capture_status(
    state: State<'_, RecorderState>,
    capture_id: String,
) -> Result<VoiceCaptureStatus, String> {
    let slot = state.recording.lock().map_err(|error| error.to_string())?;
    let recording = slot
        .as_ref()
        .filter(|item| matches_capture(item, &capture_id))
        .ok_or("マイクの入力を確認できません")?;
    let samples = recording
        .samples
        .lock()
        .map_err(|error| error.to_string())?;
    let window = recording.sample_rate as usize * recording.channels as usize / 20;
    let recent = &samples.data[samples.data.len().saturating_sub(window)..];
    let mut expired = samples.data.len() >= samples.limit;
    let mut speech_started = false;
    if let RecordingPurpose::Voice(VoiceCapture {
        prompt: Some(prompt),
        ..
    }) = &recording.purpose
    {
        speech_started = speech_start_ms(
            &samples.data[prompt.sample_offset..],
            recording.sample_rate,
            recording.channels,
        )
        .is_some_and(|time| time <= START_LIMIT_MS);
        let elapsed = prompt.started_at.elapsed();
        expired |=
            elapsed >= READING_LIMIT || (!speech_started && elapsed >= START_DETECTION_GRACE);
    }
    Ok(VoiceCaptureStatus {
        level: rms(recent),
        speech_started,
        expired,
    })
}

#[tauri::command]
pub(crate) fn cancel_voice_capture(
    state: State<'_, RecorderState>,
    capture_id: String,
) -> Result<(), String> {
    let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
    if slot
        .as_ref()
        .is_some_and(|item| matches_capture(item, &capture_id))
    {
        slot.take();
    }
    Ok(())
}

#[tauri::command]
pub(crate) async fn finish_voice_capture(
    state: State<'_, RecorderState>,
    capture_id: String,
) -> Result<Option<VoiceReadResult>, String> {
    let recording = {
        let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
        if !slot
            .as_ref()
            .is_some_and(|item| matches_capture(item, &capture_id))
        {
            return Err("読み上げの録音がありません".into());
        }
        slot.take().ok_or("読み上げの録音がありません")?
    };

    let Recording {
        _stream,
        samples,
        sample_rate,
        channels,
        purpose,
    } = recording;
    let RecordingPurpose::Voice(VoiceCapture {
        model_path: Some(model_path),
        prompt: Some(prompt),
        ..
    }) = purpose
    else {
        return Err("読み上げを開始できていません".into());
    };
    let elapsed = prompt.started_at.elapsed();
    let samples = stop_capture(_stream, samples)?;
    let audio = &samples[prompt.sample_offset..];
    let duration_frames = audio.len() / channels as usize;
    if elapsed >= READING_LIMIT || duration_frames < sample_rate as usize / 2 {
        return Ok(None);
    }
    let Some(response_time_ms) =
        speech_start_ms(audio, sample_rate, channels).filter(|&time| time <= START_LIMIT_MS)
    else {
        return Ok(None);
    };

    tauri::async_runtime::spawn_blocking(move || {
        let samples = convert_to_mono(&samples[prompt.sample_offset..], channels)?;
        let whisper_audio = resample_to_16khz(&samples, sample_rate);
        let transcript = transcribe(&whisper_audio, "ja", &model_path)?;
        Ok(Some(VoiceReadResult {
            transcript,
            response_time_ms,
            samples,
            sample_rate,
        }))
    })
    .await
    .map_err(|error| error.to_string())?
}

fn rms(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    (samples.iter().map(|sample| sample * sample).sum::<f32>() / samples.len() as f32).sqrt()
}

fn speech_start_ms(samples: &[f32], sample_rate: u32, channels: u16) -> Option<u32> {
    let frames = (sample_rate / 50).max(1);
    let samples_per_window = frames as usize * channels as usize;
    let mut consecutive = 0;
    for (index, window) in samples.chunks_exact(samples_per_window).enumerate() {
        let start_ms = index.saturating_sub(2) as u64 * frames as u64 * 1_000 / sample_rate as u64;
        if start_ms > START_LIMIT_MS as u64 {
            break;
        }
        consecutive = if rms(window) >= SPEECH_RMS {
            consecutive + 1
        } else {
            0
        };
        if consecutive == 3 {
            return Some(start_ms as u32);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::speech_start_ms;

    #[test]
    fn detects_sustained_input_at_the_start_deadline() {
        let mut samples = vec![0.0; 16_000 * 5];
        samples[320..640].fill(0.2); // One loud window does not count as speech.
        samples.extend([0.2; 960]);
        assert_eq!(speech_start_ms(&samples, 16_000, 1), Some(5_000));
        samples.splice(80_000..80_000, [0.0; 320]);
        assert_eq!(speech_start_ms(&samples, 16_000, 1), None);
    }
}
