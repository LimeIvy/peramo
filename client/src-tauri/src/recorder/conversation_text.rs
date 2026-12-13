use super::conversation_audio::Boundary;

#[derive(Default)]
pub(super) struct Hypothesis {
    pub text: String,
    pub token_ends: Vec<(usize, i64)>,
}

#[derive(Default)]
pub(super) struct ConversationText {
    previous: String,
    carry: String,
    committed_prefix: String,
    committed_end: i64,
}

pub(super) struct TextUpdate {
    pub confirmed: Vec<String>,
    pub interim: String,
}

impl ConversationText {
    pub fn update(&mut self, result: Hypothesis, boundary: Option<Boundary>) -> TextUpdate {
        let offset = self.uncommitted_offset(&result);
        let remaining = &result.text[offset..];
        let mut pending = self.carry.clone();
        if pending.ends_with(|c: char| c.is_ascii_alphanumeric())
            && remaining.starts_with(|c: char| c.is_ascii_alphanumeric())
        {
            pending.push(' ');
        }
        let carry_len = pending.len();
        pending.push_str(remaining);
        if remaining.trim().is_empty() && boundary.is_some() && result.text.trim().is_empty() {
            pending = self.previous.clone();
        }

        let mut confirmed = Vec::new();
        let mut consumed = 0;
        for end in sentence_ends(&pending) {
            if boundary.is_none() && !self.previous.starts_with(&pending[..end]) {
                break;
            }
            append_text(&mut confirmed, &pending[consumed..end]);
            consumed = end;
        }

        let rest = &pending[consumed..];
        if boundary == Some(Boundary::Pause) {
            append_text(&mut confirmed, rest);
            self.carry.clear();
        } else if boundary == Some(Boundary::Window) {
            self.carry = rest.to_owned();
        } else if consumed > 0 {
            if consumed >= carry_len {
                self.carry.clear();
                let byte = offset + consumed - carry_len;
                if byte > offset {
                    self.committed_prefix = result.text[..byte].to_owned();
                    self.committed_end = result
                        .token_ends
                        .iter()
                        .find(|(end, _)| *end >= byte)
                        .map_or(self.committed_end, |(_, timestamp)| *timestamp);
                }
            } else {
                self.carry.drain(..consumed);
            }
        }

        if boundary.is_some() {
            self.committed_prefix.clear();
            self.committed_end = 0;
        }
        self.previous = if boundary == Some(Boundary::Pause) {
            String::new()
        } else {
            rest.to_owned()
        };
        TextUpdate {
            confirmed: collapse_repeated_sentences(confirmed),
            interim: self.previous.trim().to_owned(),
        }
    }

    fn uncommitted_offset(&self, result: &Hypothesis) -> usize {
        if result.text.starts_with(&self.committed_prefix) {
            return self.committed_prefix.len();
        }
        // Whisper may revise a published prefix. Use the audio boundary in that case.
        result
            .token_ends
            .iter()
            .take_while(|(_, timestamp)| *timestamp <= self.committed_end)
            .map(|(byte, _)| *byte)
            .last()
            .unwrap_or(0)
    }
}

fn collapse_repeated_sentences(confirmed: Vec<String>) -> Vec<String> {
    if confirmed.len() < 3 {
        return confirmed;
    }
    // A run of identical sentences in one decode can come from a Whisper loop.
    // Keep separate recognition updates and ordinary doubled replies intact.
    confirmed
        .chunk_by(|left, right| left == right)
        .flat_map(|run| if run.len() >= 3 { &run[..1] } else { run })
        .cloned()
        .collect()
}

fn append_text(confirmed: &mut Vec<String>, text: &str) {
    let text = text.trim();
    if text.chars().any(char::is_alphanumeric) {
        confirmed.push(text.to_owned());
    }
}

