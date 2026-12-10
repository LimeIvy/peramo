use super::{
    RecorderState, Recording, RecordingPurpose, convert_to_mono, preview_transcript,
    resample_to_16khz, start_capture, stop_capture, transcribe,
};
use crate::model_manager;
use serde::Serialize;
use std::path::PathBuf;
use tauri::{AppHandle, State};

pub(super) const CAPTURE_LIMIT_SECONDS: usize = 45;
const SPEECH_RMS: f32 = 0.012;

pub(super) struct VoiceCapture {
    id: String,
    model_path: Option<PathBuf>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceCaptureStatus {
    level: f32,
    elapsed_seconds: usize,
    expired: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceTranscriptPreview {
    frame_count: usize,
    transcript: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceReadResult {
    transcript: String,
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
        }),
    )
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
    let samples_per_second = recording.sample_rate as usize * recording.channels as usize;
    let recent = &samples.data[samples.data.len().saturating_sub(samples_per_second / 20)..];
    Ok(VoiceCaptureStatus {
        level: rms(recent),
        elapsed_seconds: samples.data.len() / samples_per_second,
        expired: samples.data.len() >= samples.limit,
    })
}

#[tauri::command]
pub(crate) async fn preview_voice_capture(
    state: State<'_, RecorderState>,
    capture_id: String,
    after_frame_count: usize,
) -> Result<Option<VoiceTranscriptPreview>, String> {
    let (snapshot, sample_rate, channels, model_path, frame_count) = {
        let slot = state.recording.lock().map_err(|error| error.to_string())?;
        let Some(recording) = slot
            .as_ref()
            .filter(|item| matches_capture(item, &capture_id))
        else {
            return Ok(None);
        };
        let RecordingPurpose::Voice(VoiceCapture {
            model_path: Some(model_path),
            ..
        }) = &recording.purpose
        else {
            return Ok(None);
        };
        let samples = recording
            .samples
            .lock()
            .map_err(|error| error.to_string())?;
        let frame_count = samples.data.len() / recording.channels as usize;
        if frame_count.saturating_sub(after_frame_count) < 2 * recording.sample_rate as usize {
            return Ok(None);
        }
        let new_samples = &samples.data[after_frame_count * recording.channels as usize..];
        if !has_speech(new_samples, recording.sample_rate, recording.channels) {
            return Ok(Some(VoiceTranscriptPreview {
                frame_count,
                transcript: None,
            }));
        }
        (
            samples.data.clone(),
            recording.sample_rate,
            recording.channels,
            model_path.clone(),
            frame_count,
        )
    };

    tauri::async_runtime::spawn_blocking(move || {
        let mono = convert_to_mono(&snapshot, channels)?;
        let audio = resample_to_16khz(&mono, sample_rate);
        let transcript = preview_transcript(&audio, &model_path)?;
        Ok(transcript.map(|transcript| VoiceTranscriptPreview {
            frame_count,
            transcript: Some(transcript),
        }))
    })
    .await
    .map_err(|error| error.to_string())?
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
        ..
    }) = purpose
    else {
        return Err("読み上げを開始できていません".into());
    };
    let samples = stop_capture(_stream, samples)?;
    if samples.len() / (channels as usize) < sample_rate as usize / 2
        || !has_speech(&samples, sample_rate, channels)
    {
        return Ok(None);
    }

    tauri::async_runtime::spawn_blocking(move || {
        let samples = convert_to_mono(&samples, channels)?;
        let whisper_audio = resample_to_16khz(&samples, sample_rate);
        let transcript = transcribe(&whisper_audio, "ja", &model_path)?;
        Ok(Some(VoiceReadResult {
            transcript,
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

fn has_speech(samples: &[f32], sample_rate: u32, channels: u16) -> bool {
    let samples_per_window = (sample_rate / 50).max(1) as usize * channels as usize;
    let mut consecutive = 0;
    for window in samples.chunks_exact(samples_per_window) {
        consecutive = if rms(window) >= SPEECH_RMS {
            consecutive + 1
        } else {
            0
        };
        if consecutive == 3 {
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::has_speech;

    #[test]
    fn detects_sustained_speech_after_a_long_pause() {
        let mut samples = vec![0.0; 16_000 * 8];
        samples[320..640].fill(0.2);
        assert!(!has_speech(&samples, 16_000, 1));
        samples.extend([0.2; 960]);
        assert!(has_speech(&samples, 16_000, 1));
    }
}
