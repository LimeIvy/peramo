import { defineMessages } from "@/common/stores/uiLocaleStore";

export const translationMessages = defineMessages({
  placeholder: ["翻訳結果がここに表示されます", "Translations will appear here", "翻译结果将显示在这里", "번역 결과가 여기에 표시됩니다", "Übersetzungen werden hier angezeigt", "Las traducciones aparecerán aquí", "Les traductions s’afficheront ici", "Le traduzioni appariranno qui", "Здесь появится перевод"],
  failed: ["翻訳に失敗しました", "Translation failed", "翻译失败", "번역하지 못했습니다", "Übersetzung fehlgeschlagen", "No se pudo traducir", "Échec de la traduction", "Traduzione non riuscita", "Не удалось перевести"],
  translating: ["翻訳中…", "Translating…", "正在翻译…", "번역 중…", "Wird übersetzt…", "Traduciendo…", "Traduction en cours…", "Traduzione in corso…", "Перевод…"],
  stopped: ["停止中", "Stopped", "已停止", "중지됨", "Gestoppt", "Detenido", "Arrêté", "Arrestato", "Остановлен"],
  starting: ["起動中…", "Starting…", "正在启动…", "시작 중…", "Wird gestartet…", "Iniciando…", "Démarrage…", "Avvio…", "Запуск…"],
  ready: ["準備完了", "Ready", "就绪", "준비 완료", "Bereit", "Listo", "Prêt", "Pronto", "Готов"],
  error: ["エラー", "Error", "错误", "오류", "Fehler", "Error", "Erreur", "Errore", "Ошибка"],
  startFailed: ["起動失敗", "Startup failed", "启动失败", "시작 실패", "Start fehlgeschlagen", "Error al iniciar", "Échec du démarrage", "Avvio non riuscito", "Ошибка запуска"],
  stopFailed: ["停止失敗", "Couldn’t stop the server", "无法停止服务器", "서버 중지 실패", "Server konnte nicht gestoppt werden", "No se pudo detener el servidor", "Impossible d’arrêter le serveur", "Impossibile arrestare il server", "Не удалось остановить сервер"],
  initFailed: ["初期化失敗", "Initialization failed", "初始化失败", "초기화 실패", "Initialisierung fehlgeschlagen", "Error de inicialización", "Échec de l’initialisation", "Inizializzazione non riuscita", "Ошибка инициализации"],
  timedOut: ["サーバーの準備が完了しませんでした。ログを確認してください。", "The server didn’t start in time. Check the logs.", "服务器未能及时启动。请检查日志。", "서버 시작 시간이 초과되었습니다. 로그를 확인하세요.", "Der Serverstart dauerte zu lange. Bitte prüfen Sie die Protokolle.", "El servidor no se inició a tiempo. Consulta los registros.", "Le serveur n’a pas démarré à temps. Consultez les journaux.", "Il server non si è avviato in tempo. Controlla i registri.", "Сервер не успел запуститься. Проверьте журналы."],
  disconnected: ["翻訳サーバーとの接続が切断されました。", "Lost connection to the translation server.", "与翻译服务器的连接已断开。", "번역 서버와의 연결이 끊어졌습니다.", "Die Verbindung zum Übersetzungsserver wurde getrennt.", "Se perdió la conexión con el servidor de traducción.", "Connexion au serveur de traduction perdue.", "Connessione al server di traduzione interrotta.", "Соединение с сервером перевода потеряно."],
  title: ["翻訳モデル", "Translation models", "翻译模型", "번역 모델", "Übersetzungsmodelle", "Modelos de traducción", "Modèles de traduction", "Modelli di traduzione", "Модели перевода"],
  downloaded: ["ダウンロード済み", "Downloaded", "已下载", "다운로드 완료", "Heruntergeladen", "Descargado", "Téléchargé", "Scaricato", "Загружено"],
  notDownloaded: ["未ダウンロード", "Not downloaded", "未下载", "다운로드 안 됨", "Nicht heruntergeladen", "Sin descargar", "Non téléchargé", "Non scaricato", "Не загружено"],
  active: ["使用中", "In use", "使用中", "사용 중", "In Verwendung", "En uso", "En cours d’utilisation", "In uso", "Используется"],
  download: ["ダウンロード", "Download", "下载", "다운로드", "Herunterladen", "Descargar", "Télécharger", "Scarica", "Скачать"],
  start: ["起動", "Start", "启动", "시작", "Starten", "Iniciar", "Démarrer", "Avvia", "Запустить"],
  stop: ["停止", "Stop", "停止", "중지", "Anhalten", "Detener", "Arrêter", "Arresta", "Остановить"],
  remove: ["削除", "Delete", "删除", "삭제", "Löschen", "Eliminar", "Supprimer", "Elimina", "Удалить"],
});
