# Peramo

[![공식 웹사이트](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/ko) [![BOOTH에서 다운로드](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![최신 릴리스](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · [日本語](README.ja.md) · [简体中文](README.zh.md) · **한국어** · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md)

[![Peramo. 클릭하여 데모 보기](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo는 Windows 11(64비트)용 실시간 음성 번역 및 언어 연습 앱입니다. 마이크 입력을 텍스트로 변환하고 선택한 언어로 번역한 뒤 음성으로 읽어 줍니다. 대화가 끝나면 저장한 문장으로 발음과 단어를 연습할 수 있습니다.

### 주요 기능

- **대화** — 원문과 번역을 확인합니다. 번역문에서 일부 단어를 숨기고 필요할 때 눌러 확인할 수 있습니다.
- **학습** — 저장한 문장을 골라 예시 발음을 듣고, 내 발음을 녹음해 비교합니다. 자주 쓰는 문장은 즐겨찾기에 추가할 수 있습니다.
- **음성 복제** — 음성 샘플을 녹음해 프로필로 등록합니다. ZONOS3-Mini가 이 프로필을 사용해 원본과 비슷한 음성을 합성합니다.
- **오디오 연결** — 설정에서 마이크와 출력 장치를 선택합니다. 통화에 번역 음성을 보내려면 VB-CABLE 같은 가상 오디오 장치로 Peramo 출력을 통화 앱의 마이크 입력에 연결합니다.

### 설치 및 실행

1. [BOOTH](https://yuthirime.booth.pm/items/9401791) 또는 [GitHub Releases](https://github.com/LimeIvy/peramo/releases)에서 Windows 설치 파일을 받습니다. ZIP 파일은 먼저 압축을 풉니다.
2. Peramo를 실행하고 안내에 따라 모델을 다운로드합니다. 초기 설정에는 인터넷 연결과 약 2.8 GB의 여유 공간이 필요합니다.
3. 설정에서 마이크를 지정하고 대화 화면에서 원본 언어와 번역할 언어를 선택합니다.

음성 인식에는 Whisper(Small, Medium 또는 Large v3 Turbo), 번역에는 PLaMo 3 Translate 0.8B, 음성 복제에는 ZONOS3-Mini를 사용합니다. 이 처리는 PC에서 실행됩니다. 음성 복제에는 호환 NVIDIA GPU와 CUDA 13.5 런타임 지원 드라이버가 필요하며 GeForce RTX 4060에서 테스트했습니다.

본인 음성이나 등록·합성·사용에 대한 동의를 받은 음성을 사용하세요. 중요한 내용을 전달하기 전에 번역문을 확인하세요.

### 라이선스

Peramo는 [MIT 라이선스](../../LICENSE)로 공개됩니다. 모델과 포함된 구성 요소의 라이선스는 [서드파티 고지](../../THIRD_PARTY_NOTICES.md)에서 확인할 수 있습니다.

Built with PLaMo
