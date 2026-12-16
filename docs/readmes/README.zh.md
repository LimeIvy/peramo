# Peramo

[![官方网站](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/zh) [![从 BOOTH 下载](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![最新版本](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · [日本語](README.ja.md) · **简体中文** · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md)

[![Peramo. 点击观看演示](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo 是一款适用于 Windows 11（64 位）的实时语音翻译和语言练习应用。它将麦克风输入转写为文本，翻译为所选语言，并朗读译文。通话后可以用保存的句子练习发音和词汇。

### 主要功能

- **对话** — 查看原文和译文，隐藏译文中的部分单词，并在需要时点击查看答案。
- **练习** — 选择保存的句子，听示范发音，录下自己的发音并回听比较，也可以收藏常用句子。
- **声音克隆** — 录制样本并保存为声音配置。ZONOS3-Mini 根据该配置生成与原声相似的语音。
- **音频路由** — 在设置中选择麦克风和输出设备。要让通话对方听到译文，可用 VB-CABLE 等虚拟音频设备将 Peramo 的输出接入通话应用的麦克风输入。

### 安装与运行

1. 从 [BOOTH](https://yuthirime.booth.pm/items/9401791) 或 [GitHub Releases](https://github.com/LimeIvy/peramo/releases) 获取 Windows 安装程序。如果下载的是 ZIP，请先解压。
2. 启动 Peramo 并按提示下载模型。首次配置需要联网和约 2.8 GB 的可用空间。
3. 在设置中选择麦克风，然后在对话界面选择源语言和目标语言。

语音识别使用 Whisper（Small、Medium 或 Large v3 Turbo），翻译使用 PLaMo 3 Translate 0.8B，声音克隆使用 ZONOS3-Mini。以上处理在本机运行。声音克隆需要兼容的 NVIDIA GPU 及支持 CUDA 13.5 运行时的驱动，已在 GeForce RTX 4060 上测试。

请使用自己的声音，或获得本人对录制、合成及使用的许可。传达重要信息前，请核对译文。

### 许可证

Peramo 采用 [MIT 许可证](../../LICENSE)。模型和随附组件各自适用其许可证，详见[第三方声明](../../THIRD_PARTY_NOTICES.md)。

Built with PLaMo
