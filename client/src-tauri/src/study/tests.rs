use super::*;

#[test]
fn favorites_migrate_and_persist_independently_of_messages() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("study.sqlite3");
    let old = rusqlite::Connection::open(&path).unwrap();
    old.execute_batch(include_str!("schema.sql")).unwrap();
    old.pragma_update(None, "user_version", 1).unwrap();
    drop(old);

    let phrase = FavoritePhrase {
        source_language: SpeechLanguageCode::JaJp,
        source_text: " 例文 ".to_owned(),
        target_language: SpeechLanguageCode::EnUs,
        translated_text: "Example".to_owned(),
    };
    let mut db = Database::open(&path).unwrap();
    let imported = db.load_study_phrases(std::slice::from_ref(&phrase)).unwrap();
    assert_eq!(imported.len(), 1);
    assert_eq!(imported[0].source_text, "例文");
    db.set_study_phrase(&phrase, true).unwrap();
    drop(db);

    let mut db = Database::open(&path).unwrap();
    assert_eq!(db.load_study_phrases(&[]).unwrap().len(), 1);
    db.set_study_phrase(&phrase, false).unwrap();
    assert!(db.load_study_phrases(&[]).unwrap().is_empty());
}

#[test]
fn practice_list_filters_and_paginates_saved_messages() {
    let directory = tempfile::tempdir().unwrap();
    let mut db = Database::open(&directory.path().join("study.sqlite3")).unwrap();
    for index in 0..24 {
        let id = format!("00000000-0000-4000-8000-{index:012x}");
        let target_language = if index < 21 {
            SpeechLanguageCode::KoKr
        } else {
            SpeechLanguageCode::ZhCn
        };
        db.save_message(&SaveMessageInput {
            id: id.clone(),
            speaker: if index == 22 {
                Speaker::Other
            } else {
                Speaker::SelfSpeaker
            },
            source_language: SpeechLanguageCode::JaJp,
            source_text: format!("会話の原文 {index}"),
            target_language,
            created_at: 1000,
        })
        .unwrap();
        if index == 23 {
            continue;
        }
        db.save_message_translation(&SaveMessageTranslationInput {
            message_id: id,
            expected_translation: ExpectedTranslation {
                translated_text: None,
                corrected_source_text: None,
            },
            translated_text: format!("Translated phrase {index}"),
            corrected_source_text: (index == 0).then(|| "修正後の原文".to_owned()),
            original_message: None,
        })
        .unwrap();
    }

    let mut input = ListStudyMessagesInput {
        target_language: Some(SpeechLanguageCode::KoKr),
        query: Some("  TRANSLATED PHRASE  ".to_owned()),
        ..Default::default()
    };
    let first = db.list_study_messages(&input).unwrap();
    assert_eq!(first.items.len(), 20);
    assert!(first.items.iter().all(|item| {
        item.source_language == SpeechLanguageCode::JaJp
            && item.target_language == SpeechLanguageCode::KoKr
    }));

    input.cursor = first.next_cursor;
    assert!(input.cursor.is_some());
    let second = db.list_study_messages(&input).unwrap();
    assert_eq!(second.items.len(), 1);
    assert_eq!(second.items[0].source_preview, "修正後の原文");
    assert_eq!(second.items[0].source_text, "会話の原文 0");
    assert_eq!(
        second.items[0].translated_text.as_deref(),
        Some("Translated phrase 0")
    );
    assert!(second.next_cursor.is_none());
    assert!(first.items.iter().all(|item| item.id != second.items[0].id));

    let detail = db
        .get_study_message(&MessageIdInput {
            message_id: second.items[0].id.clone(),
        })
        .unwrap();
    assert_eq!(detail.source_text, "会話の原文 0");
    assert_eq!(
        detail.translated_text.as_deref(),
        Some("Translated phrase 0")
    );

    input.target_language = Some(SpeechLanguageCode::ZhCn);
    input.cursor = None;
    let chinese = db.list_study_messages(&input).unwrap();
    assert_eq!(chinese.items.len(), 1);
    assert_eq!(chinese.items[0].target_language, SpeechLanguageCode::ZhCn);
}
