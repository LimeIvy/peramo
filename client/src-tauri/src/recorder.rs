use crate::model_manager;
use cpal::{
    traits::{DeviceTrait, HostTrait, StreamTrait},
    SampleFormat,
};
use serde::Serialize;
use std::sync::{Arc, Mutex, TryLockError, atomic::{AtomicU64, Ordering}};
use std::path::{Path, PathBuf};
use whisper_rs::{
    FullParams,
    SamplingStrategy,
    WhisperContext,
    WhisperContextParameters,
    WhisperState,
};

pub(crate) mod conversation;
mod conversation_audio;
mod conversation_text;
mod conversation_vad;

fn speech_threshold_power(value: Option<f32>, default_db: f32) -> f32 {
    let db = value.filter(|db| db.is_finite()).unwrap_or(default_db);
    10.0_f32.powf(db.clamp(-60.0, -20.0) / 10.0)
}

fn exceeds_speech_threshold(samples: &[f32], threshold_power: f32) -> bool {
    let energy = samples.iter().map(|sample| sample * sample).sum::<f32>();
    energy > samples.len() as f32 * threshold_power
}
pub(crate) mod voice_capture;
pub(crate) mod output_capture;
#[cfg(all(windows, feature = "whisper-cuda"))]
pub(crate) mod whisper_cuda;

static WHISPER_MODEL: Mutex<Option<LoadedWhisperModel>> = Mutex::new(None);
static WHISPER_WARMUP_REQUEST: AtomicU64 = AtomicU64::new(0);

struct LoadedWhisperModel {
    path: PathBuf,
    context: WhisperContext,
    backend: WhisperBackend,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum WhisperBackend {
    Cpu,
    Cuda,
    CpuFallback,
}

#[tauri::command]
pub async fn warm_up_whisper(app: tauri::AppHandle, model_id: Option<String>) -> Result<String, String> {
    let request = WHISPER_WARMUP_REQUEST.fetch_add(1, Ordering::Relaxed) + 1;
    let (id, path) = model_manager::prepare_whisper_model(&app, model_id.as_deref()).await?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut model = WHISPER_MODEL.lock().map_err(|error| error.to_string())?;
        if WHISPER_WARMUP_REQUEST.load(Ordering::Relaxed) == request {
            get_whisper_model(&mut model, &path)?;
        }
        Ok(id)
    }).await.map_err(|error| error.to_string())?
}

fn should_use_whisper_gpu() -> bool {
    if !cfg!(feature = "whisper-cuda")
        || std::env::var_os("PERAMO_WHISPER_DEVICE").as_deref() == Some("cpu".as_ref())
    {
        return false;
    }
    #[cfg(all(windows, feature = "whisper-cuda"))]
    return whisper_cuda::runtime_available();
    #[cfg(not(all(windows, feature = "whisper-cuda")))]
    true
}

fn load_whisper_model(path: &Path, backend: WhisperBackend) -> Result<LoadedWhisperModel, String> {
    let mut parameters = WhisperContextParameters::default();
    parameters.use_gpu(backend == WhisperBackend::Cuda);
    let context = WhisperContext::new_with_params(path, parameters)
        .map_err(|error| format!("Whisperモデルの読み込みに失敗しました: {error}"))?;
    Ok(LoadedWhisperModel {
        path: path.to_owned(),
        context,
        backend,
    })
}

fn get_whisper_model<'a>(
    cache: &'a mut Option<LoadedWhisperModel>,
    path: &Path,
) -> Result<&'a LoadedWhisperModel, String> {
    let prefer_gpu = should_use_whisper_gpu();
    if cache.as_ref().is_none_or(|model| {
        let gpu_previously_available = model.backend != WhisperBackend::Cpu;
        model.path != path || gpu_previously_available != prefer_gpu
    }) {
        // 古いモデルを先に解放して、モデル切り替えでメモリを二重に使わない。
        *cache = None;
        let loaded = if prefer_gpu {
            match load_whisper_model(path, WhisperBackend::Cuda) {
                Ok(model) => model,
                Err(error) => {
                    log::warn!("WhisperのGPUモデルを読み込めなかったためCPUで再試行します: {error}");
                    load_whisper_model(path, WhisperBackend::CpuFallback)?
                }
            }
        } else {
            load_whisper_model(path, WhisperBackend::Cpu)?
        };
        *cache = Some(loaded);
    }
    cache.as_ref().ok_or_else(|| "Whisperモデルを取得できませんでした。".into())
}

#[derive(Default)]
pub struct RecorderState {
    recording: Mutex<Option<Recording>>,
}

struct Recording {
    _stream: cpal::Stream,
    samples: Arc<Mutex<CaptureSamples>>,
    sample_rate: u32,
    channels: u16,
    purpose: RecordingPurpose,
}

