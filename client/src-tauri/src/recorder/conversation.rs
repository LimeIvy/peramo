use super::{
    CaptureSamples, RecorderState, RecordingPurpose, WHISPER_MODEL, WHISPER_SAMPLE_RATE,
    conversation_audio::{Boundary, ConversationAudio},
    conversation_text::{ConversationText, Hypothesis, TextUpdate},
    conversation_vad::{ConversationVad, MODEL_RESOURCE},
    convert_to_mono, decode_whisper, normalize_language_code, open_capture, recording_model_path,
    resample_to_16khz, with_whisper_model,
};
use serde::Serialize;
use std::{
    path::PathBuf,
    sync::{Arc, Mutex, mpsc},
    time::Duration,
};
use tauri::{AppHandle, Manager, State, ipc::Channel, path::BaseDirectory};
use whisper_rs::WhisperContext;

pub(super) struct Session {
    id: String,
    stop: mpsc::Sender<()>,
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(crate) enum RecordingEvent {
    Update {
        confirmed: Vec<String>,
        interim: String,
    },
    Finished,
    Error {
        message: String,
    },
}

#[tauri::command]
pub(crate) fn start_recording(
    app: AppHandle,
    state: State<'_, RecorderState>,
    session_id: String,
    device_id: Option<String>,
    model_id: Option<String>,
    language: String,
    threshold_db: Option<f32>,
    events: Channel<RecordingEvent>,
) -> Result<(), String> {
    let model = recording_model_path(&app, model_id)?;
    let language = normalize_language_code(&language)?;
    let vad_model = vad_model_path(&app)?;
    let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
    if slot.is_some() {
        return Err("すでに録音中です".into());
    }
    let (stop, stopped) = mpsc::channel();
    let recording = open_capture(
        device_id,
        RecordingPurpose::Conversation(Session {
            id: session_id.clone(),
            stop,
        }),
    )?;
    let worker = Worker {
        samples: Arc::clone(&recording.samples),
        rate: recording.sample_rate,
        channels: recording.channels,
        language,
        model,
        vad_model,
        threshold_db,
        events,
    };
    *slot = Some(recording);
    tauri::async_runtime::spawn_blocking(move || {
        let result = worker.run(stopped);
        let _ = stop_recording(app.state(), session_id);
        let event = match result {
            Ok(()) => RecordingEvent::Finished,
            Err(message) => RecordingEvent::Error { message },
        };
        let _ = worker.events.send(event);
    });
    Ok(())
}

pub(super) fn vad_model_path(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(path) = app.path().resolve(MODEL_RESOURCE, BaseDirectory::Resource)
        && path.is_file()
    {
        return Ok(path);
    }
    #[cfg(debug_assertions)]
    {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(MODEL_RESOURCE);
        if path.is_file() {
            return Ok(path);
        }
    }
    Err("Silero VADのモデルファイルが見つかりません。".into())
}

#[tauri::command]
pub(crate) fn stop_recording(
    state: State<'_, RecorderState>,
    session_id: String,
) -> Result<(), String> {
    let mut slot = state.recording.lock().map_err(|error| error.to_string())?;
    let matches = slot.as_ref().is_some_and(|item|
        matches!(&item.purpose, RecordingPurpose::Conversation(session) if session.id == session_id)
    );
    if matches && let Some(recording) = slot.take() {
        // Close the microphone before waking the worker so it can drain its final samples.
        drop(recording._stream);
        if let RecordingPurpose::Conversation(session) = recording.purpose {
            let _ = session.stop.send(());
        }
    }
    Ok(())
}

struct Worker {
    samples: Arc<Mutex<CaptureSamples>>,
    rate: u32,
    channels: u16,
    language: String,
    model: PathBuf,
    vad_model: PathBuf,
    threshold_db: Option<f32>,
    events: Channel<RecordingEvent>,
}

impl Worker {
    fn run(&self, stopped: mpsc::Receiver<()>) -> Result<(), String> {
        let mut audio = ConversationAudio::new(WHISPER_SAMPLE_RATE as usize);
        let mut vad = ConversationVad::new(&self.vad_model, self.threshold_db)?;
        let mut text = ConversationText::default();
        let mut last_interim = String::new();
        loop {
            let stopping = !matches!(
                stopped.recv_timeout(Duration::from_millis(80)),
                Err(mpsc::RecvTimeoutError::Timeout)
            );
            let (samples, error) = {
                let mut capture = self.samples.lock().map_err(|error| error.to_string())?;
                (std::mem::take(&mut capture.data), capture.error.take())
            };
            let finishing = stopping || error.is_some();
            let mono = convert_to_mono(&samples, self.channels)?;
            let samples = resample_to_16khz(&mono, self.rate);
            let mut ready = vad.push(&samples, finishing, &mut audio)?;
            if finishing {
                ready.extend(audio.finish());
            }
            for window in ready {
                let result = if window.samples.is_empty() {
                    Hypothesis::default()
                } else {
                    self.decode(&window.samples, window.boundary == Boundary::Pause)?
                };
                self.send(
                    text.update(result, Some(window.boundary)),
                    &mut last_interim,
                )?;
            }
            if finishing {
                self.send(
                    text.update(Hypothesis::default(), Some(Boundary::Pause)),
                    &mut last_interim,
                )?;
                return error.map_or(Ok(()), Err);
            }
            if let Some(draft) = audio.draft() {
                let result = self.decode(draft, false)?;
                self.send(text.update(result, None), &mut last_interim)?;
            }
        }
    }

