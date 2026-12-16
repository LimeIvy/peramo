import { diffChars } from "diff";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

const japaneseScripts = [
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

export const recordingScripts = {
  "ja-JP": japaneseScripts,
  "en-US": [
    "I left a little early this morning and walked past the bakery on my way to the station. The door was open, and the whole street smelled like fresh bread. I went in for a coffee and somehow left with a loaf under my arm. By the time I got home, I had already eaten the end piece.",
    "Last weekend I found an old camera in a box under the stairs. I took it to the park to see if it still worked. Most of the pictures came out a little blurry, but there's one of a dog jumping into a puddle that I really like. I think I'll take the camera out again next weekend.",
  ],
  "zh-CN": [
    "昨天回家的路上，我经过一家小面包店。门开着，刚出炉的面包特别香。我本来只想进去买杯咖啡，最后却抱着一大袋面包走了出来。到家以后，我切了两片，还没来得及坐下就吃完了。下次路过，我得记得带个大一点的袋子。",
    "上个周末下雨，我就在家收拾柜子。翻到一半，发现里面有一本小时候的相册。我给姐姐发了几张照片，她立刻认出那件蓝色雨衣，还记得我们穿着它去踩水坑。结果柜子只收了一半，我们倒是聊了整整一个下午。",
  ],
  "ko-KR": [
    "어제 집에 가는 길에 동네 빵집 앞을 지나갔어. 문이 열려 있어서 갓 구운 빵 냄새가 골목까지 나더라. 커피만 한 잔 사려고 들어갔는데, 나오고 보니 빵도 한 봉지 들고 있었어. 집에 도착하자마자 식탁에 앉아서 따뜻할 때 하나 먼저 먹었지.",
    "주말에 비가 와서 집에 있는 서랍을 정리했어. 그러다 어릴 때 찍은 사진을 몇 장 발견했는데, 그중 하나는 파란 우산을 들고 찍은 사진이었어. 가족한테 보내 줬더니 다들 그날 일을 조금씩 다르게 기억하더라. 덕분에 서랍 정리는 잊고 한참 이야기했어.",
  ],
  "de-DE": [
    "Gestern bin ich auf dem Heimweg noch beim Bäcker vorbeigegangen. Die Tür stand offen und es roch nach frischem Brot. Eigentlich wollte ich nur einen Kaffee holen, aber am Ende hatte ich auch ein ganzes Brot dabei. Zu Hause habe ich gleich eine Scheibe abgeschnitten und sie noch warm gegessen.",
    "Am Sonntag habe ich eine alte Kamera im Schrank gefunden. Ich bin damit in den Park gegangen, um zu sehen, ob sie noch funktioniert. Die meisten Bilder sind unscharf geworden. Aber auf einem sieht man einen Hund, der mitten in eine Pfütze springt. Das Foto gefällt mir richtig gut.",
  ],
  "es-ES": [
    "Ayer, al volver a casa, pasé por delante de la panadería del barrio. Tenían la puerta abierta y olía a pan recién hecho. Entré solo para pedir un café, pero acabé saliendo con una barra de pan. Cuando llegué a casa, me corté un trozo y me lo comí todavía caliente.",
    "El domingo encontré una cámara vieja mientras ordenaba un armario. Me la llevé al parque para ver si todavía funcionaba. Casi todas las fotos salieron un poco borrosas, pero hay una de un perro saltando en un charco que me encanta. Creo que el próximo fin de semana volveré a llevarme la cámara.",
  ],
  "fr-FR": [
    "Hier, en rentrant chez moi, je suis passé devant la boulangerie du quartier. La porte était ouverte et ça sentait le pain chaud jusque dans la rue. Je voulais juste prendre un café, mais je suis reparti avec une baguette sous le bras. En arrivant chez moi, j'en ai mangé un morceau avant même de m'asseoir.",
    "Dimanche, en rangeant un placard, j'ai retrouvé un vieil appareil photo. Je l'ai emporté au parc pour voir s'il marchait encore. La plupart des photos sont un peu floues. Mais il y en a une que j'adore, où on voit un chien sauter dans une flaque d'eau.",
  ],
  "it-IT": [
    "Ieri, tornando a casa, ho fatto una sosta al forno sotto casa. La porta era aperta e per strada si sentiva il profumo del pane appena sfornato. Volevo prendere solo un caffè, ma alla fine ho comprato anche una pagnotta. Appena arrivato a casa ne ho assaggiato un pezzetto, ancora caldo.",
    "Domenica stavo sistemando un armadio e ho trovato una vecchia macchina fotografica. L'ho portata al parco per vedere se funzionava ancora. Quasi tutte le foto sono venute un po' sfocate, ma ce n'è una che mi piace tantissimo. Si vede un cane che salta in una pozzanghera.",
  ],
  "ru-RU": [
    "Вчера по дороге домой мне захотелось зайти в пекарню у дома. Дверь была открыта, и на улице пахло свежим хлебом. Сначала я думал взять только кофе, но в итоге купил ещё и целую буханку. Дома я сразу отрезал кусочек и съел его, пока хлеб был тёплым.",
    "В воскресенье я разбирал шкаф и нашёл старый фотоаппарат. Решил взять его в парк и проверить, работает ли он ещё. Почти все снимки получились немного размытыми. Зато на одном отлично видно, как собака прыгает прямо в лужу. Вот эта фотография мне и понравилась больше всего.",
  ],
} satisfies Record<SpeechLanguageCode, readonly string[]>;

export function pickRecordingScript(language: SpeechLanguageCode) {
  const scripts = recordingScripts[language];
  const [random] = crypto.getRandomValues(new Uint32Array(1));
  return scripts[random % scripts.length];
}

const thresholds = new Map([
  ["whisper-small", 0.30],
  ["whisper-medium", 0.25],
  ["whisper-large-v3-turbo", 0.20],
]);

const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\p{P}\s]/gu, "");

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
