#[tauri::command]
pub async fn install_zonos(app: tauri::AppHandle) -> Result<(), String> {
    #[cfg(windows)]
    return windows::install(app).await;

    #[cfg(not(windows))]
    {
        let _ = app;
        Err("ZONOS3-Miniのローカル版はWindows x64用です。".into())
    }
}

#[cfg(windows)]
pub(crate) const CUDA_RUNTIME_SUBDIR: &str = "runtimes/zonos3/windows-x64-cuda";

#[cfg(windows)]
pub(crate) const RUNTIME_FILES: [&str; 9] = [
    "ffmpeg.exe",
    "ggml.dll",
    "ggml-base.dll",
    "ggml-cpu.dll",
    "ggml-cuda.dll",
    "cudart64_13.dll",
    "cublas64_13.dll",
    "cublasLt64_13.dll",
    "zonos3-server.exe",
];

#[cfg(windows)]
mod windows {
    use super::{CUDA_RUNTIME_SUBDIR, RUNTIME_FILES};
    use crate::model_manager::{DownloadVerification, download_file, report_download_progress};
    use serde::Deserialize;
    use std::{fs, io, path::Path, time::Duration};
    use tauri::{AppHandle, Manager};

    const MODEL_REVISION: &str = "2921b8821772b0bd10a04456863d21abf9d2f283";
    const RUNTIME_RELEASE_API: &str =
        "https://api.github.com/repos/LimeIvy/peramo/releases/tags/zonos3-runtime-v1";
    const RUNTIME_ZIP: &str = "zonos3-windows-x64-cuda.zip";
    const RUNTIME_NOTICES: &str = "THIRD_PARTY_NOTICES.txt";
    const MODELS: [(&str, u64, &str); 3] = [
        (
            "backbone-ptq.gguf",
            663_150_624,
            "66fceb6d73a8c30bde80249e4112bb308380ab7f3384fa11c8e4048115e4ceec",
        ),
        (
            "zac-keep2.gguf",
            452_325_440,
            "834e5b70b88294afc3c702a478487e0664dcc6b574c16fc6167d72444aabeafd",
        ),
        (
            "spk-encoder.gguf",
            45_385_728,
            "9539f340b70be246005403b9c254732e180e85e0b3c57fb1973f0d6bc6c59bdc",
        ),
    ];
    static INSTALL: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

    #[derive(Deserialize)]
    struct Release {
        assets: Vec<ReleaseAsset>,
    }

    #[derive(Deserialize)]
    struct ReleaseAsset {
        name: String,
        state: String,
        size: u64,
        digest: Option<String>,
        browser_download_url: String,
    }

    async fn download_runtime(
        app: &AppHandle,
        client: &reqwest::Client,
        archive: &Path,
    ) -> Result<(), String> {
        let response = client
            .get(RUNTIME_RELEASE_API)
            .header("Accept", "application/vnd.github+json")
            .timeout(Duration::from_secs(20))
            .send()
            .await
            .map_err(|error| error.to_string())?;
        let unavailable = "ZONOS3-MiniのWindows用ランタイムがまだ公開されていません。";
        if response.status() == reqwest::StatusCode::NOT_FOUND {
            return Err(unavailable.into());
        }
        let release: Release = response
            .error_for_status()
            .map_err(|error| error.to_string())?
            .json()
            .await
            .map_err(|error| error.to_string())?;

        let asset = release
            .assets
            .into_iter()
            .find(|asset| asset.name == RUNTIME_ZIP && asset.state == "uploaded" && asset.size > 0)
            .ok_or(unavailable)?;
        let sha256 = asset
            .digest
            .as_deref()
            .and_then(|digest| digest.strip_prefix("sha256:"))
            .filter(|digest| {
                digest.len() == 64 && digest.bytes().all(|byte| byte.is_ascii_hexdigit())
            })
            .ok_or("ZONOS3ランタイムのSHA-256を取得できませんでした。")?;

        download_file(
            client,
            &asset.browser_download_url,
            archive,
            Some(DownloadVerification {
                size_bytes: asset.size,
                sha256,
            }),
            |downloaded, total| report_download_progress(app, "zonos3-runtime", downloaded, total),
        )
        .await
    }

    fn runtime_is_installed(runtime: &Path) -> bool {
        RUNTIME_FILES.iter().all(|name| {
            runtime
                .join(name)
                .metadata()
                .is_ok_and(|info| info.is_file() && info.len() > 0)
        })
    }

