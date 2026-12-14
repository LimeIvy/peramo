
use futures_util::StreamExt;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager};

const REPO: &str = "pfnet/plamo-3-translate-0.8b-GGUF";
const GGUF: &str = "plamo-3-translate-0.8b-Q4_K_M.gguf";
const TEMPLATE: &str = "chat_template.jinja";
pub(crate) const DEFAULT_TRANSLATION_MODEL: &str = "plamo-0.8b";
const WHISPER_REPO: &str = "ggerganov/whisper.cpp";
const WHISPER_REVISION: &str = "5359861c739e955e79d9a303bcbc70fb988958b1";
static PLAMO_DOWNLOAD: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
static WHISPER_DOWNLOAD: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[derive(Clone, Copy)]
pub(crate) struct DownloadVerification<'a> {
    pub size_bytes: u64,
    pub sha256: &'a str,
}

struct WhisperModel {
    id: &'static str,
    name: &'static str,
    file_name: &'static str,
    verification: DownloadVerification<'static>,
}

const WHISPER_MODELS: [WhisperModel; 3] = [
    WhisperModel {
        id: "whisper-small",
        name: "Whisper Small",
        file_name: "ggml-small.bin",
        verification: DownloadVerification {
            size_bytes: 487_601_967,
            sha256: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
        },
    },
    WhisperModel {
        id: "whisper-medium",
        name: "Whisper Medium",
        file_name: "ggml-medium.bin",
        verification: DownloadVerification {
            size_bytes: 1_533_763_059,
            sha256: "6c14d5adee5f86394037b4e4e8b59f1673b6cee10e3cf0b11bbdbee79c156208",
        },
    },
    WhisperModel {
        id: "whisper-large-v3-turbo",
        name: "Whisper Large v3 Turbo",
        file_name: "ggml-large-v3-turbo.bin",
        verification: DownloadVerification {
            size_bytes: 1_624_555_275,
            sha256: "1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69",
        },
    },
];

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelInfo {
    pub id: String,
    pub name: String,
    pub downloaded: bool,
    pub size_bytes: Option<u64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadProgress {
    model_id: String,
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
}

pub fn model_dir(
    app: &AppHandle,
    model_id: &str,
) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?;

    Ok(base.join("models").join(model_id))
}

pub fn model_files(
    app: &AppHandle,
    model_id: &str,
) -> Result<(PathBuf, PathBuf), String> {
    if model_id != DEFAULT_TRANSLATION_MODEL {
        return Err("未対応のモデルです".into());
    }

    let dir = model_dir(app, model_id)?;
    Ok((dir.join(GGUF), dir.join(TEMPLATE)))
}

#[tauri::command]
pub fn list_models(
    app: AppHandle,
) -> Result<Vec<ModelInfo>, String> {
    let (gguf, template) = model_files(&app, "plamo-0.8b")?;

    let downloaded = gguf.is_file() && template.is_file();

    let size_bytes = if gguf.is_file() {
        Some(
            std::fs::metadata(&gguf)
                .map_err(|e| e.to_string())?
                .len(),
        )
    } else {
        None
    };

    Ok(vec![ModelInfo {
        id: "plamo-0.8b".into(),
        name: "PLaMo 3 Translate 0.8B (Q4_K_M)".into(),
        downloaded,
        size_bytes,
    }])
}

#[tauri::command]
pub fn list_whisper_models(app: AppHandle) -> Result<Vec<ModelInfo>, String> {
    let dir = model_dir(&app, "whisper")?;

    Ok(WHISPER_MODELS
        .iter()
        .map(|model| whisper_model_info(&dir, model))
        .collect())
}

pub(crate) fn installed_whisper_model_path(dir: &Path, model_id: &str) -> Result<PathBuf, String> {
    let model = WHISPER_MODELS
        .iter()
        .find(|model| model.id == model_id)
        .ok_or("選択されたWhisperモデルに対応していません。設定でモデルを選び直してください。")?;

    let path = dir.join(model.file_name);
    if !is_whisper_model_installed(&path, model) {
        return Err(format!(
            "{}のファイルを利用できません。設定でモデルをダウンロードしてください。",
            model.name
        ));
    }

    Ok(path)
}