    fn decode(&self, samples: &[f32], finalized: bool) -> Result<Hypothesis, String> {
        let mut cache = WHISPER_MODEL.lock().map_err(|error| error.to_string())?;
        with_whisper_model(&mut cache, &self.model, |context| {
            decode_timed(context, samples, &self.language, finalized)
        })
    }

    fn send(&self, update: TextUpdate, last_interim: &mut String) -> Result<(), String> {
        if update.confirmed.is_empty() && *last_interim == update.interim {
            return Ok(());
        }
        last_interim.clone_from(&update.interim);
        self.events
            .send(RecordingEvent::Update {
                confirmed: update.confirmed,
                interim: update.interim,
            })
            .map_err(|error| error.to_string())
    }
}

fn decode_timed(
    context: &WhisperContext,
    audio: &[f32],
    language: &str,
    finalized: bool,
) -> Result<Hypothesis, String> {
    // Short replies can be misrecognized with the reduced context used for live drafts.
    let minimum_context = if finalized && audio.len() < WHISPER_SAMPLE_RATE as usize {
        240
    } else {
        0
    };
    let audio_context = (audio.len().div_ceil(320) + 100).clamp(minimum_context, 1500) as i32;
    let state = decode_whisper(context, audio, language, audio_context, true)?;
    let mut bytes = Vec::new();
    let mut token_ends = Vec::new();
    let mut timestamp = 0;
    for segment in state.as_iter() {
        for index in 0..segment.n_tokens() {
            let Some(token) = segment.get_token(index) else {
                continue;
            };
            if token.token_id() >= context.token_eot() {
                continue;
            }
            bytes.extend_from_slice(token.to_bytes().map_err(|error| error.to_string())?);
            let end = token.token_data().t1;
            timestamp = timestamp.max(if end < 0 {
                segment.end_timestamp()
            } else {
                end
            });
            token_ends.push((bytes.len(), timestamp));
        }
    }
    let text = match String::from_utf8(bytes) {
        Ok(text) => {
            token_ends.retain(|(offset, _)| text.is_char_boundary(*offset));
            text
        }
        Err(error) => {
            token_ends.clear();
            String::from_utf8_lossy(error.as_bytes()).into_owned()
        }
    };
    Ok(Hypothesis { text, token_ends })
}
