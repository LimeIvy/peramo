use std::{
    collections::{BTreeSet, HashSet},
    fs,
    path::Path,
    time::Duration,
};

use rusqlite::{
    Connection, Error, OptionalExtension, Row, TransactionBehavior, params, types::Type,
};
use serde::de::{DeserializeOwned, value::StrDeserializer};

use super::*;

const SCHEMA_VERSION: i32 = 2;
const PREVIEW_LENGTH: i64 = 120;

fn set_favorite(connection: &Connection, phrase: &FavoritePhrase, saved: bool) -> StudyResult<()> {
    let source = phrase.source_text.trim();
    let translation = phrase.translated_text.trim();
    if source.is_empty() || translation.is_empty() {
        return Err(StudyError::new(ErrorCode::InvalidInput));
    }
    let sql = if saved {
        "INSERT INTO study_phrases (source_language, source_text, target_language, translated_text)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (source_language, source_text, target_language, translated_text) DO NOTHING"
    } else {
        "DELETE FROM study_phrases WHERE source_language = ?1 AND source_text = ?2
         AND target_language = ?3 AND translated_text = ?4"
    };
    connection.execute(
        sql,
        params![
            phrase.source_language.as_str(),
            source,
            phrase.target_language.as_str(),
            translation
        ],
    )?;
    Ok(())
}

pub(super) struct Database {
    connection: Connection,
    // A delayed request for a deleted message can only come from this app session.
    deleted_messages: HashSet<String>,
}

struct StoredTranslation {
    speaker: Speaker,
    language: SpeechLanguageCode,
    text: ExpectedTranslation,
    counted_words: Option<String>,
}

impl Database {
    pub(super) fn open(path: &Path) -> StudyResult<Self> {
        if let Some(directory) = path.parent() {
            fs::create_dir_all(directory).map_err(|error| {
                StudyError::new(match error.kind() {
                    std::io::ErrorKind::StorageFull => ErrorCode::StorageFull,
                    _ => ErrorCode::StorageUnavailable,
                })
            })?;
        }
        let mut connection = Connection::open(path)?;
        // The caller backs off without holding the connection if another app owns the lock.
        connection.busy_timeout(Duration::ZERO)?;
        let version: i32 = connection.pragma_query_value(None, "user_version", |row| row.get(0))?;
        if version != SCHEMA_VERSION {
            let transaction =
                connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let version: i32 =
                transaction.pragma_query_value(None, "user_version", |row| row.get(0))?;
            if !(0..=SCHEMA_VERSION).contains(&version) {
                return Err(StudyError::new(ErrorCode::StorageUnavailable));
            }
            if version == 0 {
                transaction.execute_batch(include_str!("schema.sql"))?;
            }
            if version < 2 {
                transaction.execute_batch(include_str!("favorites.sql"))?;
                transaction.pragma_update(None, "user_version", SCHEMA_VERSION)?;
            }
            transaction.commit()?;
        }
        Ok(Self {
            connection,
            deleted_messages: HashSet::new(),
        })
    }

