# Peramo

[![Sitio oficial](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/es) [![Descargar en BOOTH](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![Última versión](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · [日本語](README.ja.md) · [简体中文](README.zh.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · **Español** · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md)

[![Peramo. Haz clic para ver la demostración](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo es una aplicación para Windows 11 (64 bits) que traduce voz en tiempo real y permite practicar idiomas. Transcribe la entrada del micrófono, la traduce al idioma elegido y lee el resultado en voz alta. Las frases guardadas se pueden reutilizar para practicar pronunciación y vocabulario.

### Funciones

- **Conversación** — Consulta la transcripción y la traducción. Puedes ocultar algunas palabras del texto traducido y revelarlas al pulsar sobre ellas.
- **Práctica** — Elige una frase guardada, escucha una pronunciación de referencia y compárala con tu propia grabación. Puedes marcar las frases frecuentes como favoritas.
- **Clonación de voz** — Graba una muestra y guárdala como perfil. ZONOS3-Mini usa ese perfil para sintetizar una voz similar a la original.
- **Enrutamiento de audio** — Selecciona el micrófono y el dispositivo de salida en los ajustes. Para enviar la traducción a una llamada, conecta la salida de Peramo a la entrada de micrófono de la aplicación mediante un dispositivo virtual como VB-CABLE.

### Instalación y procesamiento

1. Descarga el instalador de Windows desde [BOOTH](https://yuthirime.booth.pm/items/9401791) o [GitHub Releases](https://github.com/LimeIvy/peramo/releases). Si descargaste un ZIP, descomprímelo primero.
2. Abre Peramo y descarga los modelos cuando se te indique. La configuración inicial requiere conexión a Internet y unos 2,8 GB de espacio libre.
3. Selecciona el micrófono en los ajustes y los idiomas de origen y destino en la pantalla de conversación.

El reconocimiento con Whisper (Small, Medium o Large v3 Turbo), la traducción con PLaMo 3 Translate 0.8B y la clonación de voz con ZONOS3-Mini se ejecutan en el PC. La clonación de voz requiere una GPU NVIDIA compatible y un controlador que admita el entorno de ejecución de CUDA 13.5. Se probó con una GeForce RTX 4060.

Utiliza tu voz o una voz cuyo titular haya autorizado su grabación, síntesis y uso. Revisa la traducción antes de comunicar información importante.

### Licencia

Peramo se distribuye bajo la [licencia MIT](../../LICENSE). Los modelos y componentes incluidos tienen sus propias licencias. Consulta los [avisos de terceros](../../THIRD_PARTY_NOTICES.md).

Built with PLaMo
