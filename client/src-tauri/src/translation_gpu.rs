use std::{
    fs,
    path::{Path, PathBuf},
    time::Duration,
};

use tauri::{AppHandle, Manager};

use crate::model_manager::{DownloadVerification, download_file};

const BACKEND_NAME: &str = "ggml-vulkan.dll";
const BACKEND_SIZE: u64 = 42_002_432;
// b12181 only changed the Hexagon backend after b12180. Keep this in sync with binaries/llama-server.
const RELEASE_URL: &str = "https://github.com/ggml-org/llama.cpp/releases/download/b12180/llama-b12180-bin-win-vulkan-x64.zip";
const RELEASE_VERIFICATION: DownloadVerification<'static> = DownloadVerification {
    size_bytes: 37_709_774,
    sha256: "7f22ed7e2dcd241c200844270d0c05d312fcd13971057e50fd7b0d3f279dcfd6",
};

static INSTALL_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub(crate) async fn prepare(app: &AppHandle) -> Result<Option<PathBuf>, String> {
    if std::env::var_os("PERAMO_PLAMO_DEVICE").is_some_and(|device| device == "cpu")
        || !std::env::var_os("SystemRoot")
            .is_some_and(|root| Path::new(&root).join("System32/vulkan-1.dll").is_file())
    {
        return Ok(None);
    }

    let directory = app
        .path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())?
        .join("runtimes/plamo-vulkan-b12180");
    let backend = directory.join(BACKEND_NAME);
    let _install = INSTALL_LOCK.lock().await;
    if backend_installed(&backend) {
        return Ok(Some(backend));
    }

    tokio::fs::create_dir_all(&directory)
        .await
        .map_err(|error| error.to_string())?;
    // Separate staging files for each app process, even when both launch at once.
    let archive = directory.join(format!("download-{}.zip", std::process::id()));
    let client = reqwest::Client::builder()
        .https_only(true)
        .connect_timeout(Duration::from_secs(4))
        .timeout(Duration::from_secs(45))
        .build()
        .map_err(|error| error.to_string())?;
    download_file(
        &client,
        RELEASE_URL,
        &archive,
        Some(RELEASE_VERIFICATION),
        |_, _| {},
    )
    .await?;

    tauri::async_runtime::spawn_blocking(move || {
        let staging = archive.with_extension("dll.part");
        let result = extract_backend(&archive, &staging).and_then(|()| {
            match fs::rename(&staging, &backend) {
                Ok(()) => Ok(()),
                Err(_) if backend_installed(&backend) => Ok(()),
                Err(error) => Err(error.to_string()),
            }
        });
        let _ = fs::remove_file(&staging);
        let _ = fs::remove_file(&archive);
        result.map(|()| Some(backend))
    })
    .await
    .map_err(|error| error.to_string())?
}

fn backend_installed(path: &Path) -> bool {
    fs::metadata(path).is_ok_and(|metadata| metadata.is_file() && metadata.len() == BACKEND_SIZE)
}

fn extract_backend(archive_path: &Path, destination: &Path) -> Result<(), String> {
    let archive = fs::File::open(archive_path).map_err(|error| error.to_string())?;
    let mut archive = zip::ZipArchive::new(archive).map_err(|error| error.to_string())?;
    let mut entry = archive
        .by_name(BACKEND_NAME)
        .map_err(|error| error.to_string())?;
    if !entry.is_file() || entry.size() != BACKEND_SIZE {
        return Err("PLaMoのVulkan DLLのサイズが配布元の情報と一致しません。".into());
    }

    let mut output = fs::File::create(destination).map_err(|error| error.to_string())?;
    let copied = std::io::copy(&mut entry, &mut output).map_err(|error| error.to_string())?;
    if copied != BACKEND_SIZE {
        return Err("PLaMoのVulkan DLLの展開が不完全です。".into());
    }
    output.sync_all().map_err(|error| error.to_string())
}
