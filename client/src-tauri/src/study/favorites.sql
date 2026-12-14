CREATE TABLE study_phrases (
    id INTEGER PRIMARY KEY,
    source_language TEXT NOT NULL,
    source_text TEXT NOT NULL CHECK (length(trim(source_text)) > 0),
    target_language TEXT NOT NULL,
    translated_text TEXT NOT NULL CHECK (length(trim(translated_text)) > 0),
    saved_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE (source_language, source_text, target_language, translated_text)
) STRICT;
