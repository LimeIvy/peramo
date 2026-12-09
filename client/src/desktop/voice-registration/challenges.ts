import { diffChars } from "diff";

const words = {
  past: ["昨日", "先週", "今朝", "先月", "この前"],
  future: ["明日", "来週", "次の休日", "今度の日曜日"],
  since: ["先月", "去年", "先週", "春休み"],
  person: ["友達", "家族", "兄弟", "先輩", "知り合い"],
  place: ["公園", "駅前", "海辺", "近所の広場"],
  shop: ["商店街のお店", "駅前のお店", "百貨店", "雑貨屋"],
  restaurant: ["食堂", "レストラン", "駅前のお店", "近所のお店"],
  dish: ["カレー", "うどん", "ラーメン", "パスタ"],
  drink: ["紅茶", "コーヒー", "牛乳", "ココア"],
  gift: ["花束", "お菓子", "手紙", "本", "写真"],
  product: ["時計", "帽子", "かばん", "靴", "手袋"],
  belonging: ["財布", "傘", "鍵", "手帳", "定期券"],
  hobby: ["ダンス", "写真撮影", "スケッチ", "歌の練習"],
  action: ["本を読む", "絵を描く", "音楽を聴く", "景色を眺める"],
  weather: ["大雨", "強風", "急な雨", "強い日差し"],
  appliance: ["パソコン", "扇風機", "テレビ", "電気スタンド"],
  period: ["三日", "一週間", "一か月", "二週間"],
  reason: ["仕事の都合", "引っ越し", "学校の予定", "家の用事"],
  music: ["ジャズ", "クラシック", "ポップス", "昔の歌"],
  topic: ["映画", "旅行", "音楽", "ゲーム", "動物"],
};

const templates = {
  喜: [
    "[past]、[person]から[gift]をもらって嬉しかったです。",
    "[past]に[place]で久しぶりに[person]に会えました。",
    "[past]、ずっと欲しかった[product]を[shop]で買えました。",
    "[person]が作ってくれた[dish]を、[past]おいしくいただきました。",
    "[since]から続けていた[hobby]を[person]に褒めてもらいました。",
  ],
  怒: [
    "[past]、[place]で[belonging]をなくして困りました。",
    "[past]に[shop]へ行ったのに、[product]が売り切れていました。",
    "[past]は[place]でずっと[person]を待っていたのに、来ませんでした。",
    "せっかく[person]と[place]に行ったのに、[weather]で大変でした。",
    "[past]、[person]と使っていた[appliance]が急に動かなくなりました。",
  ],
  哀: [
    "[future]に[person]と[place]へ行く予定でしたが、行けなくなりました。",
    "[past]、大切にしていた[belonging]を[place]に忘れてしまいました。",
    "[person]と[place]で過ごせるのも、あと[period]だけですね。",
    "[past]に[restaurant]で楽しみにしていた[dish]が食べられませんでした。",
    "[since]から楽しんでいた[hobby]も、[reason]で続けられなくなりました。",
  ],
  楽: [
    "[past]は[person]と[place]でゆっくり過ごしました。",
    "[place]で[drink]を飲みながら[action]のが好きです。",
    "[past]は[person]と一緒に[hobby]を楽しみました。",
    "[past]に[place]を散歩しながら[music]を聴いていました。",
    "[person]と[dish]を食べながら[topic]について話すのは楽しいですね。",
  ],
  疑問: [
    "[future]に[place]で[person]と待ち合わせするのはどうですか？",
    "[restaurant]で[dish]を食べるなら、[drink]も一緒に頼みますか？",
    "[future]に[person]と一緒に[hobby]を楽しむのはどうですか？",
    "[shop]で[product]を買ったら、[place]に持っていきますか？",
    "[future]は[place]で[action]のも良いと思いませんか？",
  ],
};

export type ChallengeGenre = keyof typeof templates;

function choose<T>(choices: readonly T[]): T {
  const [random] = crypto.getRandomValues(new Uint32Array(1));
  return choices[random % choices.length];
}

export function generateChallenge(previous: ChallengeGenre | null) {
  const genres = Object.keys(templates) as ChallengeGenre[];
  const genre = choose(genres.filter((candidate) => candidate !== previous));
  const template = choose(templates[genre]);
  return {
    genre,
    text: template.replace(/\[(\w+)\]/g, (_, key: keyof typeof words) => choose(words[key])),
  };
}

const thresholds = new Map([
  ["whisper-small", 0.30],
  ["whisper-medium", 0.25],
  ["whisper-large-v2", 0.20],
]);

const normalize = (text: string) => text.normalize("NFKC").replace(/[\p{P}\s]/gu, "");

export function verifyTranscript(expected: string, actual: string, modelId: string, responseTimeMs: number) {
  const source = normalize(expected);
  const target = normalize(actual);
  const threshold = thresholds.get(modelId);
  if (!source || !target || threshold === undefined ||
      !Number.isFinite(responseTimeMs) || responseTimeMs < 0 || responseTimeMs > 5000) {
    return false;
  }
  const difference = diffChars(source, target)
    .filter((part) => part.added || part.removed)
    .reduce((sum, part) => sum + part.count, 0);
  return difference / Array.from(source).length < threshold;
}
