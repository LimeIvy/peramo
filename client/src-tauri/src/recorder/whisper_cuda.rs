use std::{
    os::windows::ffi::OsStrExt,
    path::{Path, PathBuf},
    sync::OnceLock,
};
use windows_sys::Win32::System::LibraryLoader::{
    LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR, LOAD_LIBRARY_SEARCH_SYSTEM32, LoadLibraryExW,
};

static RUNTIME_DIRECTORY: OnceLock<PathBuf> = OnceLock::new();
static CUBLAS_LOADED: OnceLock<()> = OnceLock::new();

pub(crate) fn set_runtime_directory(directory: PathBuf) {
    let _ = RUNTIME_DIRECTORY.set(directory);
}

pub(super) fn runtime_available() -> bool {
    if CUBLAS_LOADED.get().is_some() {
        return true;
    }
    let toolkit = std::env::var_os("CUDA_PATH").map(PathBuf::from);
    let loaded = RUNTIME_DIRECTORY.get().is_some_and(|dir| load_cublas(dir))
        || toolkit
            .is_some_and(|dir| load_cublas(&dir.join("bin/x64")) || load_cublas(&dir.join("bin")));
    if loaded {
        let _ = CUBLAS_LOADED.set(());
    }
    loaded
}

fn load_cublas(directory: &Path) -> bool {
    let dll = directory.join("cublas64_13.dll");
    if !dll.is_absolute() || !dll.is_file() {
        return false;
    }
    let wide: Vec<u16> = dll.as_os_str().encode_wide().chain(Some(0)).collect();
    // Keep the module loaded so MSVC's delay-load helper can resolve it by name.
    let module = unsafe {
        LoadLibraryExW(
            wide.as_ptr(),
            std::ptr::null_mut(),
            LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32,
        )
    };
    !module.is_null()
}
