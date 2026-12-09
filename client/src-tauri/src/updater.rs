#[cfg(desktop)]
use std::time::Duration;

use serde::Serialize;
use tauri::AppHandle;
#[cfg(desktop)]
use tauri::ipc::Channel;
#[cfg(desktop)]
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub(crate) enum AppUpdate {
    Disabled,
    #[cfg(desktop)]
    Current,
    #[cfg(desktop)]
    Available {
        version: String,
        notes: Option<String>,
    },
}

#[cfg(desktop)]
#[derive(Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub(crate) enum InstallProgress {
    Downloading { percent: Option<u64> },
    Installing,
}

#[cfg(desktop)]
pub(crate) fn configured(config: &tauri::Config) -> bool {
    config.plugins.0.contains_key("updater")
}

#[cfg(desktop)]
async fn fetch_update(app: &AppHandle) -> Result<Option<Update>, String> {
    let handle = app.clone();
    app.updater_builder()
        .timeout(Duration::from_secs(15))
        .on_before_exit(move || {
            super::stop_local_servers(&handle);
            handle.cleanup_before_exit();
        })
        .build()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub(crate) async fn check_app_update(app: AppHandle) -> Result<AppUpdate, String> {
    #[cfg(desktop)]
    if configured(app.config()) {
        return Ok(match fetch_update(&app).await? {
            Some(update) => AppUpdate::Available {
                version: update.version,
                notes: update.body,
            },
            None => AppUpdate::Current,
        });
    }
    #[cfg(mobile)]
    let _ = app;
    Ok(AppUpdate::Disabled)
}

#[cfg(desktop)]
#[tauri::command]
pub(crate) async fn install_app_update(
    app: AppHandle,
    version: String,
    on_progress: Channel<InstallProgress>,
) -> Result<(), String> {
    if !configured(app.config()) {
        return Err("Updater is not configured".into());
    }
    let mut update = fetch_update(&app)
        .await?
        .filter(|update| update.version == version)
        .ok_or_else(|| "The available update changed. Check for updates again.".to_owned())?;

    update.timeout = Some(Duration::from_secs(3600));
    let mut received = 0;
    let mut previous = None;
    let bytes = update
        .download(
            |chunk, total| {
                received += chunk as u64;
                let percent = total
                    .filter(|length| *length > 0)
                    .map(|length| (received.saturating_mul(100) / length).min(100));
                if percent != previous {
                    previous = percent;
                    let _ = on_progress.send(InstallProgress::Downloading { percent });
                }
            },
            || {},
        )
        .await
        .map_err(|error| error.to_string())?;

    let _ = on_progress.send(InstallProgress::Installing);
    update.install(bytes).map_err(|error| error.to_string())?;
    #[cfg(not(windows))]
    app.restart();
    #[cfg(windows)]
    Ok(())
}
