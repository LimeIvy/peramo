fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && std::env::var_os("CARGO_FEATURE_WHISPER_CUDA").is_some()
    {
        assert_eq!(std::env::var("CARGO_CFG_TARGET_ENV").as_deref(), Ok("msvc"));
        println!("cargo:rerun-if-env-changed=CUDA_PATH");
        let toolkit = std::path::PathBuf::from(
            std::env::var_os("CUDA_PATH").expect("WhisperのビルドにはCUDA Toolkit 13が必要です"),
        );
        assert!(
            ["bin/x64/cublas64_13.dll", "bin/cublas64_13.dll"]
                .iter()
                .any(|file| toolkit.join(file).is_file()),
            "CUDA_PATHにCUDA Toolkit 13を指定してください"
        );
        println!("cargo:rustc-link-lib=delayimp");
        println!("cargo:rustc-link-arg=/DELAYLOAD:cublas64_13.dll");
    }
    tauri_build::build();
}
