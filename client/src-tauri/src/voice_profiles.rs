use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

const EMBEDDING_DIM: usize = 192;
const METADATA_FILE: &str = "profile.json";
const EMBEDDING_FILE: &str = "embedding.npy";
const SELECTION_FILE: &str = "selected-profile.txt";
static PROFILE_FILES: Mutex<()> = Mutex::new(());

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceProfile {
    id: String,
    name: String,
    created_at: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SavedVoiceProfile {
    profile: VoiceProfile,
    embedding_npy: Vec<u8>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceProfileLibrary {
    profiles: Vec<VoiceProfile>,
    selected_id: Option<String>,
}

fn profiles_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())?;
    Ok(data_dir.join("speakers").join("zonos3"))
}

fn valid_id(id: &str) -> bool {
    id.len() == 36
        && id.bytes().enumerate().all(|(index, byte)| {
            if matches!(index, 8 | 13 | 18 | 23) {
                byte == b'-'
            } else {
                byte.is_ascii_hexdigit()
            }
        })
}

fn npy_header() -> Vec<u8> {
    // NumPy v1.0, C-order little-endian float32, one 192-element vector.
    let dictionary =
        format!("{{'descr': '<f4', 'fortran_order': False, 'shape': ({EMBEDDING_DIM},), }}");
    let header_len = (10 + dictionary.len() + 1).next_multiple_of(64) - 10;
    let mut bytes = b"\x93NUMPY\x01\x00".to_vec();
    bytes.extend_from_slice(&(header_len as u16).to_le_bytes());
    bytes.extend_from_slice(dictionary.as_bytes());
    bytes.resize(10 + header_len - 1, b' ');
    bytes.push(b'\n');
    bytes
}

fn save_profile(dir: &Path, profile: &VoiceProfile, embedding: &[f32]) -> Result<(), String> {
    if !valid_id(&profile.id) {
        return Err("音声プロファイルのIDが無効です。".into());
    }
    if profile.name.is_empty()
        || profile.name.chars().count() > 40
        || profile.name.chars().any(char::is_control)
    {
        return Err("プロファイル名を1〜40文字で入力してください。".into());
    }
    if embedding.len() != EMBEDDING_DIM || embedding.iter().any(|value| !value.is_finite()) {
        return Err("ZONOS3の話者データが無効です。".into());
    }

    let metadata = serde_json::to_vec_pretty(profile).map_err(|error| error.to_string())?;
    let mut npy = npy_header();
    for value in embedding {
        npy.extend_from_slice(&value.to_le_bytes());
    }
    fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    let pending = dir.join(format!(".pending-{}", profile.id));
    fs::create_dir(&pending).map_err(|error| error.to_string())?;
    let result = (|| {
        fs::write(pending.join(METADATA_FILE), metadata)?;
        fs::write(pending.join(EMBEDDING_FILE), npy)?;
        fs::rename(&pending, dir.join(&profile.id))
    })();
    if result.is_err() {
        let _ = fs::remove_file(pending.join(METADATA_FILE));
        let _ = fs::remove_file(pending.join(EMBEDDING_FILE));
        let _ = fs::remove_dir(&pending);
    }
    result.map_err(|error| error.to_string())
}

fn profile_library(dir: &Path) -> Result<VoiceProfileLibrary, String> {
    let mut profiles = Vec::new();
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(VoiceProfileLibrary {
                profiles,
                selected_id: None,
            });
        }
        Err(error) => return Err(error.to_string()),
    };
    for entry in entries {
        let entry = entry.map_err(|error| error.to_string())?;
        let file_name = entry.file_name();
        let Some(id) = file_name.to_str().filter(|id| valid_id(id)) else {
            continue;
        };
        if !entry
            .file_type()
            .map_err(|error| error.to_string())?
            .is_dir()
        {
            continue;
        }
        let data = fs::read(entry.path().join(METADATA_FILE)).map_err(|error| error.to_string())?;
        let profile: VoiceProfile =
            serde_json::from_slice(&data).map_err(|error| error.to_string())?;
        if profile.id != id {
            return Err("音声プロファイルのIDが一致しません。".into());
        }
        profiles.push(profile);
    }
    profiles.sort_unstable_by(|a, b| (b.created_at, &b.id).cmp(&(a.created_at, &a.id)));

    let selected = match fs::read_to_string(dir.join(SELECTION_FILE)) {
        Ok(id) => Some(id),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => None,
        Err(error) => return Err(error.to_string()),
    };
    let selected_id = selected
        .filter(|id| profiles.iter().any(|profile| profile.id == *id))
        .or_else(|| profiles.first().map(|profile| profile.id.clone()));
    Ok(VoiceProfileLibrary {
        profiles,
        selected_id,
    })
}