enum RecordingPurpose {
    Conversation(conversation::Session),
    Voice(voice_capture::VoiceCapture),
    Meter(String),
}

struct CaptureSamples {
    data: Vec<f32>,
    limit: usize,
    error: Option<String>,
    meter_level: Option<f32>,
}

impl CaptureSamples {
    fn extend(&mut self, samples: impl IntoIterator<Item = f32>) {
        if let Some(level) = &mut self.meter_level {
            let (energy, count) = samples.into_iter().fold((0.0, 0), |(energy, count), sample| {
                (energy + sample * sample, count + 1)
            });
            *level = if count > 0 { (energy / count as f32).sqrt() } else { 0.0 };
            return;
        }
        let remaining = self.limit.saturating_sub(self.data.len());
        let mut samples = samples.into_iter();
        self.data.extend(samples.by_ref().take(remaining));
        if samples.next().is_some() && self.error.is_none() {
            self.error = Some("文字起こしが追いつかず、一部のマイク音声を取り込めませんでした。".into());
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioInputDevice {
    id: String,
    name: String,
    is_default: bool,
}

fn recording_model_path(app: &tauri::AppHandle, model_id: Option<String>) -> Result<PathBuf, String> {
    let path = match model_id {
        Some(id) => {
            let dir = model_manager::model_dir(app, "whisper")?;
            model_manager::installed_whisper_model_path(&dir, &id)?
        }
        None => {
            let path = Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("models")
                .join("ggml-base.bin");
            if !path.is_file() {
                return Err("設定でWhisperモデルをダウンロードし、選択してください。".into());
            }
            path
        }
    };

    Ok(path)
}

fn start_capture(
    state: &RecorderState,
    device_id: Option<String>,
    purpose: RecordingPurpose,
) -> Result<(), String> {
    let mut recording = state.recording.lock().map_err(|error| error.to_string())?;
    if recording.is_some() {
        return Err("すでに録音中です".into());
    }
    *recording = Some(open_capture(device_id, purpose)?);
    Ok(())
}

fn open_capture(device_id: Option<String>, purpose: RecordingPurpose) -> Result<Recording, String> {
    let host = cpal::default_host();

    let device = match device_id {
      Some(selected_id) => {
          let parsed_id = selected_id
              .parse::<cpal::DeviceId>()
              .map_err(|error| {
                  format!("マイクIDが不正です: {error}")
              })?;

          host.device_by_id(&parsed_id)
              .filter(|device|
              device.supports_input())
              .ok_or_else(|| {
                  format!(
                      "選択されたマイクが見つかりません: {selected_id}"
                  )
              })?
      }

      None => host
          .default_input_device()
          .ok_or("使用できるマイクが見つかりません")?,
  };


    let supported_config = device
        .default_input_config()
        .map_err(|error| error.to_string())?;

    let sample_format =
    supported_config.sample_format();
    let config = supported_config.config();

    let sample_rate = config.sample_rate;
    let channels = config.channels;
    if sample_rate == 0 || channels == 0 {
        return Err("マイクの音声形式が不正です".into());
    }
    let limit = match &purpose {
        RecordingPurpose::Conversation(_) => sample_rate as usize * channels as usize * 60,
        RecordingPurpose::Voice(_) => {
            sample_rate as usize * channels as usize * voice_capture::CAPTURE_LIMIT_SECONDS
        }
        RecordingPurpose::Meter(_) => 0,
    };
    let samples = Arc::new(Mutex::new(CaptureSamples {
        data: Vec::new(),
        limit,
        error: None,
        meter_level: matches!(&purpose, RecordingPurpose::Meter(_)).then_some(0.0),
    }));

    let stream = match sample_format {
        SampleFormat::F32 => {
            build_f32_stream(&device, &config,
            samples.clone())?
        }
        SampleFormat::I16 => {
            build_i16_stream(&device, &config,
            samples.clone())?
        }
        SampleFormat::U16 => {
            build_u16_stream(&device, &config,
            samples.clone())?
        }
        format => {
            return Err(format!(
                "未対応の音声形式です: {format}"
            ));
        }
    };

    stream.play().map_err(|error|
    error.to_string())?;

    Ok(Recording {
        _stream: stream,
        samples,
        sample_rate,
        channels,
        purpose,
    })
}

fn stop_capture(stream: cpal::Stream, samples: Arc<Mutex<CaptureSamples>>) -> Result<Vec<f32>, String> {
    drop(stream);
    Arc::try_unwrap(samples)
        .map_err(|_| "音声データを取得できませんでした")?
        .into_inner()
        .map(|samples| samples.data)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_input_devices()
-> Result<Vec<AudioInputDevice>, String> {
    let host = cpal::default_host();

    let default_id = host
        .default_input_device()
        .and_then(|device| device.id().ok());

    let devices = host
        .input_devices()
        .map_err(|error| error.to_string())?
          .filter_map(|device| {
          let id = device.id().ok()?;
          let description = device.description().ok()?;

          let display_name = format_device_name(
              description.name(),
              description.manufacturer(),
              description.driver(),
          );

          Some(AudioInputDevice {
              id: id.to_string(),
              name: display_name,
              is_default: default_id.as_ref() ==
              Some(&id),
          })
        })
        .collect();

    Ok(devices)
}

fn format_device_name(
    device_name: &str,
    manufacturer: Option<&str>,
    driver: Option<&str>,
) -> String {
    let Some(provider) = manufacturer.or(driver) else {
        return device_name.to_string();
    };

    let provider = provider
        .replace("(R)", "")
        .replace('®', "");

    format!("{} ({device_name})", provider.trim())
}

fn build_f32_stream(
    device: &cpal::Device,
    config: &cpal::StreamConfig,
    samples: Arc<Mutex<CaptureSamples>>,
) -> Result<cpal::Stream, String> {
    let on_error = stream_error_handler(&samples);
    device
        .build_input_stream(
            config,
            move |input: &[f32], _| {
                if let Ok(mut samples) =
                samples.lock() {

                    samples.extend(input.iter().copied());
                }
            },
            on_error,
            None,
        )
        .map_err(|error| error.to_string())
}

fn build_i16_stream(
    device: &cpal::Device,
    config: &cpal::StreamConfig,
    samples: Arc<Mutex<CaptureSamples>>,
) -> Result<cpal::Stream, String> {
    let on_error = stream_error_handler(&samples);
    device
        .build_input_stream(
            config,
            move |input: &[i16], _| {
                if let Ok(mut samples) =
                samples.lock() {
                    samples.extend(
                        input
                            .iter()
                            .map(|sample| {
                                *sample as f32 /
                                i16::MAX as f32
                            }),
                    );
                }
            },
            on_error,
            None,
        )
        .map_err(|error| error.to_string())
}

fn build_u16_stream(
    device: &cpal::Device,
    config: &cpal::StreamConfig,
    samples: Arc<Mutex<CaptureSamples>>,
) -> Result<cpal::Stream, String> {
    let on_error = stream_error_handler(&samples);
    device
        .build_input_stream(
            config,
            move |input: &[u16], _| {
                if let Ok(mut samples) =
                samples.lock() {
                    samples.extend(
                        input
                            .iter()
                            .map(|sample| {
                                (*sample as f32
                                    / u16::MAX as
                                    f32)
                                    * 2.0
                                    - 1.0
                            }),
                    );
                }
            },
            on_error,
            None,
        )
        .map_err(|error| error.to_string())
}

fn stream_error_handler(samples: &Arc<Mutex<CaptureSamples>>) -> impl FnMut(cpal::StreamError) + use<> {
    let samples = Arc::clone(samples);
    move |error| {
        let error = format!("マイク入力エラー: {error}");
        log::error!("{error}");
        if let Ok(mut capture) = samples.lock() {
            capture.error.get_or_insert(error);
        }
    }
}

const WHISPER_SAMPLE_RATE: u32 = 16_000;

fn convert_to_mono(
    samples: &[f32],
    channels: u16,
) -> Result<Vec<f32>, String> {
    if channels == 0 {
        return Err("チャンネル数が不正です".into());
    }

    if channels == 1 {
        return Ok(samples.to_vec());
    }

    let channel_count = channels as usize;

    let mono = samples
        .chunks_exact(channel_count)
        .map(|frame| {
            frame.iter().sum::<f32>() /
            channel_count as f32
        })
        .collect();

    Ok(mono)
}

fn resample_to_16khz(
    samples: &[f32],
    source_sample_rate: u32,
) -> Vec<f32> {
    if source_sample_rate == WHISPER_SAMPLE_RATE {
        return samples.to_vec();
    }

    if samples.is_empty() || source_sample_rate ==
    0 {
        return Vec::new();
    }

    let output_length = samples.len()
        * WHISPER_SAMPLE_RATE as usize
        / source_sample_rate as usize;

    let rate =
        source_sample_rate as f64
            / WHISPER_SAMPLE_RATE as f64;

    (0..output_length)
        .map(|index| {
            let source_position = index as f64 *
            rate;
            let left_index =
            source_position.floor() as usize;
            let right_index =
                (left_index + 1).min(samples.len()
                - 1);

            let fraction =
                (source_position - left_index as
                f64) as f32;

            let left = samples[left_index];
            let right = samples[right_index];

            left + (right - left) * fraction
        })
        .collect()
}

fn normalize_language_code(locale: &str) -> Result<String, String> {
    let language = locale
        .split(['-', '_'])
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase();

    if language.contains('\0') || whisper_rs::get_lang_id(&language).is_none() {
        return Err(format!("未対応の音声認識言語です: {locale}"));
    }

    Ok(language)
}

fn transcribe(audio: &[f32], locale: &str, model_path: &Path) -> Result<String, String> {
    let mut cache = WHISPER_MODEL.lock().map_err(|error| error.to_string())?;
    transcribe_with_model(audio, locale, model_path, &mut cache, 0)
}

fn preview_transcript(audio: &[f32], model_path: &Path) -> Result<Option<String>, String> {
    let mut cache = match WHISPER_MODEL.try_lock() {
        Ok(cache) => cache,
        Err(TryLockError::WouldBlock) => return Ok(None),
        Err(error) => return Err(error.to_string()),
    };
    // Whisper uses 20 ms per audio context step. Keep two seconds of padding for drafts.
    let audio_context = (audio.len().div_ceil(320) + 100).min(1500) as i32;
    transcribe_with_model(audio, "ja", model_path, &mut cache, audio_context).map(Some)
}

fn transcribe_with_model(
    audio: &[f32],
    locale: &str,
    model_path: &Path,
    cache: &mut Option<LoadedWhisperModel>,
    audio_context: i32,
) -> Result<String, String> {
    if audio.is_empty() {
        return Err("音声データが空です".into());
    }

    let language = normalize_language_code(locale)?;
    with_whisper_model(cache, model_path, |context| run_whisper(context, audio, &language, audio_context))
}

fn with_whisper_model<T>(
    cache: &mut Option<LoadedWhisperModel>,
    model_path: &Path,
    decode: impl Fn(&WhisperContext) -> Result<T, String>,
) -> Result<T, String> {
    let model = get_whisper_model(cache, model_path)?;
    match decode(&model.context) {
        Err(error) if model.backend == WhisperBackend::Cuda => {
            log::warn!("WhisperのGPU認識に失敗したためCPUで再試行します: {error}");
            *cache = None;
            let model = cache.insert(load_whisper_model(model_path, WhisperBackend::CpuFallback)?);
            decode(&model.context)
        }
        result => result,
    }
}

fn run_whisper(
    context: &WhisperContext,
    audio: &[f32],
    language: &str,
    audio_context: i32,
) -> Result<String, String> {
    let state = decode_whisper(context, audio, language, audio_context, false)?;
    let segments = state.as_iter()
        .map(|segment| segment.to_str_lossy().map(|text| text.into_owned()).map_err(|error| error.to_string()))
        .collect::<Result<Vec<_>, _>>()?;
    Ok(segments.join("").trim().to_string())
}

fn decode_whisper(
    context: &WhisperContext,
    audio: &[f32],
    language: &str,
    audio_context: i32,
    token_timestamps: bool,
) -> Result<WhisperState, String> {
    let mut state = context
        .create_state()
        .map_err(|error| {
            format!("Whisperの初期化に失敗しました: {error}")
        })?;

    let mut parameters = FullParams::new(
        SamplingStrategy::Greedy { best_of: 1 },
    );

    // 翻訳せず、話した言語のまま文字にする
    parameters.set_translate(false);

    // 日本語・英語などを自動判定する
    parameters.set_language(None);
    parameters.set_language(Some(language));
    parameters.set_detect_language(false);

    parameters.set_n_threads(4);
    if audio_context > 0 {
        parameters.set_audio_ctx(audio_context);
    }
    if token_timestamps {
        parameters.set_token_timestamps(true);
    }
    parameters.set_print_special(false);
    parameters.set_print_progress(false);
    parameters.set_print_realtime(false);
    parameters.set_print_timestamps(false);

    state
        .full(parameters, audio)
        .map_err(|error| {
            format!("文字起こしに失敗しました:{error}")
        })?;

    Ok(state)
}

#[cfg(test)]
mod tests {
    use super::{format_device_name, normalize_language_code};

    #[test]
    fn uses_driver_when_manufacturer_is_missing() {
        assert_eq!(
            format_device_name(
                "マイク配列",
                None,
                Some("Realtek(R) Audio"),
            ),
            "Realtek Audio (マイク配列)",
        );
    }

    #[test]
    fn falls_back_to_device_name_without_provider() {
        assert_eq!(
            format_device_name("マイク配列", None, None),
            "マイク配列",
        );
    }

    #[test]
    fn converts_locale_to_whisper_language() {
        assert_eq!(normalize_language_code("ja-JP").unwrap(), "ja");
        assert_eq!(normalize_language_code("en-US").unwrap(), "en");
        assert_eq!(normalize_language_code("zh-CN").unwrap(), "zh");
        assert_eq!(normalize_language_code("fr").unwrap(), "fr");
        assert!(normalize_language_code("zz").is_err());
        assert!(normalize_language_code("ja\0").is_err());
    }
}
