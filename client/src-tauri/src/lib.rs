
mod model_manager;
mod recorder;
mod study;
mod system_voice;
#[cfg(all(windows, target_arch = "x86_64"))]
mod translation_gpu;
mod updater;
mod voice_profiles;
mod zonos_install;
mod zonos_server;
#[cfg(windows)]
mod windows_job;

use std::{net::TcpListener, sync::Mutex};

use tauri::{Manager, State};
use tauri_plugin_shell::ShellExt;

#[cfg(windows)]
use windows_job::JobChild as CommandChild;
#[cfg(not(windows))]
use tauri_plugin_shell::process::CommandChild;

struct ServerState {
    child: Mutex<Option<TranslationServer>>,
}

struct TranslationServer {
    child: CommandChild,
    port: u16,
}

fn reserve_loopback_port(preferred: u16) -> std::io::Result<TcpListener> {
    TcpListener::bind(("127.0.0.1", preferred))
        .or_else(|_| TcpListener::bind(("127.0.0.1", 0)))
}

#[cfg(test)]
#[test]
fn uses_another_loopback_port_when_the_preferred_port_is_busy() {
    let occupied = reserve_loopback_port(0).unwrap();
    let occupied_port = occupied.local_addr().unwrap().port();
    let available = reserve_loopback_port(occupied_port).unwrap();
    assert!(available.local_addr().unwrap().ip().is_loopback());
    assert_ne!(available.local_addr().unwrap().port(), occupied_port);
}

#[tauri::command]
async fn start_server(app: tauri::AppHandle, model_id: String) -> Result<(), String> {
    #[cfg(all(windows, target_arch = "x86_64"))]
    let gpu_backend = match translation_gpu::prepare(&app).await {
        Ok(backend) => backend,
        Err(error) => {
            log::warn!("PLaMo: Vulkanの準備に失敗したためCPUを使います。 {error}");
            None
        }
    };
    #[cfg(not(all(windows, target_arch = "x86_64")))]
    let gpu_backend = None;

    tauri::async_runtime::spawn_blocking(move || {
        start_translation_server(
            &app,
            &app.state::<ServerState>(),
            &model_id,
            gpu_backend.as_deref(),
        )
    })
    .await
    .map_err(|error| error.to_string())?
}

