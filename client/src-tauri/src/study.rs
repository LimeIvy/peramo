mod database;
#[cfg(test)]
mod tests;

use std::{sync::Mutex, time::Duration};

use database::Database;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use uuid::{Uuid, Variant, Version};

const PAGE_SIZE: u32 = 20;
const MIN_FREQUENT_COUNT: u32 = 3;
const MAX_SAFE_INTEGER: i64 = (1_i64 << 53) - 1;

#[derive(Default)]
pub(crate) struct StudyState {
    database: Mutex<Option<Database>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
enum ErrorCode {
    Busy,
    StorageFull,
    StorageUnavailable,
    MessageNotFound,
    StaleTranslation,
    InvalidInput,
    Internal,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StudyError {
    code: ErrorCode,
    #[serde(skip_serializing_if = "Option::is_none")]
    message_id: Option<String>,
}

impl StudyError {
    fn new(code: ErrorCode) -> Self {
        Self {
            code,
            message_id: None,
        }
    }
}

impl From<rusqlite::Error> for StudyError {
    fn from(error: rusqlite::Error) -> Self {
        use rusqlite::ErrorCode as SqliteCode;

        let code = match error.sqlite_error_code() {
            Some(SqliteCode::DatabaseBusy | SqliteCode::DatabaseLocked) => ErrorCode::Busy,
            Some(SqliteCode::DiskFull) => ErrorCode::StorageFull,
            Some(
                SqliteCode::CannotOpen
                | SqliteCode::ReadOnly
                | SqliteCode::PermissionDenied
                | SqliteCode::SystemIoFailure
                | SqliteCode::DatabaseCorrupt
                | SqliteCode::NotADatabase,
            ) => ErrorCode::StorageUnavailable,
            _ => ErrorCode::Internal,
        };
        Self::new(code)
    }
}

type StudyResult<T> = Result<T, StudyError>;

fn message_id(value: &str) -> StudyResult<String> {
    let uuid = Uuid::parse_str(value).map_err(|_| StudyError::new(ErrorCode::InvalidInput))?;
    if uuid.get_version() != Some(Version::Random) || uuid.get_variant() != Variant::RFC4122 {
        return Err(StudyError::new(ErrorCode::InvalidInput));
    }
    Ok(uuid.to_string())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
enum SpeechLanguageCode {
    #[serde(rename = "zh-CN")]
    ZhCn,
    #[serde(rename = "en-US")]
    EnUs,
    #[serde(rename = "ja-JP")]
    JaJp,
    #[serde(rename = "ko-KR")]
    KoKr,
    #[serde(rename = "de-DE")]
    DeDe,
    #[serde(rename = "es-ES")]
    EsEs,
    #[serde(rename = "fr-FR")]
    FrFr,
    #[serde(rename = "it-IT")]
    ItIt,
    #[serde(rename = "ru-RU")]
    RuRu,
}

impl SpeechLanguageCode {
    fn as_str(self) -> &'static str {
        match self {
            Self::ZhCn => "zh-CN",
            Self::EnUs => "en-US",
            Self::JaJp => "ja-JP",
            Self::KoKr => "ko-KR",
            Self::DeDe => "de-DE",
            Self::EsEs => "es-ES",
            Self::FrFr => "fr-FR",
            Self::ItIt => "it-IT",
            Self::RuRu => "ru-RU",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
enum Speaker {
    #[serde(rename = "self")]
    SelfSpeaker,
    #[serde(rename = "other")]
    Other,
}

impl Speaker {
    fn as_str(self) -> &'static str {
        match self {
            Self::SelfSpeaker => "self",
            Self::Other => "other",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum TranslationStatus {
    Pending,
    Ready,
    Failed,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct SaveMessageInput {
    id: String,
    speaker: Speaker,
    source_language: SpeechLanguageCode,
    source_text: String,
    target_language: SpeechLanguageCode,
    created_at: i64,
}

#[derive(Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ExpectedTranslation {
    translated_text: Option<String>,
    corrected_source_text: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct SaveMessageTranslationInput {
    message_id: String,
    expected_translation: ExpectedTranslation,
    translated_text: String,
    corrected_source_text: Option<String>,
    original_message: Option<SaveMessageInput>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct MessageIdInput {
    message_id: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
enum StudyMessageView {
    #[default]
    Practice,
    Unfinished,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct StudyCursor {
    created_at: i64,
    id: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct ListStudyMessagesInput {
    #[serde(default)]
    view: StudyMessageView,
    query: Option<String>,
    target_language: Option<SpeechLanguageCode>,
    cursor: Option<StudyCursor>,
    created_from: Option<i64>,
    created_before: Option<i64>,
    #[serde(default)]
    favorites_only: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StudyMessageSummary {
    id: String,
    source_preview: String,
    source_text: String,
    translated_text: Option<String>,
    source_language: SpeechLanguageCode,
    target_language: SpeechLanguageCode,
    created_at: i64,
    translation_status: TranslationStatus,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StudyMessagePage {
    items: Vec<StudyMessageSummary>,
    next_cursor: Option<StudyCursor>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StudyMessage {
    id: String,
    speaker: Speaker,
    source_language: SpeechLanguageCode,
    source_text: String,
    corrected_source_text: Option<String>,
    target_language: SpeechLanguageCode,
    translated_text: Option<String>,
    translation_status: TranslationStatus,
    created_at: i64,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListUnindexedInput {
    limit: Option<u32>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct UnindexedStudyMessage {
    id: String,
    translated_text: String,
    target_language: SpeechLanguageCode,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct SaveMessageWordsInput {
    message_id: String,
    translated_text: String,
    words: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListFrequentWordsInput {
    language: SpeechLanguageCode,
}

#[derive(Debug, Serialize)]
pub(crate) struct FrequentWord {
    word: String,
    count: i64,
}

async fn with_database<T: Send + 'static>(
    app: AppHandle,
    operation: &'static str,
    id: Option<String>,
    run: impl Fn(&mut Database) -> StudyResult<T> + Send + 'static,
) -> StudyResult<T> {
    let result = tauri::async_runtime::spawn_blocking(move || {
        let attempt = || {
            let state = app.state::<StudyState>();
            let mut connection = state
                .database
                .lock()
                .map_err(|_| StudyError::new(ErrorCode::Internal))?;
            let database = match connection.as_mut() {
                Some(database) => database,
                None => {
                    let directory = app
                        .path()
                        .app_local_data_dir()
                        .map_err(|_| StudyError::new(ErrorCode::StorageUnavailable))?;
                    connection.insert(Database::open(&directory.join("study.sqlite3"))?)
                }
            };
            run(database)
        };
        for delay in [50, 150] {
            match attempt() {
                // The mutex guard has already been dropped by attempt.
                Err(error) if error.code == ErrorCode::Busy => {
                    std::thread::sleep(Duration::from_millis(delay));
                }
                result => return result,
            }
        }
        attempt()
    })
    .await
    .map_err(|_| StudyError::new(ErrorCode::Internal))
    .and_then(|result| result);

    result.map_err(|mut error| {
        error.message_id = id.as_deref().and_then(|value| message_id(value).ok());
        log::warn!("study DB {}: {:?}", operation, error.code);
        error
    })
}

#[tauri::command]
pub(crate) async fn load_study_phrases(
    app: AppHandle,
    legacy: Vec<FavoritePhrase>,
) -> StudyResult<Vec<FavoritePhrase>> {
    with_database(app, "load_study_phrases", None, move |db| {
        db.load_study_phrases(&legacy)
    })
    .await
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct FavoritePhrase {
    source_language: SpeechLanguageCode,
    source_text: String,
    target_language: SpeechLanguageCode,
    translated_text: String,
}

#[tauri::command]
pub(crate) async fn set_study_phrase(
    app: AppHandle,
    phrase: FavoritePhrase,
    saved: bool,
) -> StudyResult<()> {
    with_database(app, "set_study_phrase", None, move |db| {
        db.set_study_phrase(&phrase, saved)
    })
    .await
}

#[tauri::command]
pub(crate) async fn save_message(app: AppHandle, input: SaveMessageInput) -> StudyResult<()> {
    with_database(app, "save_message", Some(input.id.clone()), move |db| {
        db.save_message(&input)
    })
    .await
}

#[tauri::command]
pub(crate) async fn save_message_translation(
    app: AppHandle,
    input: SaveMessageTranslationInput,
) -> StudyResult<()> {
    with_database(
        app,
        "save_message_translation",
        Some(input.message_id.clone()),
        move |db| db.save_message_translation(&input),
    )
    .await
}

#[tauri::command]
pub(crate) async fn mark_message_translation_failed(
    app: AppHandle,
    input: MessageIdInput,
) -> StudyResult<()> {
    with_database(
        app,
        "mark_message_translation_failed",
        Some(input.message_id.clone()),
        move |db| db.mark_message_translation_failed(&input),
    )
    .await
}

#[tauri::command]
pub(crate) async fn list_study_messages(
    app: AppHandle,
    input: ListStudyMessagesInput,
) -> StudyResult<StudyMessagePage> {
    with_database(app, "list_study_messages", None, move |db| {
        db.list_study_messages(&input)
    })
    .await
}

#[tauri::command]
pub(crate) async fn get_study_message(
    app: AppHandle,
    input: MessageIdInput,
) -> StudyResult<StudyMessage> {
    with_database(
        app,
        "get_study_message",
        Some(input.message_id.clone()),
        move |db| db.get_study_message(&input),
    )
    .await
}

#[tauri::command]
pub(crate) async fn list_unindexed_study_messages(
    app: AppHandle,
    input: ListUnindexedInput,
) -> StudyResult<Vec<UnindexedStudyMessage>> {
    with_database(app, "list_unindexed_study_messages", None, move |db| {
        db.list_unindexed_study_messages(input.limit.unwrap_or(PAGE_SIZE))
    })
    .await
}

#[tauri::command]
pub(crate) async fn save_message_words(
    app: AppHandle,
    input: SaveMessageWordsInput,
) -> StudyResult<Vec<String>> {
    with_database(
        app,
        "save_message_words",
        Some(input.message_id.clone()),
        move |db| db.save_message_words(&input),
    )
    .await
}

#[tauri::command]
pub(crate) async fn list_frequent_words(
    app: AppHandle,
    input: ListFrequentWordsInput,
) -> StudyResult<Vec<FrequentWord>> {
    with_database(app, "list_frequent_words", None, move |db| {
        db.list_frequent_words(input.language)
    })
    .await
}

#[tauri::command]
pub(crate) async fn delete_message(app: AppHandle, input: MessageIdInput) -> StudyResult<()> {
    with_database(
        app,
        "delete_message",
        Some(input.message_id.clone()),
        move |db| db.delete_message(&input),
    )
    .await
}