fn is_whisper_model_installed(path: &Path, model: &WhisperModel) -> bool {
    std::fs::metadata(path)
        .is_ok_and(|file| file.is_file() && file.len() == model.verification.size_bytes)
}

fn whisper_model_info(dir: &Path, model: &WhisperModel) -> ModelInfo {
    ModelInfo {
        id: model.id.into(),
        name: model.name.into(),
        downloaded: is_whisper_model_installed(&dir.join(model.file_name), model),
        size_bytes: Some(model.verification.size_bytes),
    }
}

pub(crate) async fn download_file(
    client: &reqwest::Client,
    url: &str,
    destination: &Path,
    verification: Option<DownloadVerification<'_>>,
    mut report_progress: impl FnMut(u64, Option<u64>),
) -> Result<(), String> {
    use tokio::io::AsyncWriteExt;

    let response = client
        .get(url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?;

    let expected_size = verification.map(|expected| expected.size_bytes);
    let total = response.content_length();
    if let (Some(expected), Some(actual)) = (expected_size, total) {
        if expected != actual {
            return Err("ダウンロードサイズが配布元の情報と一致しません。".into());
        }
    }
    let total = expected_size.or(total);
    let temp = destination.with_extension("part");

    let mut file = tokio::fs::File::create(&temp)
        .await
        .map_err(|e| e.to_string())?;

    let result = async {
        let mut stream = response.bytes_stream();
        let mut downloaded = 0u64;
        let mut checksum = verification.map(|expected| (expected.sha256, Sha256::new()));

        while let Some(chunk) = stream.next().await {
            let chunk = chunk.map_err(|e| e.to_string())?;
            downloaded += chunk.len() as u64;
            if total.is_some_and(|size| downloaded > size) {
                return Err("ダウンロードサイズが予定サイズを超えています。".into());
            }
            file.write_all(&chunk).await.map_err(|e| e.to_string())?;
            if let Some((_, hasher)) = checksum.as_mut() {
                hasher.update(&chunk);
            }
            report_progress(downloaded, total);
        }

        if downloaded == 0 || total.is_some_and(|size| downloaded != size) {
            return Err("ダウンロードが不完全です。".into());
        }

        if let Some((expected, hasher)) = checksum {
            if format!("{:x}", hasher.finalize()) != expected {
                return Err("ダウンロードしたファイルのSHA-256が一致しません。".into());
            }
        }

        file.flush().await.map_err(|e| e.to_string())?;
        drop(file);
        tokio::fs::rename(&temp, destination)
            .await
            .map_err(|e| e.to_string())
    }
    .await;

    if result.is_err() {
        let _ = tokio::fs::remove_file(&temp).await;
    }
    result
}

pub(crate) fn report_download_progress(
    app: &AppHandle,
    model_id: &str,
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
) {
    let _ = app.emit(
        "model-download-progress",
        DownloadProgress {
            model_id: model_id.into(),
            downloaded_bytes,
            total_bytes,
        },
    );
}

async fn download_whisper_model(app: &AppHandle, model: &WhisperModel) -> Result<(), String> {
    let _download = WHISPER_DOWNLOAD.lock().await;
    let dir = model_dir(app, "whisper")?;
    if whisper_model_info(&dir, model).downloaded {
        return Ok(());
    }

    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| e.to_string())?;
    let client = reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(20))
        .read_timeout(std::time::Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let url = format!(
        "https://huggingface.co/{WHISPER_REPO}/resolve/{WHISPER_REVISION}/{}",
        model.file_name
    );
    download_file(
        &client,
        &url,
        &dir.join(model.file_name),
        Some(model.verification),
        |downloaded, total| report_download_progress(app, model.id, downloaded, total),
    )
    .await
    .map_err(|error| format!("{}のダウンロードに失敗しました。通信環境と空き容量を確認してください。{error}", model.name))
}

