use std::{
    path::Path,
    sync::{Mutex, MutexGuard},
    time::{Duration, Instant},
};

#[cfg(windows)]
use std::{
    fs::{self, File},
    path::PathBuf,
    process::Command,
};

#[cfg(windows)]
use crate::windows_job::JobChild as Child;
#[cfg(not(windows))]
use std::process::Child;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[cfg(windows)]
const HOST: &str = "127.0.0.1";
#[cfg(windows)]
const PORT: u16 = 1919;
const LACI_LANGUAGES: [&str; 9] = ["cmn", "en_us", "ja", "ko", "de", "es", "fr_fr", "it", "ru"];
const LACI_RESOURCE: &str = "resources/zonos3-laci";
const STARTUP_TIMEOUT: Duration = Duration::from_secs(60);
const LOG_HINT: &str = "AppLocalData/logs/zonos3.log を確認してください。";

// Peramo が起動した子だけをここで管理する。
#[derive(Default)]
pub struct ZonosServer {
    state: Mutex<ProcessState>,
}

#[derive(Default)]
struct ProcessState {
    child: Option<RunningProcess>,
    generation: u64,
    last_exit: Option<String>,
}

struct RunningProcess {
    child: Child,
    port: u16,
    started_at: Instant,
}

#[derive(Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum ZonosStatus {
    Stopped,
    Starting,
    Ready {
        #[serde(rename = "baseUrl")]
        base_url: String,
        generation: u64,
    },
    Failed {
        message: String,
    },
}

#[derive(Deserialize)]
struct Capabilities {
    speaker_embedding_dim: Option<u32>,
    speaker_embedding_upload: bool,
    speaker_audio_upload: bool,
    speaker_cfg_supported: bool,
    speaker_cfg_modes: Vec<String>,
    #[serde(default)]
    laci_languages: Vec<String>,
}

impl ZonosServer {
    fn lock(&self) -> Result<MutexGuard<'_, ProcessState>, String> {
        self.state
            .lock()
            .map_err(|_| "ZONOS3の実行状態を取得できませんでした。".into())
    }

    fn start(&self, data_dir: &Path, laci_dir: &Path) -> Result<(), String> {
        let mut state = self.lock()?;
        state.check_child()?;
        if state.child.is_some() {
            return Ok(());
        }

        let (child, port) = spawn_server(data_dir, laci_dir)?;
        state.generation += 1;
        state.last_exit = None;
        state.child = Some(RunningProcess {
            child,
            port,
            started_at: Instant::now(),
        });
        Ok(())
    }

    pub fn stop(&self) -> Result<(), String> {
        let mut state = self.lock()?;
        state.check_child()?;
        if let Some(process) = state.child.as_mut() {
            process
                .child
                .kill()
                .map_err(|error| format!("ZONOS3を停止できませんでした: {error}"))?;
            process
                .child
                .wait()
                .map_err(|error| format!("ZONOS3の終了を確認できませんでした: {error}"))?;
        }

        // 停止に失敗したときは ? で戻るので、操作ハンドルが残る。
        state.child = None;
        state.last_exit = None;
        Ok(())
    }

    async fn status(&self) -> Result<ZonosStatus, String> {
        let (generation, port) = {
            let mut state = self.lock()?;
            state.check_child()?;
            let Some(process) = state.child.as_ref() else {
                return Ok(state.inactive_status());
            };
            (state.generation, process.port)
        };

        // HTTP待ちの間に停止ボタンが押せるよう、ロックを解放してから通信する。
        let base_url = format!("http://127.0.0.1:{port}");
        let probe = probe_capabilities(&base_url).await;

        let mut state = self.lock()?;
        state.check_child()?;
        let Some(process) = state.child.as_ref() else {
            return Ok(state.inactive_status());
        };

        if state.generation != generation {
            return Ok(ZonosStatus::Starting);
        }

        match probe {
            Ok(true) => Ok(ZonosStatus::Ready {
                base_url,
                generation,
            }),
            Ok(false) => Ok(ZonosStatus::Failed {
                message: format!(
                    "ZONOS3の音声登録・Embedding・Speaker CFG・全言語のLACIを確認できませんでした。{LOG_HINT}"
                ),
            }),
            Err(_) if process.started_at.elapsed() < STARTUP_TIMEOUT => Ok(ZonosStatus::Starting),
            Err(error) => Ok(ZonosStatus::Failed {
                message: format!("ZONOS3に接続できませんでした: {error}。{LOG_HINT}"),
            }),
        }
    }
}

impl ProcessState {
    fn check_child(&mut self) -> Result<(), String> {
        if let Some(process) = self.child.as_mut() {
            if let Some(exit) = process
                .child
                .try_wait()
                .map_err(|error| format!("ZONOS3の状態を確認できませんでした: {error}"))?
            {
                self.child = None;
                self.last_exit = Some(format!("ZONOS3が終了しました（{exit}）。{LOG_HINT}"));
            }
        }
        Ok(())
    }

    fn inactive_status(&self) -> ZonosStatus {
        match &self.last_exit {
            Some(message) => ZonosStatus::Failed {
                message: message.clone(),
            },
            None => ZonosStatus::Stopped,
        }
    }
}

