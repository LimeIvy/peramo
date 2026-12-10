import type { StudyPhrase } from "@/features/study/StudyPracticePanel";

function withReadings(language: string, words: readonly [text: string, reading?: string][]) {
  let translatedText = "";
  const spans = words.flatMap(([word, reading]) => {
    const start = translatedText.length;
    translatedText += word;
    return reading ? [{ start, end: translatedText.length, reading }] : [];
  });
  return { translatedText, readings: { language, spans } };
}

export const koreanPhrase: StudyPhrase = {
  id: "30",
  sourceText: "また一緒にご飯に行こうね。",
  sourceLanguage: "ja-JP",
  targetLanguage: "ko-KR",
  ...withReadings("ja", [
    ["다음에", "タウメ"], [" "], ["또", "ト"], [" "], ["같이", "カチ"], [" "],
    ["밥", "パプ"], [" "], ["먹으러", "モグロ"], [" "], ["가자", "カジャ"], ["."],
  ]),
};

export const chinesePhrase: StudyPhrase = {
  id: "29",
  sourceText: "この前教えてくれたお店に行ってきたよ。料理もおいしかったし、お店の人も親切だったから、今度は一緒に行けたらうれしいな。",
  sourceLanguage: "ja-JP",
  targetLanguage: "zh-CN",
  ...withReadings("zh-Latn", [
    ["我", "wǒ"], ["去", "qù"], ["了", "le"], ["你", "nǐ"], ["上次", "shàng cì"],
    ["推荐", "tuījiàn"], ["的", "de"], ["那", "nà"], ["家", "jiā"], ["店", "diàn"], ["。"],
    ["菜", "cài"], ["很", "hěn"], ["好吃", "hǎochī"], ["，"], ["店里", "diàn lǐ"],
    ["的", "de"], ["人", "rén"], ["也", "yě"], ["很", "hěn"], ["热情", "rèqíng"], ["。"],
    ["下次", "xià cì"], ["能", "néng"], ["一起", "yìqǐ"], ["去", "qù"], ["的话", "de huà"],
    ["就", "jiù"], ["太", "tài"], ["好", "hǎo"], ["了", "le"], ["。"],
  ]),
};

export const japanesePhrase: StudyPhrase = {
  id: "1",
  sourceText: "오늘은 얘기할 수 있어서 좋았어.",
  sourceLanguage: "ko-KR",
  targetLanguage: "ja-JP",
  ...withReadings("ja", [["今日", "きょう"], ["は"], ["話せて", "はなせて"], ["よかったよ。"]]),
};