    pub(super) fn load_study_phrases(
        &mut self,
        legacy: &[FavoritePhrase],
    ) -> StudyResult<Vec<FavoritePhrase>> {
        if !legacy.is_empty() {
            let transaction =
                self.connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
            for phrase in legacy {
                set_favorite(&transaction, phrase, true)?;
            }
            transaction.commit()?;
        }
        let mut query = self.connection.prepare(
            "SELECT source_language, source_text, target_language, translated_text
             FROM study_phrases ORDER BY id",
        )?;
        let rows = query.query_map([], |row| {
            Ok(FavoritePhrase {
                source_language: read_enum(row, 0)?,
                source_text: row.get(1)?,
                target_language: read_enum(row, 2)?,
                translated_text: row.get(3)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub(super) fn set_study_phrase(
        &mut self,
        phrase: &FavoritePhrase,
        saved: bool,
    ) -> StudyResult<()> {
        set_favorite(&self.connection, phrase, saved)
    }

    pub(super) fn save_message(&mut self, input: &SaveMessageInput) -> StudyResult<()> {
        let id = self.active_message_id(&input.id)?;
        insert_original(&self.connection, &id, input)
    }

    pub(super) fn save_message_translation(
        &mut self,
        input: &SaveMessageTranslationInput,
    ) -> StudyResult<()> {
        let id = self.active_message_id(&input.message_id)?;
        if input.translated_text.trim().is_empty()
            || input
                .corrected_source_text
                .as_deref()
                .is_some_and(|text| text.trim().is_empty())
        {
            return Err(StudyError::new(ErrorCode::InvalidInput));
        }
        if let Some(original) = &input.original_message
            && message_id(&original.id)? != id
        {
            return Err(StudyError::new(ErrorCode::InvalidInput));
        }

        let transaction = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        let stored = match stored_translation(&transaction, &id)? {
            Some(stored) => stored,
            None => {
                let original = input
                    .original_message
                    .as_ref()
                    .ok_or_else(|| StudyError::new(ErrorCode::MessageNotFound))?;
                if input.expected_translation.translated_text.is_some()
                    || input.expected_translation.corrected_source_text.is_some()
                {
                    return Err(StudyError::new(ErrorCode::MessageNotFound));
                }
                insert_original(&transaction, &id, original)?;
                stored_translation(&transaction, &id)?
                    .ok_or_else(|| StudyError::new(ErrorCode::Internal))?
            }
        };
        let same_text =
            stored.text.translated_text.as_deref() == Some(input.translated_text.as_str());
        if same_text && stored.text.corrected_source_text == input.corrected_source_text {
            return Ok(());
        }
        if stored.text != input.expected_translation {
            return Err(StudyError::new(ErrorCode::StaleTranslation));
        }
        if !same_text {
            remove_word_counts(&transaction, &stored)?;
        }
        transaction.execute(
            "UPDATE messages SET translated_text = ?2, corrected_source_text = ?3,
                translation_status = 'ready', counted_words = ?4 WHERE id = ?1",
            params![
                id,
                input.translated_text,
                input.corrected_source_text,
                stored.counted_words.filter(|_| same_text)
            ],
        )?;
        transaction.commit()?;
        Ok(())
    }

    pub(super) fn mark_message_translation_failed(
        &mut self,
        input: &MessageIdInput,
    ) -> StudyResult<()> {
        let id = self.active_message_id(&input.message_id)?;
        let matched = self.connection.execute(
            "UPDATE messages SET translation_status = 'failed' WHERE id = ?1 AND translated_text IS NULL",
            [&id],
        )?;
        if matched == 0
            && !self.connection.query_row(
                "SELECT EXISTS(SELECT 1 FROM messages WHERE id = ?1)",
                [&id],
                |row| row.get::<_, bool>(0),
            )?
        {
            return Err(StudyError::new(ErrorCode::MessageNotFound));
        }
        Ok(())
    }

    pub(super) fn list_study_messages(
        &self,
        input: &ListStudyMessagesInput,
    ) -> StudyResult<StudyMessagePage> {
        let cursor_id = input
            .cursor
            .as_ref()
            .map(|cursor| message_id(&cursor.id))
            .transpose()?;
        let cursor_time = input.cursor.as_ref().map(|cursor| cursor.created_at);
        if cursor_time.is_some_and(|time| !(0..=MAX_SAFE_INTEGER).contains(&time)) {
            return Err(StudyError::new(ErrorCode::InvalidInput));
        }
        let created_from = input.created_from.unwrap_or(0);
        let created_before = input.created_before.unwrap_or(MAX_SAFE_INTEGER + 1);
        if !(0..created_before).contains(&created_from) || created_before > MAX_SAFE_INTEGER + 1 {
            return Err(StudyError::new(ErrorCode::InvalidInput));
        }
        let query = input
            .query
            .as_deref()
            .map(str::trim)
            .filter(|text| !text.is_empty());
        let speaker_filter = if input.favorites_only {
            "speaker IN ('self', 'other') AND EXISTS (
                SELECT 1 FROM study_phrases AS favorite
                WHERE favorite.source_language = messages.source_language
                  AND favorite.target_language = messages.target_language
                  AND favorite.source_text = trim(messages.source_text, char(9,10,11,12,13,32,160,12288))
                  AND favorite.translated_text = trim(messages.translated_text, char(9,10,11,12,13,32,160,12288))
            )"
        } else {
            "speaker = 'self'"
        };
        let mut statement = self.connection.prepare(&format!(
            "SELECT id, substr(coalesce(corrected_source_text, source_text), 1, ?5),
                source_language, target_language, created_at, translation_status, source_text, translated_text
             FROM messages
             WHERE {speaker_filter}
                AND (translation_status = 'ready') = ?1
                AND (?2 IS NULL OR (created_at, id) < (?2, ?3))
                AND (?4 IS NULL OR instr(lower(source_text), lower(?4)) > 0
                    OR instr(lower(corrected_source_text), lower(?4)) > 0
                    OR instr(lower(translated_text), lower(?4)) > 0)
                AND (?6 IS NULL OR target_language = ?6)
                AND created_at >= ?8 AND created_at < ?9
             ORDER BY created_at DESC, id DESC LIMIT ?7",
        ))?;
        let rows = statement.query_map(
            params![
                matches!(input.view, StudyMessageView::Practice),
                cursor_time,
                cursor_id,
                query,
                PREVIEW_LENGTH,
                input.target_language.map(SpeechLanguageCode::as_str),
                PAGE_SIZE + 1,
                created_from,
                created_before,
            ],
            |row| {
                Ok(StudyMessageSummary {
                    id: row.get(0)?,
                    source_preview: row.get(1)?,
                    source_language: read_enum(row, 2)?,
                    target_language: read_enum(row, 3)?,
                    created_at: row.get(4)?,
                    translation_status: read_enum(row, 5)?,
                    source_text: row.get(6)?,
                    translated_text: row.get(7)?,
                })
            },
        )?;
        let mut items = rows.collect::<rusqlite::Result<Vec<_>>>()?;
        let next_cursor = if items.len() > PAGE_SIZE as usize {
            items.pop();
            items.last().map(|item| StudyCursor {
                id: item.id.clone(),
                created_at: item.created_at,
            })
        } else {
            None
        };
        Ok(StudyMessagePage { items, next_cursor })
    }

    pub(super) fn get_study_message(&self, input: &MessageIdInput) -> StudyResult<StudyMessage> {
        let id = self.active_message_id(&input.message_id)?;
        self.connection.query_row(
            "SELECT id, speaker, source_language, source_text, corrected_source_text, target_language,
                translated_text, translation_status, created_at FROM messages WHERE id = ?1",
            [&id],
            |row| Ok(StudyMessage {
                id: row.get(0)?,
                speaker: read_enum(row, 1)?,
                source_language: read_enum(row, 2)?,
                source_text: row.get(3)?,
                corrected_source_text: row.get(4)?,
                target_language: read_enum(row, 5)?,
                translated_text: row.get(6)?,
                translation_status: read_enum(row, 7)?,
                created_at: row.get(8)?,
            }),
        ).optional()?.ok_or_else(|| StudyError::new(ErrorCode::MessageNotFound))
    }

    pub(super) fn list_unindexed_study_messages(
        &self,
        limit: u32,
    ) -> StudyResult<Vec<UnindexedStudyMessage>> {
        let mut statement = self.connection.prepare(
            "SELECT id, translated_text, target_language FROM messages
             WHERE speaker = 'self' AND translation_status = 'ready' AND counted_words IS NULL
             ORDER BY created_at, id LIMIT ?1",
        )?;
        let rows = statement.query_map([limit.min(PAGE_SIZE)], |row| {
            Ok(UnindexedStudyMessage {
                id: row.get(0)?,
                translated_text: row.get(1)?,
                target_language: read_enum(row, 2)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub(super) fn save_message_words(
        &mut self,
        input: &SaveMessageWordsInput,
    ) -> StudyResult<Vec<String>> {
        let id = self.active_message_id(&input.message_id)?;
        let words: BTreeSet<_> = input
            .words
            .iter()
            .map(|word| word.trim())
            .filter(|word| !word.is_empty())
            .collect();
        let transaction = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        let stored = stored_translation(&transaction, &id)?
            .ok_or_else(|| StudyError::new(ErrorCode::MessageNotFound))?;
        if stored.speaker != Speaker::SelfSpeaker {
            return Err(StudyError::new(ErrorCode::InvalidInput));
        }
        if stored.text.translated_text.as_deref() != Some(input.translated_text.as_str()) {
            return Err(StudyError::new(ErrorCode::StaleTranslation));
        }
        if stored.counted_words.is_none() {
            let json =
                serde_json::to_string(&words).map_err(|_| StudyError::new(ErrorCode::Internal))?;
            {
                let mut increment = transaction.prepare(
                    "INSERT INTO word_counts (language, word, count) VALUES (?1, ?2, 1)
                     ON CONFLICT(language, word) DO UPDATE SET count = count + 1",
                )?;
                for word in &words {
                    increment.execute(params![stored.language.as_str(), word])?;
                }
            }
            transaction.execute(
                "UPDATE messages SET counted_words = ?2 WHERE id = ?1",
                params![id, json],
            )?;
        }
        let mut eligible = Vec::new();
        {
            let mut frequent = transaction.prepare(
                "SELECT 1 FROM word_counts WHERE language = ?1 AND word = ?2 AND count >= 5",
            )?;
            for word in words {
                if frequent
                    .query_row(params![stored.language.as_str(), word], |_| Ok(()))
                    .optional()?
                    .is_some()
                {
                    eligible.push(word.to_owned());
                }
            }
        }
        transaction.commit()?;
        Ok(eligible)
    }

    pub(super) fn list_frequent_words(
        &self,
        language: SpeechLanguageCode,
    ) -> StudyResult<Vec<FrequentWord>> {
        let mut statement = self.connection.prepare(
            "SELECT word, count FROM word_counts WHERE language = ?1 AND count >= ?2
             ORDER BY count DESC, word",
        )?;
        let rows = statement.query_map(params![language.as_str(), MIN_FREQUENT_COUNT], |row| {
            Ok(FrequentWord {
                word: row.get(0)?,
                count: row.get(1)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub(super) fn delete_message(&mut self, input: &MessageIdInput) -> StudyResult<()> {
        let id = message_id(&input.message_id)?;
        let transaction = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        if let Some(stored) = stored_translation(&transaction, &id)? {
            remove_word_counts(&transaction, &stored)?;
            transaction.execute("DELETE FROM messages WHERE id = ?1", [&id])?;
        }
        transaction.commit()?;
        self.deleted_messages.insert(id);
        Ok(())
    }

    fn active_message_id(&self, input: &str) -> StudyResult<String> {
        let id = message_id(input)?;
        if self.deleted_messages.contains(&id) {
            return Err(StudyError::new(ErrorCode::MessageNotFound));
        }
        Ok(id)
    }
}

fn insert_original(connection: &Connection, id: &str, input: &SaveMessageInput) -> StudyResult<()> {
    if input.source_text.trim().is_empty() || !(0..=MAX_SAFE_INTEGER).contains(&input.created_at) {
        return Err(StudyError::new(ErrorCode::InvalidInput));
    }
    let fields = params![
        id,
        input.speaker.as_str(),
        input.source_language.as_str(),
        input.source_text,
        input.target_language.as_str(),
        input.created_at
    ];
    let inserted = connection.execute(
        "INSERT INTO messages (id, speaker, source_language, source_text, target_language, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(id) DO NOTHING",
        fields,
    )?;
    if inserted == 0 && !connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM messages WHERE id = ?1 AND speaker = ?2 AND source_language = ?3
            AND source_text = ?4 AND target_language = ?5 AND created_at = ?6)",
        fields, |row| row.get::<_, bool>(0),
    )? {
        return Err(StudyError::new(ErrorCode::InvalidInput));
    }
    Ok(())
}

fn stored_translation(
    connection: &Connection,
    id: &str,
) -> rusqlite::Result<Option<StoredTranslation>> {
    connection
        .query_row(
            "SELECT speaker, target_language, translated_text, corrected_source_text, counted_words
         FROM messages WHERE id = ?1",
            [id],
            |row| {
                Ok(StoredTranslation {
                    speaker: read_enum(row, 0)?,
                    language: read_enum(row, 1)?,
                    text: ExpectedTranslation {
                        translated_text: row.get(2)?,
                        corrected_source_text: row.get(3)?,
                    },
                    counted_words: row.get(4)?,
                })
            },
        )
        .optional()
}

fn remove_word_counts(connection: &Connection, stored: &StoredTranslation) -> StudyResult<()> {
    let Some(json) = &stored.counted_words else {
        return Ok(());
    };
    let words: Vec<String> =
        serde_json::from_str(json).map_err(|_| StudyError::new(ErrorCode::Internal))?;
    let mut delete = connection
        .prepare("DELETE FROM word_counts WHERE language = ?1 AND word = ?2 AND count = 1")?;
    let mut decrement = connection.prepare(
        "UPDATE word_counts SET count = count - 1 WHERE language = ?1 AND word = ?2 AND count > 1",
    )?;
    for word in &words {
        let fields = params![stored.language.as_str(), word];
        if delete.execute(fields)? == 0 && decrement.execute(fields)? == 0 {
            return Err(StudyError::new(ErrorCode::Internal));
        }
    }
    Ok(())
}

fn read_enum<T: DeserializeOwned>(row: &Row<'_>, index: usize) -> rusqlite::Result<T> {
    let text = row.get_ref(index)?.as_str()?;
    T::deserialize(StrDeserializer::<serde::de::value::Error>::new(text))
        .map_err(|error| Error::FromSqlConversionFailure(index, Type::Text, Box::new(error)))
}