fn sentence_ends(text: &str) -> Vec<usize> {
    let mut ends = Vec::new();
    let mut characters = text.char_indices().peekable();
    while let Some((offset, mark)) = characters.next() {
        if !matches!(mark, '。' | '！' | '？' | '!' | '?' | '.') {
            continue;
        }
        let mut end = offset + mark.len_utf8();
        while let Some(&(next, character)) = characters.peek() {
            if !matches!(
                character,
                '。' | '！'
                    | '？'
                    | '!'
                    | '?'
                    | '.'
                    | '」'
                    | '』'
                    | '”'
                    | '"'
                    | '’'
                    | '»'
                    | ')'
                    | '）'
            ) {
                break;
            }
            end = next + character.len_utf8();
            characters.next();
        }
        // A period inside a Latin word or number is not a sentence boundary.
        if mark == '.'
            && characters
                .peek()
                .is_some_and(|(_, next)| !next.is_whitespace())
        {
            continue;
        }
        ends.push(end);
    }
    ends
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hypothesis(text: &str) -> Hypothesis {
        Hypothesis {
            text: text.into(),
            token_ends: text
                .char_indices()
                .enumerate()
                .map(|(index, (offset, character))| {
                    (offset + character.len_utf8(), index as i64 + 1)
                })
                .collect(),
        }
    }

    #[test]
    fn a_sentence_needs_two_agreeing_drafts_and_is_not_emitted_again_on_stop() {
        let mut transcript = ConversationText::default();
        let first = transcript.update(hypothesis("明日は、雨です。"), None);
        assert!(first.confirmed.is_empty());
        assert_eq!(first.interim, "明日は、雨です。");
        let second = transcript.update(hypothesis("明日は、雨です。集合は"), None);
        assert_eq!(second.confirmed, ["明日は、雨です。"]);
        assert_eq!(second.interim, "集合は");
        let last = transcript.update(
            hypothesis("明日は、雨です。集合は十時"),
            Some(Boundary::Pause),
        );
        assert_eq!(last.confirmed, ["集合は十時"]);
        assert!(last.interim.is_empty());
    }

    #[test]
    fn a_revised_prefix_does_not_reemit_already_confirmed_audio() {
        let mut transcript = ConversationText::default();
        transcript.update(hypothesis("今日は晴れ。"), None);
        transcript.update(hypothesis("今日は晴れ。続き"), None);
        let update = transcript.update(hypothesis("今日は雨天。続きです"), Some(Boundary::Pause));
        assert_eq!(update.confirmed, ["続きです"]);
    }

    #[test]
    fn a_window_only_break_does_not_send_unpunctuated_text_to_translation() {
        let mut transcript = ConversationText::default();
        let first = transcript.update(hypothesis("Meet me at 3.14"), Some(Boundary::Window));
        assert!(first.confirmed.is_empty());
        assert_eq!(first.interim, "Meet me at 3.14");
        let next = transcript.update(
            hypothesis(" tomorrow. Then call me."),
            Some(Boundary::Pause),
        );
        assert_eq!(
            next.confirmed,
            ["Meet me at 3.14 tomorrow.", "Then call me."]
        );
    }

    #[test]
    fn a_repeated_run_in_one_decode_is_published_once() {
        let mut transcript = ConversationText::default();
        let output = transcript.update(
            hypothesis("やっぱ。やっぱ。やっぱ。やっぱ。続きです。"),
            Some(Boundary::Pause),
        );
        assert_eq!(output.confirmed, ["やっぱ。", "続きです。"]);
    }

    #[test]
    fn a_short_repetition_and_replies_across_pauses_remain_separate() {
        let mut transcript = ConversationText::default();
        let first = transcript.update(hypothesis("はい。はい。"), Some(Boundary::Pause));
        let second = transcript.update(hypothesis("はい。"), Some(Boundary::Pause));
        assert_eq!(first.confirmed, ["はい。", "はい。"]);
        assert_eq!(second.confirmed, ["はい。"]);
    }
}