fn start_translation_server(
    app: &tauri::AppHandle,
    state: &ServerState,
    model_id: &str,
    #[cfg_attr(not(windows), allow(unused_variables))] gpu_backend: Option<&std::path::Path>,
) -> Result<(), String> {
    let mut server = state
        .child
        .lock()
        .map_err(|e| e.to_string())?;

    #[cfg(windows)]
    if let Some(running) = server.as_ref() {
        if running.child.try_wait().map_err(|error| error.to_string())?.is_some() {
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

    let make_command = |port: u16| -> Result<tauri_plugin_shell::process::Command, String> {
        Ok(app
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
                &port.to_string(),
                "--alias",
                "plamo-3-translate",
                "-c",
                "2048",
            ]))
    };

    #[cfg(windows)]
    {
        let log_dir = app.path().app_local_data_dir().map_err(|error| error.to_string())?.join("logs");
        std::fs::create_dir_all(&log_dir).map_err(|error| error.to_string())?;
        let log = std::fs::File::create(log_dir.join("llama-server.log")).map_err(|error| error.to_string())?;
        let spawn = |backend: Option<&std::path::Path>| -> Result<TranslationServer, String> {
            let listener = reserve_loopback_port(8080).map_err(|error| error.to_string())?;
            let port = listener.local_addr().map_err(|error| error.to_string())?.port();
            let mut command: std::process::Command = make_command(port)?.into();
            if let Some(dll) = backend {
                // Explicit device selection loads the backend before parsing --gpu-layers.
                command
                    .env("GGML_BACKEND_PATH", dll)
                    .args(["--device", "Vulkan0", "--gpu-layers", "all"]);
            } else {
                command
                    .env_remove("GGML_BACKEND_PATH")
                    .args(["--device", "none", "--gpu-layers", "0"]);
            }
            let log = log.try_clone().map_err(|error| error.to_string())?;
            drop(listener);
            let child = CommandChild::spawn(&command, log)
                .map_err(|error| format!("翻訳サーバーを起動できませんでした: {error}"))?;
            Ok(TranslationServer { child, port })
        };

        if let Some(dll) = gpu_backend {
            match spawn(Some(dll)).and_then(wait_for_translation_gpu) {
                Ok(ready) => {
                    *server = Some(ready);
                    log::info!("PLaMo: Vulkan GPU");
                }
                Err(error) => log::warn!("PLaMo: GPUで起動できないためCPUを使います。 {error}"),
            }
        }
        if server.is_none() {
            *server = Some(spawn(None)?);
            log::info!("PLaMo: CPU");
        }
    }

    #[cfg(not(windows))]
    {
        let listener = reserve_loopback_port(8080).map_err(|error| error.to_string())?;
        let port = listener.local_addr().map_err(|error| error.to_string())?.port();
        let command = make_command(port)?;
        drop(listener);
        let (mut rx, child) = command.spawn().map_err(|error| format!("起動失敗: {error}"))?;
        *server = Some(TranslationServer { child, port });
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
    start_server(app, model_id).await
}

#[tauri::command]
fn stop_server(state: State<'_, ServerState>) -> Result<(), String> {
    stop_translation_server(&state)
}

fn stop_translation_server(state: &ServerState) -> Result<(), String> {
    let mut server = state.child.lock().map_err(|error| error.to_string())?;

    #[cfg(windows)]
    if let Some(running) = server.as_ref() {
        if running.child.try_wait().map_err(|error| error.to_string())?.is_none() {
            running.child.kill().map_err(|error| error.to_string())?;
        }
        running.child.wait().map_err(|error| error.to_string())?;
        *server = None;
    }

    #[cfg(not(windows))]
    if let Some(running) = server.take() {
        running.child.kill().map_err(|error| error.to_string())?;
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
fn get_translation_server_url(state: State<'_, ServerState>) -> Result<String, String> {
    let server = state.child.lock().map_err(|error| error.to_string())?;
    let running = server.as_ref().ok_or("翻訳サーバーが起動していません。")?;
    #[cfg(windows)]
    if let Some(exit) = running.child.try_wait().map_err(|error| error.to_string())? {
        return Err(format!("翻訳サーバーが終了しました（{exit}）。AppLocalData/logs/llama-server.log を確認してください。"));
    }
    Ok(format!("http://127.0.0.1:{}", running.port))
}

#[tauri::command]
async fn check_server_health(state: State<'_, ServerState>) -> Result<bool, String> {
    let base_url = get_translation_server_url(state)?;
    let client = translation_health_client()?;
    Ok(translation_ready(&client, &base_url).await)
}

fn translation_health_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(2))
        .build()
        .map_err(|error| error.to_string())
}

async fn translation_ready(client: &reqwest::Client, base_url: &str) -> bool {
    let response = client
        .get(format!("{base_url}/health"))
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

#[cfg(windows)]
fn wait_for_translation_gpu(server: TranslationServer) -> Result<TranslationServer, String> {
    use std::time::Duration;
    use tokio::time::{sleep, timeout};

    let client = translation_health_client()?;
    let base_url = format!("http://127.0.0.1:{}", server.port);
    // This runs on the blocking worker so the server lock stays held until startup is decided.
    let startup = tauri::async_runtime::block_on(async {
        timeout(Duration::from_secs(20), async {
            loop {
                if let Some(status) = server.child.try_wait().map_err(|error| error.to_string())? {
                    return Err(format!("llama-server: {status}"));
                }
                if translation_ready(&client, &base_url).await {
                    return Ok(());
                }
                sleep(Duration::from_millis(250)).await;
            }
        })
        .await
    });

    match startup {
        Ok(result) => result?,
        Err(_) => {
            // Release the GPU and loopback port before starting the CPU process.
            if server.child.try_wait().map_err(|error| error.to_string())?.is_none() {
                server.child.kill().map_err(|error| error.to_string())?;
            }
            server.child.wait().map_err(|error| error.to_string())?;
            return Err("GPUでの起動がタイムアウトしました。".into());
        }
    }
    Ok(server)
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
        .manage(recorder::output_capture::OutputCaptureState::default())
        .manage(study::StudyState::default())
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
            get_translation_server_url,
            recorder::list_input_devices,
            recorder::warm_up_whisper,
            recorder::conversation::start_recording,
            recorder::conversation::stop_recording,
            recorder::output_capture::start_output_capture,
            recorder::output_capture::start_output_meter,
            recorder::output_capture::get_output_meter,
            recorder::output_capture::stop_output_meter,
            recorder::voice_capture::start_mic_meter,
            recorder::voice_capture::get_mic_meter,
            recorder::voice_capture::stop_mic_meter,
            recorder::output_capture::stop_output_capture,
            recorder::output_capture::transcribe_output_capture,
            recorder::output_capture::set_output_capture_playback,
            study::save_message,
            study::load_study_phrases,
            study::set_study_phrase,
            study::save_message_translation,
            study::mark_message_translation_failed,
            study::list_study_messages,
            study::get_study_message,
            study::list_unindexed_study_messages,
            study::save_message_words,
            study::list_frequent_words,
            study::delete_message,
            system_voice::synthesize_system_voice,
            recorder::voice_capture::start_voice_capture,
            recorder::voice_capture::start_practice_capture,
            recorder::voice_capture::get_voice_capture_status,
            recorder::voice_capture::preview_voice_capture,
            recorder::voice_capture::finish_voice_capture,
            recorder::voice_capture::finish_practice_capture,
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
            #[cfg(all(windows, feature = "whisper-cuda"))]
            if let Ok(data_dir) = app.path().app_local_data_dir() {
                recorder::whisper_cuda::set_runtime_directory(
                    data_dir.join(zonos_install::CUDA_RUNTIME_SUBDIR),
                );
            }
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