    fn unpack_runtime(archive: &Path, runtime: &Path) -> Result<(), String> {
        let file = fs::File::open(archive).map_err(|error| error.to_string())?;
        let mut zip = zip::ZipArchive::new(file).map_err(|error| error.to_string())?;
        fs::create_dir_all(runtime).map_err(|error| error.to_string())?;
        // Commit the notice before the binaries. A partial install must not look ready.
        let files = [RUNTIME_NOTICES].into_iter().chain(RUNTIME_FILES);

        let result = (|| {
            let prefix = if zip.index_for_name("zonos3-server.exe").is_some() {
                ""
            } else {
                "zonos3-windows-x64-cuda/"
            };
            for name in files.clone() {
                let mut entry = zip
                    .by_name(&format!("{prefix}{name}"))
                    .map_err(|error| format!("ZONOS3ランタイムに {name} がありません: {error}"))?;
                if !entry.is_file() || !(1..=1_073_741_824).contains(&entry.size()) {
                    return Err(format!("ZONOS3ランタイム内の {name} が無効です。"));
                }
                let staging = runtime.join(format!("{name}.installing"));
                let mut output = fs::File::create(&staging).map_err(|error| error.to_string())?;
                io::copy(&mut entry, &mut output).map_err(|error| error.to_string())?;
            }
            for name in files.clone() {
                fs::rename(
                    runtime.join(format!("{name}.installing")),
                    runtime.join(name),
                )
                .map_err(|error| format!("{name} をインストールできませんでした: {error}"))?;
            }
            Ok(())
        })();
        if result.is_err() {
            for name in files {
                let _ = fs::remove_file(runtime.join(format!("{name}.installing")));
            }
        }
        result
    }

    pub(super) async fn install(app: AppHandle) -> Result<(), String> {
        if !cfg!(target_arch = "x86_64") {
            return Err("ZONOS3-Miniのローカル版はWindows x64用です。".into());
        }
        let _install = INSTALL.lock().await;
        let data = app
            .path()
            .app_local_data_dir()
            .map_err(|error| error.to_string())?;
        let runtimes = data.join("runtimes/zonos3");
        let runtime = data.join(CUDA_RUNTIME_SUBDIR);
        let client = reqwest::Client::builder()
            .user_agent("Peramo/zonos-install")
            .https_only(true)
            .connect_timeout(Duration::from_secs(15))
            .read_timeout(Duration::from_secs(30))
            .build()
            .map_err(|error| error.to_string())?;

        if !runtime_is_installed(&runtime) {
            tokio::fs::create_dir_all(&runtimes)
                .await
                .map_err(|error| error.to_string())?;
            let archive = runtimes.join(RUNTIME_ZIP);
            download_runtime(&app, &client, &archive).await?;
            let unpacked = tauri::async_runtime::spawn_blocking(move || {
                let result = unpack_runtime(&archive, &runtime);
                let _ = fs::remove_file(archive);
                result
            })
            .await
            .map_err(|error| error.to_string())?;
            unpacked?;
        }

        let models = data.join("models/zonos3");
        tokio::fs::create_dir_all(&models)
            .await
            .map_err(|error| error.to_string())?;
        for (name, size, sha256) in MODELS {
            let path = models.join(name);
            if tokio::fs::metadata(&path)
                .await
                .is_ok_and(|file| file.is_file() && file.len() == size)
            {
                continue;
            }
            let url = format!(
                "https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/{MODEL_REVISION}/gguf/{name}"
            );
            let id = format!("zonos3-{name}");
            download_file(
                &client,
                &url,
                &path,
                Some(DownloadVerification {
                    size_bytes: size,
                    sha256,
                }),
                |downloaded, total| report_download_progress(&app, &id, downloaded, total),
            )
            .await?;
        }
        Ok(())
    }

    #[cfg(test)]
    mod tests {
        use super::{RUNTIME_FILES, RUNTIME_NOTICES, RUNTIME_ZIP, fs, unpack_runtime};
        use std::{
            io::Write,
            time::{SystemTime, UNIX_EPOCH},
        };
        use zip::{ZipWriter, write::SimpleFileOptions};

        #[test]
        fn unpacks_only_expected_files_and_can_retry_an_incomplete_archive() {
            let stamp = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let root = std::env::temp_dir().join(format!(
                "peramo-zonos-runtime-{}-{stamp}",
                std::process::id()
            ));
            fs::create_dir(&root).unwrap();
            let archive = root.join(RUNTIME_ZIP);
            let runtime = root.join("runtime");
            let write_archive = |files: &[&str], with_notices: bool| {
                let mut zip = ZipWriter::new(fs::File::create(&archive).unwrap());
                for name in files
                    .iter()
                    .copied()
                    .chain(with_notices.then_some(RUNTIME_NOTICES))
                {
                    zip.start_file(
                        format!("zonos3-windows-x64-cuda/{name}"),
                        SimpleFileOptions::default(),
                    )
                    .unwrap();
                    zip.write_all(name.as_bytes()).unwrap();
                }
                zip.start_file("../unrelated.txt", SimpleFileOptions::default())
                    .unwrap();
                zip.write_all(b"ignore this entry").unwrap();
                zip.finish().unwrap();
            };

            write_archive(&RUNTIME_FILES[..2], true);
            assert!(unpack_runtime(&archive, &runtime).is_err());
            assert_eq!(fs::read_dir(&runtime).unwrap().count(), 0);

            write_archive(&RUNTIME_FILES, false);
            assert!(unpack_runtime(&archive, &runtime).is_err());
            assert_eq!(fs::read_dir(&runtime).unwrap().count(), 0);

            write_archive(&RUNTIME_FILES, true);
            unpack_runtime(&archive, &runtime).unwrap();
            for name in RUNTIME_FILES.into_iter().chain([RUNTIME_NOTICES]) {
                assert_eq!(fs::read(runtime.join(name)).unwrap(), name.as_bytes());
            }
            assert!(!root.join("unrelated.txt").exists());
            fs::remove_dir_all(root).unwrap();
        }
    }
}
