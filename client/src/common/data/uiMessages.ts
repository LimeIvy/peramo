import { defineMessages, useUiLocaleStore } from "@/common/stores/uiLocaleStore";

// ja, en, zh, ko, de, es, fr, it, ru
export const uiMessages = defineMessages({
  chat: ["会話", "Chat", "对话", "대화", "Chat", "Chat", "Discussion", "Chat", "Чат"],
  study: ["学習", "Study", "学习", "학습", "Lernen", "Estudio", "Étude", "Studio", "Учёба"],
  voices: ["声を生成", "Voices", "声音", "음성", "Stimmen", "Voces", "Voix", "Voci", "Голоса"],
  settings: ["設定", "Settings", "设置", "설정", "Einstellungen", "Ajustes", "Réglages", "Impostazioni", "Настройки"],
  nav: ["メインナビゲーション", "Main navigation", "主导航", "기본 탐색", "Hauptnavigation", "Navegación principal", "Navigation principale", "Navigazione principale", "Основная навигация"],
  language: ["言語", "Language", "语言", "언어", "Sprache", "Idioma", "Langue", "Lingua", "Язык"],
  selectLanguage: ["言語を選択", "Select language", "选择语言", "언어 선택", "Sprache wählen", "Elegir idioma", "Choisir la langue", "Scegli la lingua", "Выберите язык"],
  mic: ["マイク", "Microphone", "麦克风", "마이크", "Mikrofon", "Micrófono", "Microphone", "Microfono", "Микрофон"],
  selectMic: ["マイクを選択", "Select microphone", "选择麦克风", "마이크 선택", "Mikrofon wählen", "Elegir micrófono", "Choisir le microphone", "Scegli il microfono", "Выберите микрофон"],
  startRecording: ["録音開始", "Start recording", "开始录音", "녹음 시작", "Aufnahme starten", "Iniciar grabación", "Démarrer l’enregistrement", "Avvia registrazione", "Начать запись"],
  stopRecording: ["録音停止", "Stop recording", "停止录音", "녹음 중지", "Aufnahme stoppen", "Detener grabación", "Arrêter l’enregistrement", "Interrompi registrazione", "Остановить запись"],
  close: ["閉じる", "Close", "关闭", "닫기", "Schließen", "Cerrar", "Fermer", "Chiudi", "Закрыть"],
  play: ["音声を再生", "Play audio", "播放音频", "음성 재생", "Audio abspielen", "Reproducir audio", "Lire l’audio", "Riproduci audio", "Воспроизвести"],
  cancelQueued: ["再生待ちをキャンセル", "Cancel queued playback", "取消排队播放", "재생 대기 취소", "Aus Warteschlange entfernen", "Quitar de la cola", "Retirer de la file d’attente", "Rimuovi dalla coda", "Убрать из очереди"],
  queued: ["再生待ち", "Queued", "等待播放", "재생 대기 중", "Vorgemerkt", "En cola", "En attente", "In coda", "В очереди"],
  cancelGeneration: ["音声生成をキャンセル", "Cancel speech generation", "取消语音生成", "음성 생성 취소", "Spracherzeugung abbrechen", "Cancelar generación de voz", "Annuler la synthèse vocale", "Annulla sintesi vocale", "Отменить синтез речи"],
  generating: ["生成中… キャンセル", "Generating… Cancel", "生成中… 取消", "생성 중… 취소", "Erstellen… Abbrechen", "Generando… Cancelar", "Synthèse… Annuler", "Generazione… Annulla", "Синтез… Отменить"],
  stopPlayback: ["再生を停止", "Stop playback", "停止播放", "재생 중지", "Wiedergabe stoppen", "Detener reproducción", "Arrêter la lecture", "Interrompi riproduzione", "Остановить воспроизведение"],
  stop: ["停止", "Stop", "停止", "중지", "Stopp", "Detener", "Arrêter", "Ferma", "Стоп"],
  progress: ["進捗", "Progress", "进度", "진행 상황", "Fortschritt", "Progreso", "Progression", "Avanzamento", "Ход выполнения"],
  step: ["ステップ", "Step", "步骤", "단계", "Schritt", "Paso", "Étape", "Passaggio", "Шаг"],
  done: ["完了", "Completed", "已完成", "완료", "Fertig", "Completado", "Terminé", "Completato", "Готово"],
  active: ["進行中", "In progress", "进行中", "진행 중", "In Bearbeitung", "En curso", "En cours", "In corso", "В процессе"],
  translation: ["翻訳モデル", "Translation model", "翻译模型", "번역 모델", "Übersetzungsmodell", "Modelo de traducción", "Modèle de traduction", "Modello di traduzione", "Модель перевода"],
  preparing: ["{models}を準備中…", "Preparing {models}…", "正在准备{models}…", "{models} 준비 중…", "Vorbereitung läuft … {models}", "Preparando {models}…", "Préparation en cours… {models}", "Preparazione in corso… {models}", "Подготовка… {models}"],
  translationFailed: ["翻訳モデルを準備できませんでした。", "Could not prepare the translation model.", "无法准备翻译模型。", "번역 모델을 준비할 수 없습니다.", "Das Übersetzungsmodell konnte nicht geladen werden.", "No se pudo preparar el modelo de traducción.", "Impossible de préparer le modèle de traduction.", "Impossibile preparare il modello di traduzione.", "Не удалось подготовить модель перевода."],
  whisperFailed: ["Whisperを準備できませんでした。", "Could not prepare Whisper.", "无法准备 Whisper。", "Whisper를 준비할 수 없습니다.", "Whisper konnte nicht geladen werden.", "No se pudo preparar Whisper.", "Impossible de préparer Whisper.", "Impossibile preparare Whisper.", "Не удалось подготовить Whisper."],
  connectionFailed: ["翻訳サーバーに接続できませんでした。", "Could not connect to the translation server.", "无法连接到翻译服务器。", "번역 서버에 연결할 수 없습니다.", "Der Übersetzungsserver ist nicht erreichbar.", "No se pudo conectar al servidor de traducción.", "Connexion au serveur de traduction impossible.", "Impossibile connettersi al server di traduzione.", "Не удалось подключиться к серверу перевода."],
  retry: ["再試行", "Retry", "重试", "다시 시도", "Erneut versuchen", "Reintentar", "Réessayer", "Riprova", "Повторить"],
  desktop: ["デスクトップアプリからご利用ください。", "Please use the desktop app.", "请使用桌面应用。", "데스크톱 앱을 이용해 주세요.", "Bitte verwende die Desktop-App.", "Usa la aplicación de escritorio.", "Utilisez l’application de bureau.", "Usa l’app desktop.", "Используйте приложение для компьютера."],
  empty: ["翻訳結果がここに表示されます", "Translations will appear here", "翻译结果将在此显示", "번역 결과가 여기에 표시됩니다", "Hier erscheinen die Übersetzungen", "Aquí aparecerán las traducciones", "Les traductions s’afficheront ici", "Le traduzioni appariranno qui", "Здесь появятся переводы"],
  translating: ["翻訳中…", "Translating…", "翻译中…", "번역 중…", "Übersetzung läuft…", "Traduciendo…", "Traduction…", "Traduzione…", "Перевод…"],
});

export function useUiMessages() {
  return useUiLocaleStore((state) => uiMessages[state.locale]);
}