fn load_selected_profile(dir: &Path) -> Result<Option<SavedVoiceProfile>, String> {
    let VoiceProfileLibrary {
        profiles,
        selected_id,
    } = profile_library(dir)?;
    let Some(id) = selected_id else {
        return Ok(None);
    };
    let profile = profiles
        .into_iter()
        .find(|profile| profile.id == id)
        .ok_or("選択中の音声プロファイルが見つかりません。")?;
    load_profile_embedding(dir, profile).map(Some)
}

fn load_profile_by_id(dir: &Path, id: &str) -> Result<SavedVoiceProfile, String> {
    let profile = profile_library(dir)?
        .profiles
        .into_iter()
        .find(|profile| profile.id == id)
        .ok_or("音声プロファイルが見つかりません。")?;
    load_profile_embedding(dir, profile)
}

fn load_profile_embedding(dir: &Path, profile: VoiceProfile) -> Result<SavedVoiceProfile, String> {
    let embedding_npy =
        fs::read(dir.join(&profile.id).join(EMBEDDING_FILE)).map_err(|error| error.to_string())?;
    let header = npy_header();
    if !embedding_npy.starts_with(&header)
        || embedding_npy.len() != header.len() + EMBEDDING_DIM * 4
    {
        return Err("保存された話者データが無効です。".into());
    }
    Ok(SavedVoiceProfile {
        profile,
        embedding_npy,
    })
}

fn select_profile(dir: &Path, id: &str) -> Result<(), String> {
    if !profile_library(dir)?
        .profiles
        .iter()
        .any(|profile| profile.id == id)
    {
        return Err("音声プロファイルが見つかりません。".into());
    }
    let pending = dir.join(format!("selected-profile.{}.part", std::process::id()));
    let result =
        fs::write(&pending, id).and_then(|()| fs::rename(&pending, dir.join(SELECTION_FILE)));
    if result.is_err() {
        let _ = fs::remove_file(&pending);
    }
    result.map_err(|error| error.to_string())
}

fn delete_profile(dir: &Path, id: &str) -> Result<(), String> {
    if !valid_id(id)
        || !profile_library(dir)?
            .profiles
            .iter()
            .any(|profile| profile.id == id)
    {
        return Err("削除する音声プロファイルが見つかりません。".into());
    }
    let root = fs::canonicalize(dir).map_err(|error| error.to_string())?;
    let profile_dir = root.join(id);
    if fs::canonicalize(&profile_dir).map_err(|error| error.to_string())? != profile_dir {
        return Err("音声プロファイルの保存先が無効です。".into());
    }

    let pending = root.join(format!(".deleted-{id}"));
    fs::rename(&profile_dir, &pending).map_err(|error| error.to_string())?;
    // Delete only the two files owned by this feature.
    if let Err(error) = fs::remove_file(pending.join(EMBEDDING_FILE))
        && error.kind() != std::io::ErrorKind::NotFound
    {
        fs::rename(&pending, &profile_dir).map_err(|restore_error| {
            format!("{error}。削除前の状態に戻せませんでした。 {restore_error}")
        })?;
        return Err(error.to_string());
    }
    fs::remove_file(pending.join(METADATA_FILE)).map_err(|error| error.to_string())?;
    if let Err(error) = fs::remove_dir(&pending) {
        log::warn!("削除済み音声プロファイルの空フォルダを除去できませんでした。 {error}");
    }
    Ok(())
}

#[tauri::command]
pub(crate) fn save_voice_profile(
    app: AppHandle,
    id: String,
    name: String,
    embedding: Vec<f32>,
) -> Result<VoiceProfile, String> {
    let _guard = PROFILE_FILES.lock().map_err(|error| error.to_string())?;
    let created_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_millis() as u64;
    let profile = VoiceProfile {
        id,
        name: name.trim().to_owned(),
        created_at,
    };
    save_profile(&profiles_dir(&app)?, &profile, &embedding)
        .map_err(|error| format!("音声プロファイルを保存できませんでした。 {error}"))?;
    Ok(profile)
}

#[tauri::command]
pub(crate) fn load_selected_voice_profile(
    app: AppHandle,
) -> Result<Option<SavedVoiceProfile>, String> {
    let _guard = PROFILE_FILES.lock().map_err(|error| error.to_string())?;
    load_selected_profile(&profiles_dir(&app)?)
        .map_err(|error| format!("音声プロファイルを読み込めませんでした。 {error}"))
}

