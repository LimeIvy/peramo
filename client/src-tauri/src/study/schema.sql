CREATE TABLE messages (
    id                    TEXT PRIMARY KEY NOT NULL,
    speaker               TEXT NOT NULL CHECK (speaker IN ('self', 'other')),
    source_language       TEXT NOT NULL CHECK (length(trim(source_language)) > 0),
    source_text           TEXT NOT NULL CHECK (length(trim(source_text)) > 0),
    corrected_source_text TEXT CHECK (length(trim(corrected_source_text)) > 0),
    target_language       TEXT NOT NULL CHECK (length(trim(target_language)) > 0),
    translated_text       TEXT,
    translation_status    TEXT NOT NULL DEFAULT 'pending'
                               CHECK (translation_status IN ('pending', 'ready', 'failed')),
    counted_words         TEXT,
    created_at            INTEGER NOT NULL CHECK (created_at >= 0),
    CHECK (
        (translation_status = 'ready' AND translated_text IS NOT NULL
            AND length(trim(translated_text)) > 0)
        OR
        (translation_status IN ('pending', 'failed') AND translated_text IS NULL)
    ),
    CHECK (counted_words IS NULL OR (speaker = 'self' AND translation_status = 'ready')),
    CHECK (CASE
        WHEN counted_words IS NULL THEN 1
        WHEN json_valid(counted_words) THEN json_type(counted_words) = 'array'
        ELSE 0
    END)
) STRICT;

CREATE TABLE word_counts (
    language TEXT NOT NULL CHECK (length(trim(language)) > 0),
    word     TEXT NOT NULL CHECK (length(trim(word)) > 0),
    count    INTEGER NOT NULL CHECK (count > 0),
    PRIMARY KEY (language, word)
) STRICT;

CREATE INDEX messages_recent_by_speaker
    ON messages (speaker, created_at DESC, id DESC);

CREATE INDEX messages_pending_word_index
    ON messages (created_at, id)
    WHERE speaker = 'self' AND translation_status = 'ready' AND counted_words IS NULL;

CREATE INDEX word_counts_by_frequency
    ON word_counts (language, count DESC, word);