#[cfg(windows)]
fn required_file(path: PathBuf) -> Result<PathBuf, String> {
    match fs::metadata(&path) {
        Ok(metadata) if metadata.is_file() && metadata.len() > 0 => Ok(path),
        Ok(_) => Err(format!("ZONOS3のファイルが無効です: {}", path.display())),
        Err(error) => Err(format!(
            "ZONOS3のファイルを確認できません: {} ({error})",
            path.display()
        )),
    }
}

#[cfg(windows)]
fn spawn_server(data_dir: &Path, laci_dir: &Path) -> Result<(Child, u16), String> {
    if !cfg!(target_arch = "x86_64") {
        return Err("このZONOS3ランタイムはWindows x64用です。".into());
    }

    let runtime = data_dir.join(crate::zonos_install::CUDA_RUNTIME_SUBDIR);
    let models = data_dir.join("models/zonos3");
    let exe = runtime.join("zonos3-server.exe");
    let ffmpeg = runtime.join("ffmpeg.exe");
    let backbone = required_file(models.join("backbone-ptq.gguf"))?;
    let zac = required_file(models.join("zac-keep2.gguf"))?;
    let speaker_encoder = required_file(models.join("spk-encoder.gguf"))?;

    for name in crate::zonos_install::RUNTIME_FILES {
        required_file(runtime.join(name))?;
    }

    let listener = crate::reserve_loopback_port(PORT)
        .map_err(|error| format!("ZONOS3用のポートを確保できません: {error}"))?;
    let port = listener
        .local_addr()
        .map_err(|error| error.to_string())?
        .port();

    let log_dir = data_dir.join("logs");
    fs::create_dir_all(&log_dir)
        .map_err(|error| format!("ZONOS3のログフォルダを作成できません: {error}"))?;
    let log = File::create(log_dir.join("zonos3.log"))
        .map_err(|error| format!("ZONOS3のログを作成できません: {error}"))?;

    let mut command = Command::new(exe);
    command
        // Relative head paths also work when the installation path contains Japanese characters.
        .current_dir(laci_dir)
        .env("ZONOS3_FFMPEG", ffmpeg)
        .env_remove("ZONOS3_ACCESS_TOKEN")
        .arg(backbone)
        .arg("--zac")
        .arg(zac)
        .arg("--spk-encoder")
        .arg(speaker_encoder)
        .args([
            "--host",
            HOST,
            "--port",
            &port.to_string(),
            "--gpu",
            "--batch",
            "2",
            // Each ZAC lane reserves its own decoder workspace.
            "--zac-threads",
            "1",
        ]);

    for lang in LACI_LANGUAGES {
        required_file(laci_dir.join(format!("{lang}.json")))?;
        command
            .arg("--laci-heads")
            .arg(format!("{lang}={lang}.json"));
    }

    drop(listener);
    Child::spawn(&command, log)
        .map(|child| (child, port))
        .map_err(|error| format!("ZONOS3を起動できませんでした: {error}。{LOG_HINT}"))
}

#[cfg(not(windows))]
fn spawn_server(_data_dir: &Path, _laci_dir: &Path) -> Result<(Child, u16), String> {
    Err("このZONOS3ランタイムはWindows x64用です。".into())
}

async fn probe_capabilities(base_url: &str) -> Result<bool, reqwest::Error> {
    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(2))
        .build()?;

    let capabilities = client
        .get(format!("{base_url}/v2/capabilities"))
        .send()
        .await?
        .error_for_status()?
        .json::<Capabilities>()
        .await?;

    Ok(LACI_LANGUAGES.iter().all(|lang| {
        capabilities
            .laci_languages
            .iter()
            .any(|loaded| loaded == lang)
    }) && capabilities.speaker_embedding_dim == Some(192)
        && capabilities.speaker_embedding_upload
        && capabilities.speaker_audio_upload
        && capabilities.speaker_cfg_supported
        && capabilities
            .speaker_cfg_modes
            .iter()
            .any(|mode| mode == "embedding"))
}

#[tauri::command]
pub async fn start_zonos_server(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let data_dir = app
            .path()
            .app_local_data_dir()
            .map_err(|error| error.to_string())?;
        let laci_dir = app
            .path()
            .resolve(LACI_RESOURCE, tauri::path::BaseDirectory::Resource)
            .map_err(|error| error.to_string())?;
        app.state::<ZonosServer>().start(&data_dir, &laci_dir)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn stop_zonos_server(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || app.state::<ZonosServer>().stop())
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn get_zonos_server_status(app: AppHandle) -> Result<ZonosStatus, String> {
    app.state::<ZonosServer>().status().await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_laci_heads_cover_every_speech_language() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join(LACI_RESOURCE);
        let languages = include_str!("../../src/common/data/speechLanguages.ts");
        let codes: Vec<_> = languages
            .split("zonos: \"")
            .skip(1)
            .map(|part| part.split('"').next().unwrap())
            .collect();
        assert_eq!(codes.len(), LACI_LANGUAGES.len());
        for code in codes {
            assert!(LACI_LANGUAGES.contains(&code), "{code}");
            let data = std::fs::read(dir.join(format!("{code}.json"))).unwrap();
            let spec: serde_json::Value = serde_json::from_slice(&data).unwrap();
            assert_eq!(spec["model"], "zonos3_mini");
            assert!(!spec["heads"].as_array().unwrap().is_empty(), "{code}");
        }
    }
}
