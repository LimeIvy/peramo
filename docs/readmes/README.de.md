# Peramo

[![Offizielle Website](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/de) [![Download auf BOOTH](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![Neueste Version](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · [日本語](README.ja.md) · [简体中文](README.zh.md) · [한국어](README.ko.md) · **Deutsch** · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md)

[![Peramo. Klicken, um die Demo anzusehen](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo ist eine Anwendung für Windows 11 (64 Bit) zur Echtzeit-Sprachübersetzung und zum Sprachenlernen. Sie transkribiert die Mikrofoneingabe, übersetzt sie in die gewählte Sprache und liest die Übersetzung vor. Gespeicherte Äußerungen lassen sich später zum Üben von Aussprache und Wortschatz verwenden.

### Funktionen

- **Gespräch** — Original und Übersetzung anzeigen. Ausgewählte Wörter lassen sich ausblenden und bei Bedarf per Klick einblenden.
- **Üben** — Eine gespeicherte Äußerung auswählen, die Beispielaussprache anhören und mit der eigenen Aufnahme vergleichen. Häufig verwendete Sätze lassen sich als Favoriten speichern.
- **Stimmklonen** — Eine Sprachprobe aufnehmen und als Profil speichern. ZONOS3-Mini erzeugt damit eine Stimme, die der Aufnahme ähnelt.
- **Audioausgabe** — Mikrofon und Ausgabegerät in den Einstellungen auswählen. Für Anrufe lässt sich die Peramo-Ausgabe über ein virtuelles Audiogerät wie VB-CABLE mit dem Mikrofoneingang der Anruf-App verbinden.

### Installation und Betrieb

1. Das Windows-Installationsprogramm von [BOOTH](https://yuthirime.booth.pm/items/9401791) oder [GitHub Releases](https://github.com/LimeIvy/peramo/releases) herunterladen. Ein ZIP-Archiv vor der Installation entpacken.
2. Peramo starten und die Modelle nach Aufforderung herunterladen. Die Ersteinrichtung erfordert Internetzugang und etwa 2,8 GB freien Speicherplatz.
3. In den Einstellungen das Mikrofon auswählen und im Gesprächsfenster die Ausgangs- und Zielsprache festlegen.

Spracherkennung mit Whisper (Small, Medium oder Large v3 Turbo), Übersetzung mit PLaMo 3 Translate 0.8B und Stimmklonen mit ZONOS3-Mini laufen lokal auf dem PC. Für das Stimmklonen sind eine kompatible NVIDIA-GPU und ein Treiber für die CUDA-13.5-Laufzeit erforderlich. Getestet wurde mit einer GeForce RTX 4060.

Verwende deine eigene Stimme oder eine Stimme, deren Inhaber der Aufnahme, Synthese und Nutzung zugestimmt hat. Prüfe wichtige Übersetzungen vor der Weitergabe.

### Lizenz

Peramo steht unter der [MIT-Lizenz](../../LICENSE). Für Modelle und mitgelieferte Komponenten gelten eigene Lizenzen. Siehe [Lizenzhinweise zu Drittkomponenten](../../THIRD_PARTY_NOTICES.md).

Built with PLaMo
