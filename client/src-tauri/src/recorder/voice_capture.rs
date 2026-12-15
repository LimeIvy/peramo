use super::{
    RecorderState, Recording, RecordingPurpose, convert_to_mono, normalize_language_code,
    preview_transcript, resample_to_16khz, start_capture, stop_capture, transcribe,
};
use crate::model_manager;
use serde::Serialize;
use std::path::PathBuf;
use tauri::{AppHandle, State, ipc::Response};

pub(super) const CAPTURE_LIMIT_SECONDS: usize = 45;
const SPEECH_RMS: f32 = 0.012;

pub(super) struct VoiceCapture {
    id: String,
    transcription: Option<VoiceTranscription>,
}

struct VoiceTranscription {
    model_path: PathBuf,
    language: String,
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
    language: Option<String>,
) -> Result<(), String> {
    let transcription = model_id
        .map(|id| -> Result<VoiceTranscription, String> {
            let dir = model_manager::model_dir(&app, "whisper")?;
            Ok(VoiceTranscription {
                model_path: model_manager::installed_whisper_model_path(&dir, &id)?,
                language: normalize_language_code(language.as_deref().unwrap_or("ja"))?,
            })
        })
        .transpose()?;
    start_capture(
        &state,
        Some(device_id),
        RecordingPurpose::Voice(VoiceCapture {
            id: capture_id,
            transcription,
        }),
    )
}

#[tauri::command]
pub(crate) fn start_practice_capture(
    state: State<'_, RecorderState>,
    capture_id: String,
    device_id: Option<String>,
) -> Result<(), String> {
    start_capture(
        &state,
        device_id,
        RecordingPurpose::Voice(VoiceCapture {
            id: capture_id,
            transcription: None,
        }),
    )
}

#[tauri::command]
pub(crate) async fn finish_practice_capture(
    state: State<'_, RecorderState>,
    capture_id: String,
) -> Result<Response, String> {
    let recording = {
        let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
        let is_practice = slot.as_ref().is_some_and(|item| {
            matches!(&item.purpose, RecordingPurpose::Voice(voice)
                if voice.id == capture_id && voice.transcription.is_none())
        });
        if !is_practice {
            return Err("発音練習の録音がありません。".into());
        }
        slot.take().ok_or("発音練習の録音がありません。")?
    };

    tauri::async_runtime::spawn_blocking(move || {
        let Recording {
            _stream,
            samples,
            sample_rate,
            channels,
            ..
        } = recording;
        let samples = stop_capture(_stream, samples)?;
        if samples.len() / (channels as usize) < sample_rate as usize / 2 {
            return Err("録音時間が短すぎます。もう一度録音してください。".into());
        }
        let mono = convert_to_mono(&samples, channels)?;
        let samples = resample_to_16khz(&mono, sample_rate);
        Ok(Response::new(encode_recording_wav(
            &samples,
            super::WHISPER_SAMPLE_RATE,
        )))
    })
    .await
    .map_err(|error| error.to_string())?
}

fn encode_recording_wav(samples: &[f32], sample_rate: u32) -> Vec<u8> {
    let data_size = (samples.len() * 2) as u32;
    let mut wav = Vec::with_capacity(44 + data_size as usize);
    wav.extend_from_slice(b"RIFF");
    wav.extend_from_slice(&(36 + data_size).to_le_bytes());
    wav.extend_from_slice(b"WAVEfmt ");
    wav.extend_from_slice(&16_u32.to_le_bytes()); // PCM format chunk size
    wav.extend_from_slice(&1_u16.to_le_bytes()); // PCM format
    wav.extend_from_slice(&1_u16.to_le_bytes()); // Mono
    wav.extend_from_slice(&sample_rate.to_le_bytes());
    wav.extend_from_slice(&(sample_rate * 2).to_le_bytes());
    wav.extend_from_slice(&2_u16.to_le_bytes()); // Bytes per frame
    wav.extend_from_slice(&16_u16.to_le_bytes()); // Bits per sample
    wav.extend_from_slice(b"data");
    wav.extend_from_slice(&data_size.to_le_bytes());
    for sample in samples {
        wav.extend_from_slice(&((*sample * 32768.0).round() as i16).to_le_bytes());
    }
    wav
}

#[tauri::command]
pub(crate) fn start_mic_meter(
    state: State<'_, RecorderState>,
    session_id: String,
    device_id: Option<String>,
) -> Result<(), String> {
    start_capture(&state, device_id, RecordingPurpose::Meter(session_id))
}

#[tauri::command]
pub(crate) fn get_mic_meter(
    state: State<'_, RecorderState>,
    session_id: String,
) -> Result<f32, String> {
    let slot = state.recording.lock().map_err(|error| error.to_string())?;
    let recording = slot.as_ref().filter(|item| {
        matches!(&item.purpose, RecordingPurpose::Meter(id) if id == &session_id)
    }).ok_or("マイクテストが開始されていません。")?;
    let samples = recording.samples.lock().map_err(|error| error.to_string())?;
    if let Some(error) = &samples.error {
        return Err(error.clone());
    }
    Ok(samples.meter_level.unwrap_or(0.0))
}

#[tauri::command]
pub(crate) fn stop_mic_meter(
    state: State<'_, RecorderState>,
    session_id: String,
) -> Result<(), String> {
    let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
    if slot.as_ref().is_some_and(|item| {
        matches!(&item.purpose, RecordingPurpose::Meter(id) if id == &session_id)
    }) {
        *slot = None;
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
    let (snapshot, sample_rate, channels, model_path, language, frame_count) = {
        let slot = state.recording.lock().map_err(|error| error.to_string())?;
        let Some(recording) = slot
            .as_ref()
            .filter(|item| matches_capture(item, &capture_id))
        else {
            return Ok(None);
        };
        let RecordingPurpose::Voice(VoiceCapture {
            transcription: Some(transcription),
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
            transcription.model_path.clone(),
            transcription.language.clone(),
            frame_count,
        )
    };

    tauri::async_runtime::spawn_blocking(move || {
        let mono = convert_to_mono(&snapshot, channels)?;
        let audio = resample_to_16khz(&mono, sample_rate);
        let transcript = preview_transcript(&audio, &language, &model_path)?;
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
        transcription: Some(transcription),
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
        let transcript = transcribe(
            &whisper_audio,
            &transcription.language,
            &transcription.model_path,
        )?;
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
    use super::{encode_recording_wav, has_speech};

    #[test]
    fn encodes_practice_recording_as_mono_pcm_wav() {
        let wav = encode_recording_wav(&[-1.0, 0.0, 1.0], 16_000);
        assert_eq!(&wav[..4], b"RIFF");
        assert_eq!(&wav[8..16], b"WAVEfmt ");
        assert_eq!(&wav[22..24], &1_u16.to_le_bytes());
        assert_eq!(&wav[24..28], &16_000_u32.to_le_bytes());
        assert_eq!(&wav[40..44], &6_u32.to_le_bytes());
        assert_eq!(&wav[44..], &[0, 128, 0, 0, 255, 127]);
    }

    #[test]
    fn detects_sustained_speech_after_a_long_pause() {
        let mut samples = vec![0.0; 16_000 * 8];
        samples[320..640].fill(0.2);
        assert!(!has_speech(&samples, 16_000, 1));
        samples.extend([0.2; 960]);
        assert!(has_speech(&samples, 16_000, 1));
    }
}
