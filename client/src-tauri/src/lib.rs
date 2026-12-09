
mod model_manager;
mod recorder;
mod updater;
mod voice_profiles;
mod zonos_install;
mod zonos_server;
#[cfg(windows)]
mod windows_job;

use std::sync::Mutex;

use tauri::{Manager, State};
use tauri_plugin_shell::ShellExt;

#[cfg(windows)]
use windows_job::JobChild as CommandChild;
#[cfg(not(windows))]
use tauri_plugin_shell::process::CommandChild;

struct ServerState {
    child: Mutex<Option<CommandChild>>,
}

#[tauri::command]
fn start_server(
    app: tauri::AppHandle,
    state: State<'_, ServerState>,
    model_id: String,
) -> Result<(), String> {
    start_translation_server(&app, &state, &model_id)
}

fn start_translation_server(app: &tauri::AppHandle, state: &ServerState, model_id: &str) -> Result<(), String> {
    let mut server = state
        .child
        .lock()
        .map_err(|e| e.to_string())?;

    #[cfg(windows)]
    if let Some(child) = server.as_ref() {
        if child.try_wait().map_err(|error| error.to_string())?.is_some() {
            *server = None;
        }
    }

    if server.is_some() {
        return Ok(());
    }

    let (gguf, template) =
        model_manager::model_files(app, model_id)?;

    if !gguf.is_file() || !template.is_file() {
        return Err(
            "モデルが未ダウンロードです".into()
        );
    }

    let gguf_path = gguf.to_string_lossy().into_owned();
    let template_path = template.to_string_lossy().into_owned();

    let dll_dir = app
    .path()
    .resolve(
        "binaries",
        tauri::path::BaseDirectory::Resource,
    )
    .map_err(|e| e.to_string())?;

    let current_path = std::env::var_os("PATH").unwrap_or_default();

    let mut paths = vec![dll_dir];

    paths.extend(std::env::split_paths(&current_path));

    let new_path = std::env::join_paths(paths)
        .map_err(|e| e.to_string())?;

    let command = app
        .shell()
        .sidecar("llama-server")
        .map_err(|e| e.to_string())?
        .env("PATH", new_path.to_string_lossy().as_ref())
        .args([
            "serve",
            "-m",
            &gguf_path,
            "--chat-template-file",
            &template_path,
            "--no-prefill-assistant",
            "--host",
            "127.0.0.1",
            "--port",
            "8080",
            "--alias",
            "plamo-3-translate",
            "-c",
            "2048",
        ]);

    #[cfg(windows)]
    {
        let command: std::process::Command = command.into();
        let log_dir = app.path().app_local_data_dir().map_err(|error| error.to_string())?.join("logs");
        std::fs::create_dir_all(&log_dir).map_err(|error| error.to_string())?;
        let log = std::fs::File::create(log_dir.join("llama-server.log")).map_err(|error| error.to_string())?;
        let child = CommandChild::spawn(&command, log)
            .map_err(|error| format!("翻訳サーバーを起動できませんでした: {error}"))?;
        *server = Some(child);
    }

    #[cfg(not(windows))]
    {
        let (mut rx, child) = command.spawn().map_err(|error| format!("起動失敗: {error}"))?;
        *server = Some(child);
        tauri::async_runtime::spawn(async move {
            while let Some(event) = rx.recv().await {
                log::info!("llama-server: {:?}", event);
            }
        });
    }

    model_manager::save_last_model(app, model_id)?;

    log::info!("翻訳モデル {} の起動を開始", model_id);

    Ok(())
}

#[tauri::command]
async fn prepare_translation_server(app: tauri::AppHandle) -> Result<(), String> {
    let model_id = model_manager::load_last_model(&app)?
        .unwrap_or_else(|| model_manager::DEFAULT_TRANSLATION_MODEL.to_owned());
    model_manager::download_model(app.clone(), model_id.clone()).await?;
    tauri::async_runtime::spawn_blocking(move || {
        start_translation_server(&app, &app.state::<ServerState>(), &model_id)
    })
    .await.map_err(|error| error.to_string())?
}

#[tauri::command]
fn stop_server(state: State<'_, ServerState>) -> Result<(), String> {
    stop_translation_server(&state)
}

fn stop_translation_server(state: &ServerState) -> Result<(), String> {
    let mut server = state.child.lock().map_err(|error| error.to_string())?;

    #[cfg(windows)]
    if let Some(child) = server.as_ref() {
        if child.try_wait().map_err(|error| error.to_string())?.is_none() {
            child.kill().map_err(|error| error.to_string())?;
        }
        child.wait().map_err(|error| error.to_string())?;
        *server = None;
    }

    #[cfg(not(windows))]
    if let Some(child) = server.take() {
        child.kill().map_err(|error| error.to_string())?;
    }

    Ok(())
}

#[tauri::command]
fn get_last_model(
    app: tauri::AppHandle,
) -> Result<Option<String>, String> {
    model_manager::load_last_model(&app)
}

#[tauri::command]
async fn check_server_health() -> bool {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(2))
        .build();

    let Ok(client) = client else {
        return false;
    };

    let response = client
        .get("http://127.0.0.1:8080/health")
        .send()
        .await;

    match response {
        Ok(response) if response.status().is_success() => {
            let body = response.json::<serde_json::Value>().await;

            matches!(
                body,
                Ok(ref value)
                    if value["status"] == "ok"
            )
        }
        _ => false,
    }
}

fn stop_local_servers(app: &tauri::AppHandle) {
    if let Err(error) = stop_translation_server(&app.state::<ServerState>()) {
        log::error!("llama-server: {error}");
    }
    if let Err(error) = app.state::<zonos_server::ZonosServer>().stop() {
        log::error!("ZONOS3: {error}");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = if updater::configured(context.config()) {
        builder.plugin(tauri_plugin_updater::Builder::new().build())
    } else {
        builder
    };

    builder
        .plugin(tauri_plugin_shell::init())
        .manage(ServerState {
            child: Mutex::new(None),
        })
        .manage(recorder::RecorderState::default())
        .manage(zonos_server::ZonosServer::default())
        .invoke_handler(tauri::generate_handler![
            model_manager::list_models,
            model_manager::list_whisper_models,
            model_manager::download_model,
            model_manager::delete_model,
            get_last_model,
            start_server,
            prepare_translation_server,
            stop_server,
            check_server_health,
            recorder::list_input_devices,
            recorder::warm_up_whisper,
            recorder::start_recording,
            recorder::stop_recording,
            recorder::voice_capture::start_voice_capture,
            recorder::voice_capture::mark_voice_prompt,
            recorder::voice_capture::get_voice_capture_status,
            recorder::voice_capture::finish_voice_capture,
            recorder::voice_capture::cancel_voice_capture,
            voice_profiles::save_voice_profile,
            voice_profiles::load_selected_voice_profile,
            voice_profiles::load_voice_profile,
            voice_profiles::list_voice_profiles,
            voice_profiles::select_voice_profile,
            voice_profiles::delete_voice_profile,
            zonos_install::install_zonos,
            zonos_server::start_zonos_server,
            zonos_server::stop_zonos_server,
            zonos_server::get_zonos_server_status,
            updater::check_app_update,
            #[cfg(desktop)]
            updater::install_app_update,
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .build(context)
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                stop_local_servers(app);
            }
        });
}
