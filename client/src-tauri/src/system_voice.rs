use tauri::ipc::Response;

#[tauri::command]
pub(crate) async fn synthesize_system_voice(
    text: String,
    language: Option<String>,
) -> Result<Response, String> {
    if text.trim().is_empty() {
        return Err("Empty speech text".to_owned());
    }
    tauri::async_runtime::spawn_blocking(move || synthesize(&text, language.as_deref()))
        .await
        .map_err(|error| error.to_string())?
        .map(Response::new)
}

#[cfg(windows)]
fn synthesize(text: &str, language: Option<&str>) -> Result<Vec<u8>, String> {
    sapi::synthesize(text, language)
}

#[cfg(not(windows))]
fn synthesize(_text: &str, _language: Option<&str>) -> Result<Vec<u8>, String> {
    Err("System voice is unavailable on this platform".to_owned())
}

#[cfg(windows)]
mod sapi {
    use windows::{
        Win32::{
            Foundation::HGLOBAL,
            Globalization::LocaleNameToLCID,
            Media::{
                Audio::WAVEFORMATEX,
                Speech::{
                    ISpObjectTokenCategory, ISpStream, ISpVoice, SPCAT_VOICES, SPF_IS_NOT_XML,
                    SpObjectTokenCategory, SpStream, SpVoice,
                },
            },
            System::Com::{
                CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx,
                CoUninitialize, STREAM_SEEK_END, STREAM_SEEK_SET,
                StructuredStorage::CreateStreamOnHGlobal,
            },
        },
        core::{GUID, HSTRING, PCWSTR},
    };

    // SPDFID_WaveFormatEx is declared by the SAPI SDK.
    const WAVE_FORMAT_ID: GUID = GUID::from_u128(0xc31adbae_527f_4ff5_a230_f62bb61ff70c);
    const SAMPLE_RATE: u32 = 22_050;
    const BYTES_PER_SAMPLE: u16 = 2;

    struct ComApartment;

    impl Drop for ComApartment {
        fn drop(&mut self) {
            // The guard exists only after successful initialization on this thread.
            unsafe { CoUninitialize() };
        }
    }

    pub(super) fn synthesize(text: &str, language: Option<&str>) -> Result<Vec<u8>, String> {
        // All COM objects stay on this blocking thread and are dropped before the guard.
        unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }
            .ok()
            .map_err(|error| error.to_string())?;
        let _apartment = ComApartment;

        let pcm = synthesize_pcm(text, language).map_err(|error| error.to_string())?;
        let length = u32::try_from(pcm.len()).map_err(|_| "System voice audio is too large")?;
        let riff_length = length
            .checked_add(36)
            .ok_or("System voice audio is too large")?;
        let mut wave = Vec::with_capacity(44 + pcm.len());
        wave.extend_from_slice(b"RIFF");
        wave.extend_from_slice(&riff_length.to_le_bytes());
        wave.extend_from_slice(b"WAVEfmt ");
        wave.extend_from_slice(&16_u32.to_le_bytes());
        wave.extend_from_slice(&1_u16.to_le_bytes()); // PCM
        wave.extend_from_slice(&1_u16.to_le_bytes()); // Mono
        wave.extend_from_slice(&SAMPLE_RATE.to_le_bytes());
        wave.extend_from_slice(&(SAMPLE_RATE * u32::from(BYTES_PER_SAMPLE)).to_le_bytes());
        wave.extend_from_slice(&BYTES_PER_SAMPLE.to_le_bytes());
        wave.extend_from_slice(&(BYTES_PER_SAMPLE * 8).to_le_bytes());
        wave.extend_from_slice(b"data");
        wave.extend_from_slice(&length.to_le_bytes());
        wave.extend_from_slice(&pcm);
        Ok(wave)
    }

    fn synthesize_pcm(text: &str, language: Option<&str>) -> windows::core::Result<Vec<u8>> {
        let format = WAVEFORMATEX {
            wFormatTag: 1,
            nChannels: 1,
            nSamplesPerSec: SAMPLE_RATE,
            nAvgBytesPerSec: SAMPLE_RATE * u32::from(BYTES_PER_SAMPLE),
            nBlockAlign: BYTES_PER_SAMPLE,
            wBitsPerSample: BYTES_PER_SAMPLE * 8,
            cbSize: 0,
        };
        // The memory stream owns its allocation. Synchronous Speak finishes before we read it.
        unsafe {
            let voice: ISpVoice = CoCreateInstance(&SpVoice, None, CLSCTX_INPROC_SERVER)?;
            if let Some(language) = language {
                select_voice(&voice, language);
            }
            let buffer = CreateStreamOnHGlobal(HGLOBAL::default(), true)?;
            let stream: ISpStream = CoCreateInstance(&SpStream, None, CLSCTX_INPROC_SERVER)?;
            stream.SetBaseStream(&buffer, &WAVE_FORMAT_ID, &format)?;
            voice.SetOutput(&stream, false)?;
            voice.Speak(&HSTRING::from(text), SPF_IS_NOT_XML.0 as u32, None)?;

            let mut size = 0;
            buffer.Seek(0, STREAM_SEEK_END, Some(&mut size))?;
            let length = u32::try_from(size).map_err(|_| {
                windows::core::Error::from_hresult(windows::Win32::Foundation::E_OUTOFMEMORY)
            })?;
            if length == 0 {
                return Err(windows::core::Error::from_hresult(
                    windows::Win32::Foundation::E_FAIL,
                ));
            }
            buffer.Seek(0, STREAM_SEEK_SET, None)?;
            let mut pcm = vec![0; length as usize];
            let mut read = 0;
            buffer
                .Read(pcm.as_mut_ptr().cast(), length, Some(&mut read))
                .ok()?;
            if read != length {
                return Err(windows::core::Error::from_hresult(
                    windows::Win32::Foundation::E_FAIL,
                ));
            }
            Ok(pcm)
        }
    }

    fn select_voice(voice: &ISpVoice, language: &str) {
        // Keep the Windows default if this locale has no installed SAPI voice.
        unsafe {
            let locale = LocaleNameToLCID(&HSTRING::from(language), 0);
            if locale == 0 {
                return;
            }
            let Ok(category) = CoCreateInstance::<_, ISpObjectTokenCategory>(
                &SpObjectTokenCategory,
                None,
                CLSCTX_INPROC_SERVER,
            ) else {
                return;
            };
            if category.SetId(SPCAT_VOICES, false).is_err() {
                return;
            }
            let filter = HSTRING::from(format!("Language={locale:X}"));
            if let Ok(token) = category
                .EnumTokens(&filter, PCWSTR::null())
                .and_then(|tokens| tokens.Item(0))
            {
                let _ = voice.SetVoice(&token);
            }
        }
    }
}

#[cfg(all(test, windows))]
#[test]
fn windows_system_voice_generates_pcm_wave() {
    let wave = synthesize("This is a system voice test.", Some("en-US")).unwrap();
    assert_eq!(&wave[..4], b"RIFF");
    assert_eq!(&wave[8..12], b"WAVE");
    assert_eq!(&wave[36..40], b"data");
    assert_eq!(
        u32::from_le_bytes(wave[40..44].try_into().unwrap()) as usize,
        wave.len() - 44
    );
    assert!(wave[44..].iter().any(|&byte| byte != 0));
}
