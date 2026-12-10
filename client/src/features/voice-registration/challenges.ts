import { diffChars } from "diff";

const scripts = [
  "あー、そういえばさ、昨日ちょっとおもろいことあったんだよね。帰りにコンビニに寄ったら、店員さんに傘を渡されてさ。最初は何のことか全然わかんなくて。でも、よく見たら朝ここに置き忘れたやつだったんだよ。自分の傘なのに、先に気づいてもらっちゃった。",
  "この前さ、久しぶりに友達と朝ごはんを食べに行ったんだ。早起きするのめんどくさいなって思ってたんだけど、お店の前を通ったら焼きたてのパンの匂いがしてさ。結局、帰りにも同じパンを買っちゃった。次の休みも行こうかな。",
  "うちに小さい観葉植物があるんだけど、ずっと同じところに置いてたんだよね。試しに窓の近くに移したら、数日で新しい葉が出てきてさ。そんなに光が欲しかったのかって、ちょっと申し訳なくなった。今は朝起きると、つい様子を見に行っちゃう。",
  "昨日、駅まで歩いてたら、道の向こうからずっと手を振ってる人がいてさ。知り合いかなと思って、こっちも手を振ったんだけど、後ろを見たら別の人がいたんだよね。恥ずかしいから、そのまま髪を直すふりをした。たぶん、余計に目立ってたと思う。",
  "たまにさ、何も予定を入れない休日が欲しくなるんだよね。この前は昼までのんびりして、夕方になってから近所を散歩したんだ。そしたら、いつも通る道に小さな花屋があるのに初めて気づいてさ。急がないと、見えるものもちょっと違うんだなって思った。",
  "こないだ家でカレーを作ったんだけど、味見したらなんか物足りなくてさ。少しずつ塩を足してたら、気づいたときには結構しょっぱくなってたんだよね。慌てて水を入れたら今度は量が増えちゃって。冷蔵庫を開けるたびに、またカレーと目が合うんだ。",
  "そうだ、先週見た映画が思ったよりよかったんだよ。最初は途中で眠くなるかなと思ってたんだけど、気づいたらずっと画面を見ててさ。終わってからもすぐには立ち上がれなかった。帰り道でどの場面がよかったか考えてたら、乗るはずの電車を逃しちゃった。",
  "この前、昔の写真を整理してたら、子どもの頃に使ってた青い傘が写ってたんだ。当時はあの傘が好きで、雨でも外に出るのが楽しみだったんだよね。今は雨だとつい家にいたくなるけどさ。写真を見てたら、久しぶりに雨の音を聞きながら歩きたくなった。",
  "あのさ、この間バスを待ってたら、隣の人が時刻表を見ながら、今日は日曜だったよねって言うんだ。そこで初めて、平日の時刻をずっと見てたことに気づいてさ。二人で笑ったあと、近くの店で温かいお茶を買った。待ち時間も、なんか悪くなかったな。",
  "最近、寝る前に少しだけ本を読むようにしてるんだ。最初は三ページくらいで眠くなると思ってたんだけど、この前は続きが気になって止まらなくてさ。時計を見たら、もう夜中の二時だった。今度から、面白そうなところの手前で閉じることにするよ。",
];

export function pickRecordingScript() {
  const [random] = crypto.getRandomValues(new Uint32Array(1));
  return scripts[random % scripts.length];
}

const thresholds = new Map([
  ["whisper-small", 0.30],
  ["whisper-medium", 0.25],
  ["whisper-large-v3-turbo", 0.20],
]);

const normalize = (text: string) => text.normalize("NFKC").replace(/[\p{P}\s]/gu, "");

export function verifyTranscript(expected: string, actual: string, modelId: string) {
  const source = normalize(expected);
  const target = normalize(actual);
  const threshold = thresholds.get(modelId);
  if (!source || !target || threshold === undefined) return false;

  const difference = diffChars(source, target)
    .filter((part) => part.added || part.removed)
    .reduce((sum, part) => sum + part.count, 0);
  return difference / Array.from(source).length < threshold;
}