fn resolve_whisper_model(dir: &Path, model_id: Option<&str>) -> Result<&'static WhisperModel, String> {
    Ok(match model_id {
        Some(id) => WHISPER_MODELS.iter().find(|model| model.id == id)
            .ok_or("選択されたWhisperモデルに対応していません。")?,
        None => WHISPER_MODELS.iter()
            .find(|model| is_whisper_model_installed(&dir.join(model.file_name), model))
            .unwrap_or(&WHISPER_MODELS[0]),
    })
}

pub(crate) fn recording_model_path(app: &AppHandle, model_id: Option<String>) -> Result<PathBuf, String> {
    let dir = model_dir(app, "whisper")?;
    let model = resolve_whisper_model(&dir, model_id.as_deref())?;
    installed_whisper_model_path(&dir, model.id)
}

pub(crate) async fn prepare_whisper_model(app: &AppHandle, model_id: Option<&str>) -> Result<(String, PathBuf), String> {
    let dir = model_dir(app, "whisper")?;
    let model = resolve_whisper_model(&dir, model_id)?;
    download_whisper_model(app, model).await?;
    Ok((model.id.to_owned(), installed_whisper_model_path(&dir, model.id)?))
}

#[tauri::command]
pub async fn download_model(
    app: AppHandle,
    model_id: String,
) -> Result<(), String> {
    if let Some(model) = WHISPER_MODELS.iter().find(|model| model.id == model_id) {
        return download_whisper_model(&app, model).await;
    }

    let (gguf, template) = model_files(&app, &model_id)?;
    let _download = PLAMO_DOWNLOAD.lock().await;

    let dir = model_dir(&app, &model_id)?;

    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| e.to_string())?;

    let client = reqwest::Client::builder()
        .build()
        .map_err(|e| e.to_string())?;

    if !gguf.is_file() {
        let url = format!(
            "https://huggingface.co/{REPO}/resolve/main/{GGUF}"
        );

        download_file(&client, &url, &gguf, None, |downloaded, total| {
            report_download_progress(&app, &model_id, downloaded, total);
        })
        .await?;
    }

    if !template.is_file() {
        let url = format!(
            "https://huggingface.co/{REPO}/resolve/main/{TEMPLATE}"
        );

        download_file(&client, &url, &template, None, |_, _| {}).await?;
    }

    Ok(())
}

#[tauri::command]
pub async fn delete_model(
    app: AppHandle,
    model_id: String,
) -> Result<(), String> {
    let dir = model_dir(&app, &model_id)?;

    // 未対応IDの削除を防止
    model_files(&app, &model_id)?;
    let _download = PLAMO_DOWNLOAD.lock().await;

    if dir.exists() {
        tokio::fs::remove_dir_all(dir)
            .await
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

const LAST_MODEL_FILE: &str = "last_model.txt";

fn last_model_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?;

    Ok(dir.join(LAST_MODEL_FILE))
}

pub fn save_last_model(
    app: &AppHandle,
    model_id: &str,
) -> Result<(), String> {
    // 対応しているモデルIDか確認
    model_files(app, model_id)?;

    let path = last_model_path(app)?;

    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| e.to_string())?;
    }

    std::fs::write(path, model_id)
        .map_err(|e| e.to_string())
}

pub fn load_last_model(
    app: &AppHandle,
) -> Result<Option<String>, String> {
    let path = last_model_path(app)?;

    if !path.exists() {
        return Ok(None);
    }

    let model_id = std::fs::read_to_string(path)
        .map_err(|e| e.to_string())?;

    let model_id = model_id.trim().to_string();

    if model_files(app, &model_id).is_err() {
        return Ok(None);
    }

    Ok(Some(model_id))
}

