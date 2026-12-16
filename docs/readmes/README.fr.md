# Peramo

[![Site officiel](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/fr) [![Télécharger sur BOOTH](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![Dernière version](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · [日本語](README.ja.md) · [简体中文](README.zh.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md) · **Français** · [Italiano](README.it.md) · [Русский](README.ru.md)

[![Peramo. Cliquez pour voir la démonstration](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo est une application Windows 11 (64 bits) de traduction vocale en temps réel et de pratique des langues. Elle transcrit le son du microphone, le traduit dans la langue choisie et lit la traduction à voix haute. Les phrases enregistrées peuvent servir à travailler la prononciation et le vocabulaire.

### Fonctionnalités

- **Conversation** — Consultez la transcription et la traduction. Vous pouvez masquer certains mots traduits et les révéler d’un clic.
- **Exercices** — Sélectionnez une phrase enregistrée, écoutez la prononciation de référence, puis enregistrez et réécoutez votre propre voix pour comparer. Vous pouvez aussi ajouter des phrases aux favoris.
- **Clonage vocal** — Enregistrez un échantillon de voix et créez un profil. ZONOS3-Mini utilise ce profil pour synthétiser une voix proche de celle de l’enregistrement.
- **Routage audio** — Choisissez le microphone et le périphérique de sortie dans les paramètres. Pour envoyer les traductions dans un appel, reliez la sortie de Peramo à l’entrée micro de l’application d’appel via un périphérique virtuel tel que VB-CABLE.

### Installation et traitement

1. Téléchargez le programme d’installation Windows depuis [BOOTH](https://yuthirime.booth.pm/items/9401791) ou [GitHub Releases](https://github.com/LimeIvy/peramo/releases). Si le fichier est une archive ZIP, décompressez-le.
2. Lancez Peramo et téléchargez les modèles lorsque l’application vous le propose. La configuration initiale nécessite une connexion Internet et environ 2,8 Go d’espace libre.
3. Choisissez le microphone dans les paramètres, puis les langues source et cible dans l’écran de conversation.

La reconnaissance vocale avec Whisper (Small, Medium ou Large v3 Turbo), la traduction avec PLaMo 3 Translate 0.8B et le clonage vocal avec ZONOS3-Mini s’exécutent sur le PC. Le clonage vocal nécessite un GPU NVIDIA compatible et un pilote prenant en charge l’environnement d’exécution CUDA 13.5. Il a été testé avec une GeForce RTX 4060.

Utilisez votre propre voix ou une voix dont la personne a autorisé l’enregistrement, la synthèse et l’utilisation. Vérifiez les traductions avant de transmettre une information importante.

### Licence

Peramo est distribué sous [licence MIT](../../LICENSE). Les modèles et composants inclus ont leurs propres licences. Voir les [mentions relatives aux composants tiers](../../THIRD_PARTY_NOTICES.md).

Built with PLaMo