#[tauri::command]
pub(crate) fn load_voice_profile(app: AppHandle, id: String) -> Result<SavedVoiceProfile, String> {
    let _guard = PROFILE_FILES.lock().map_err(|error| error.to_string())?;
    load_profile_by_id(&profiles_dir(&app)?, &id)
        .map_err(|error| format!("音声プロファイルを読み込めませんでした。 {error}"))
}

#[tauri::command]
pub(crate) fn list_voice_profiles(app: AppHandle) -> Result<VoiceProfileLibrary, String> {
    let _guard = PROFILE_FILES.lock().map_err(|error| error.to_string())?;
    profile_library(&profiles_dir(&app)?)
        .map_err(|error| format!("音声プロファイル一覧を読み込めませんでした。 {error}"))
}

#[tauri::command]
pub(crate) fn select_voice_profile(
    app: AppHandle,
    id: String,
) -> Result<VoiceProfileLibrary, String> {
    let _guard = PROFILE_FILES.lock().map_err(|error| error.to_string())?;
    let dir = profiles_dir(&app)?;
    select_profile(&dir, &id)
        .map_err(|error| format!("音声プロファイルを選択できませんでした。 {error}"))?;
    profile_library(&dir)
}

#[tauri::command]
pub(crate) fn delete_voice_profile(
    app: AppHandle,
    id: String,
) -> Result<VoiceProfileLibrary, String> {
    let _guard = PROFILE_FILES.lock().map_err(|error| error.to_string())?;
    let dir = profiles_dir(&app)?;
    delete_profile(&dir, &id)
        .map_err(|error| format!("音声プロファイルを削除できませんでした。 {error}"))?;
    profile_library(&dir)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn publishes_metadata_and_npy_together_without_replacing_an_older_profile() {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir =
            std::env::temp_dir().join(format!("peramo-voice-profile-{}-{now}", std::process::id()));
        let first = VoiceProfile {
            id: "00000000-0000-4000-8000-000000000001".into(),
            name: "自分の声".into(),
            created_at: 1,
        };
        let second = VoiceProfile {
            id: "00000000-0000-4000-8000-000000000002".into(),
            name: first.name.clone(),
            created_at: 2,
        };
        assert!(load_selected_profile(&dir).unwrap().is_none());
        save_profile(&dir, &first, &[0.25; EMBEDDING_DIM]).unwrap();
        assert!(save_profile(&dir, &second, &[0.0; 3]).is_err());
        assert_eq!(
            load_selected_profile(&dir).unwrap().unwrap().profile.id,
            first.id
        );
        save_profile(&dir, &second, &[0.5; EMBEDDING_DIM]).unwrap();

        let saved = load_selected_profile(&dir).unwrap().unwrap();
        assert_eq!(saved.profile.id, second.id);
        assert_eq!(saved.profile.name, "自分の声");
        assert_eq!(&saved.embedding_npy[..8], b"\x93NUMPY\x01\x00");
        let end =
            10 + u16::from_le_bytes([saved.embedding_npy[8], saved.embedding_npy[9]]) as usize;
        assert_eq!(end % 64, 0);
        assert!(
            saved.embedding_npy[end..]
                .chunks_exact(4)
                .all(|sample| sample == 0.5_f32.to_le_bytes())
        );
        assert!(dir.join(&first.id).join(EMBEDDING_FILE).is_file());
        let preview = load_profile_by_id(&dir, &first.id).unwrap();
        assert_eq!(preview.profile.id, first.id);
        assert_ne!(preview.embedding_npy, saved.embedding_npy);
        assert_eq!(
            load_selected_profile(&dir).unwrap().unwrap().profile.id,
            second.id,
        );
        assert!(load_profile_by_id(&dir, "../unsafe").is_err());

        select_profile(&dir, &second.id).unwrap();
        select_profile(&dir, &first.id).unwrap();
        assert_eq!(
            load_selected_profile(&dir).unwrap().unwrap().profile.id,
            first.id
        );
        assert!(delete_profile(&dir, "../unsafe").is_err());
        delete_profile(&dir, &first.id).unwrap();
        assert!(!dir.join(&first.id).exists());
        assert_eq!(
            load_selected_profile(&dir).unwrap().unwrap().profile.id,
            second.id
        );
        delete_profile(&dir, &second.id).unwrap();
        assert!(load_selected_profile(&dir).unwrap().is_none());
        fs::remove_file(dir.join(SELECTION_FILE)).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