#[cfg(test)]
mod tests {
    use super::{
        DownloadVerification, WHISPER_MODELS, download_file, installed_whisper_model_path,
        whisper_model_info,
    };
    use std::{
        io::{BufRead, BufReader, Write},
        net::TcpListener,
        path::Path,
        time::{SystemTime, UNIX_EPOCH},
    };

    #[test]
    fn fresh_install_and_recording_share_the_same_model_selection() {
        let dir = std::env::temp_dir().join(format!("peramo-selection-{}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        assert_eq!(super::resolve_whisper_model(&dir, None).unwrap().id, "whisper-small");
        let medium = &WHISPER_MODELS[1];
        let path = dir.join(medium.file_name);
        std::fs::File::create(&path).unwrap().set_len(medium.verification.size_bytes).unwrap();
        assert_eq!(super::resolve_whisper_model(&dir, None).unwrap().id, medium.id);
        assert_eq!(super::resolve_whisper_model(&dir, Some("whisper-small")).unwrap().id, "whisper-small");
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn whisper_model_info_includes_size_before_download() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR"));
        let info: Vec<_> = WHISPER_MODELS
            .iter()
            .map(|model| whisper_model_info(dir, model))
            .collect();

        assert_eq!(
            info.iter()
                .map(|model| (model.id.as_str(), model.size_bytes, model.downloaded))
                .collect::<Vec<_>>(),
            [
                ("whisper-small", Some(487_601_967), false),
                ("whisper-medium", Some(1_533_763_059), false),
                ("whisper-large-v3-turbo", Some(1_624_555_275), false),
            ],
        );
    }

    #[test]
    fn rejects_unavailable_and_unknown_whisper_models() {
        let dir = std::env::temp_dir().join(format!(
            "peramo-whisper-selection-{}-{}",
            std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        std::fs::create_dir(&dir).unwrap();
        let missing = installed_whisper_model_path(&dir, "whisper-medium");
        let path = dir.join("ggml-medium.bin");
        std::fs::write(&path, b"incomplete").unwrap();
        let incomplete = installed_whisper_model_path(&dir, "whisper-medium");
        let unknown = installed_whisper_model_path(&dir, "ggml-medium.bin");
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(dir).unwrap();

        assert!(missing.unwrap_err().contains("Whisper Medium"));
        assert!(incomplete.unwrap_err().contains("Whisper Medium"));
        assert!(unknown.unwrap_err().contains("モデルを選び直してください"));
    }

    #[test]
    fn verified_downloads_only_publish_the_expected_contents() {
        let dir = std::env::temp_dir().join(format!(
            "peramo-model-download-{}-{}",
            std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        std::fs::create_dir(&dir).unwrap();

        let destination = dir.join("model.bin");
        let verification = DownloadVerification {
            size_bytes: 3,
            sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        };

        for (body, expected) in [
            (&b"xyz"[..], Err("SHA-256")),
            (&b"ab"[..], Err("サイズ")),
            (&b"abc"[..], Ok(())),
        ] {
            let server = TcpListener::bind("127.0.0.1:0").unwrap();
            let url = format!("http://{}", server.local_addr().unwrap());
            let handle = std::thread::spawn(move || {
                let (mut stream, _) = server.accept().unwrap();
                let mut request = BufReader::new(&mut stream);
                let mut line = String::new();
                while request.read_line(&mut line).unwrap() > 0 && line != "\r\n" {
                    line.clear();
                }
                write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    body.len()
                )
                .unwrap();
                stream.write_all(body).unwrap();
            });

            let result = tauri::async_runtime::block_on(download_file(
                &reqwest::Client::new(),
                &url,
                &destination,
                Some(verification),
                |_, _| {},
            ));
            handle.join().unwrap();

            assert!(!destination.with_extension("part").exists());
            match expected {
                Ok(()) => {
                    result.unwrap();
                    assert_eq!(std::fs::read(&destination).unwrap(), b"abc");
                }
                Err(message) => {
                    assert!(result.unwrap_err().contains(message));
                    assert!(!destination.exists());
                }
            }
        }

        std::fs::remove_file(destination).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}
