# Peramo

[![Sito ufficiale](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/it) [![Scarica da BOOTH](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![Ultima versione](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · [日本語](README.ja.md) · [简体中文](README.zh.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · **Italiano** · [Русский](README.ru.md)

[![Peramo. Fai clic per guardare la demo](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo è un’applicazione per Windows 11 (64 bit) per tradurre la voce in tempo reale e fare pratica con le lingue. Trascrive l’audio del microfono, lo traduce nella lingua scelta e legge ad alta voce la traduzione. Le frasi salvate possono essere riutilizzate per esercitarsi con pronuncia e vocabolario.

### Funzionalità

- **Conversazione** — Consulta la trascrizione e la traduzione. Puoi nascondere alcune parole tradotte e rivelarle con un clic.
- **Esercizi** — Scegli una frase salvata, ascolta una pronuncia di riferimento e confrontala con una tua registrazione. Puoi aggiungere ai preferiti le frasi che usi più spesso.
- **Clonazione vocale** — Registra un campione di voce e crea un profilo. ZONOS3-Mini usa il profilo per sintetizzare una voce simile a quella registrata.
- **Instradamento audio** — Scegli il microfono e il dispositivo di uscita nelle impostazioni. Per trasmettere la traduzione durante una chiamata, collega l’uscita di Peramo all’ingresso microfono dell’app di chiamata tramite un dispositivo audio virtuale come VB-CABLE.

### Installazione ed elaborazione

1. Scarica il programma di installazione Windows da [BOOTH](https://yuthirime.booth.pm/items/9401791) o [GitHub Releases](https://github.com/LimeIvy/peramo/releases). Se hai scaricato un file ZIP, estrailo prima di procedere.
2. Avvia Peramo e scarica i modelli quando richiesto. La configurazione iniziale richiede Internet e circa 2,8 GB di spazio libero.
3. Scegli il microfono nelle impostazioni e seleziona la lingua di partenza e quella di destinazione nella schermata della conversazione.

Il riconoscimento vocale con Whisper (Small, Medium o Large v3 Turbo), la traduzione con PLaMo 3 Translate 0.8B e la clonazione vocale con ZONOS3-Mini vengono eseguiti sul PC. La clonazione vocale richiede una GPU NVIDIA compatibile e un driver che supporti il runtime CUDA 13.5. È stata testata su una GeForce RTX 4060.

Usa la tua voce o una voce per cui hai ottenuto il consenso alla registrazione, alla sintesi e all’uso. Verifica la traduzione prima di trasmettere informazioni importanti.

### Licenza

Peramo è distribuito con [licenza MIT](../../LICENSE). I modelli e i componenti inclusi sono soggetti alle rispettive licenze. Vedi le [note sui componenti di terze parti](../../THIRD_PARTY_NOTICES.md).

Built with PLaMo
