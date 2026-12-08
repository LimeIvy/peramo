use std::{
    env,
    ffi::{OsStr, OsString},
    fs::File,
    io,
    marker::PhantomData,
    mem::{size_of, size_of_val},
    os::windows::{
        ffi::OsStrExt,
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::ExitStatusExt,
    },
    process::{Command, ExitStatus},
    ptr::{null, null_mut},
};

use windows_sys::Win32::{
    Foundation::{HANDLE_FLAG_INHERIT, SetHandleInformation, WAIT_OBJECT_0, WAIT_TIMEOUT},
    System::{
        JobObjects::{
            CreateJobObjectW, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
            JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JobObjectExtendedLimitInformation,
            SetInformationJobObject, TerminateJobObject,
        },
        Threading::{
            CREATE_NO_WINDOW, CREATE_UNICODE_ENVIRONMENT, CreateProcessW,
            DeleteProcThreadAttributeList, EXTENDED_STARTUPINFO_PRESENT, GetExitCodeProcess,
            INFINITE, InitializeProcThreadAttributeList, LPPROC_THREAD_ATTRIBUTE_LIST,
            PROC_THREAD_ATTRIBUTE_HANDLE_LIST, PROC_THREAD_ATTRIBUTE_JOB_LIST, PROCESS_INFORMATION,
            STARTF_USESTDHANDLES, STARTUPINFOEXW, UpdateProcThreadAttribute, WaitForSingleObject,
        },
    },
};

pub(super) struct JobChild {
    process: OwnedHandle,
    job: OwnedHandle,
}

impl JobChild {
    pub(super) fn spawn(command: &Command, log: File) -> io::Result<Self> {
        // SECURITY_ATTRIBUTES を渡さないため、子はJobのハンドルを継承しない。
        let job = unsafe { CreateJobObjectW(null(), null()) };
        if job.is_null() {
            return Err(io::Error::last_os_error());
        }
        let job = unsafe { OwnedHandle::from_raw_handle(job) };

        let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        check(unsafe {
            SetInformationJobObject(
                job.as_raw_handle(),
                JobObjectExtendedLimitInformation,
                (&raw const limits).cast(),
                size_of_val(&limits) as u32,
            )
        })?;

        let input = File::open("NUL")?;
        let inherited_handles = [input.as_raw_handle(), log.as_raw_handle()];
        for handle in inherited_handles {
            check(unsafe {
                SetHandleInformation(handle, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT)
            })?;
        }

        let jobs = [job.as_raw_handle()];
        let mut attributes = AttributeList::new(2)?;
        attributes.add(PROC_THREAD_ATTRIBUTE_JOB_LIST, &jobs)?;
        attributes.add(PROC_THREAD_ATTRIBUTE_HANDLE_LIST, &inherited_handles)?;

        let program = wide_null(command.get_program());
        let working_dir = command
            .get_current_dir()
            .map(|path| wide_null(path.as_os_str()));
        let mut command_line = Vec::new();
        append_argument(&mut command_line, command.get_program());
        for argument in command.get_args() {
            command_line.push(b' ' as u16);
            append_argument(&mut command_line, argument);
        }
        command_line.push(0);
        let environment = environment_block(command);

        let mut startup = STARTUPINFOEXW::default();
        startup.StartupInfo.cb = size_of::<STARTUPINFOEXW>() as u32;
        startup.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
        startup.StartupInfo.hStdInput = input.as_raw_handle();
        startup.StartupInfo.hStdOutput = log.as_raw_handle();
        startup.StartupInfo.hStdError = log.as_raw_handle();
        startup.lpAttributeList = attributes.as_ptr();
        let mut process = PROCESS_INFORMATION::default();

        // Windowsが子の生成とJobへの登録をまとめて行う。
        check(unsafe {
            CreateProcessW(
                program.as_ptr(),
                command_line.as_mut_ptr(),
                null(),
                null(),
                1,
                CREATE_NO_WINDOW | CREATE_UNICODE_ENVIRONMENT | EXTENDED_STARTUPINFO_PRESENT,
                environment.as_ptr().cast(),
                working_dir.as_ref().map_or(null(), |path| path.as_ptr()),
                &startup.StartupInfo,
                &mut process,
            )
        })?;

        // CreateProcessW 成功時に取得した2つのハンドルをRustで管理する。
        let _thread = unsafe { OwnedHandle::from_raw_handle(process.hThread) };
        let process = unsafe { OwnedHandle::from_raw_handle(process.hProcess) };
        Ok(Self { process, job })
    }

    pub(super) fn kill(&self) -> io::Result<()> {
        check(unsafe { TerminateJobObject(self.job.as_raw_handle(), 1) })
    }

    pub(super) fn wait(&self) -> io::Result<ExitStatus> {
        self.wait_for(INFINITE)?
            .ok_or_else(|| io::Error::other("process wait timed out"))
    }

    pub(super) fn try_wait(&self) -> io::Result<Option<ExitStatus>> {
        self.wait_for(0)
    }

    fn wait_for(&self, timeout: u32) -> io::Result<Option<ExitStatus>> {
        match unsafe { WaitForSingleObject(self.process.as_raw_handle(), timeout) } {
            WAIT_OBJECT_0 => {
                let mut code = 0;
                check(unsafe { GetExitCodeProcess(self.process.as_raw_handle(), &mut code) })?;
                Ok(Some(ExitStatus::from_raw(code)))
            }
            WAIT_TIMEOUT => Ok(None),
            _ => Err(io::Error::last_os_error()),
        }
    }
}

struct AttributeList<'a> {
    storage: Vec<usize>,
    _values: PhantomData<&'a ()>,
}

impl<'a> AttributeList<'a> {
    fn new(count: u32) -> io::Result<Self> {
        let mut bytes = 0;
        // NULLで呼ぶとWindowsが必要なバイト数を返す。
        unsafe { InitializeProcThreadAttributeList(null_mut(), count, 0, &mut bytes) };
        if bytes == 0 {
            return Err(io::Error::last_os_error());
        }
        let mut storage = vec![0usize; bytes.div_ceil(size_of::<usize>())];
        check(unsafe {
            InitializeProcThreadAttributeList(storage.as_mut_ptr().cast(), count, 0, &mut bytes)
        })?;
        Ok(Self {
            storage,
            _values: PhantomData,
        })
    }

    fn add<T>(&mut self, id: u32, value: &'a T) -> io::Result<()> {
        // value はリストを破棄するまで有効。Windowsは内容を読み取る。
        check(unsafe {
            UpdateProcThreadAttribute(
                self.as_ptr(),
                0,
                id as usize,
                (value as *const T).cast_mut().cast(),
                size_of::<T>(),
                null_mut(),
                null_mut(),
            )
        })
    }

    fn as_ptr(&mut self) -> LPPROC_THREAD_ATTRIBUTE_LIST {
        self.storage.as_mut_ptr().cast()
    }
}

impl Drop for AttributeList<'_> {
    fn drop(&mut self) {
        unsafe { DeleteProcThreadAttributeList(self.as_ptr()) };
    }
}

fn check(result: i32) -> io::Result<()> {
    if result == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

fn wide_null(text: &OsStr) -> Vec<u16> {
    text.encode_wide().chain([0]).collect()
}

fn append_argument(line: &mut Vec<u16>, argument: &OsStr) {
    // MSVCの引数規則に合わせ、スペースと引用符を含む引数も1個のまま渡す。
    let slash = b'\\' as u16;
    let quote = b'"' as u16;
    line.push(quote);
    let mut slashes = 0;
    for unit in argument.encode_wide() {
        if unit == slash {
            slashes += 1;
            continue;
        }
        let count = if unit == quote {
            slashes * 2 + 1
        } else {
            slashes
        };
        line.extend(std::iter::repeat_n(slash, count));
        line.push(unit);
        slashes = 0;
    }
    line.extend(std::iter::repeat_n(slash, slashes * 2));
    line.push(quote);
}

fn environment_block(command: &Command) -> Vec<u16> {
    let mut values: Vec<(OsString, OsString)> = env::vars_os().collect();
    for (name, value) in command.get_envs() {
        values.retain(|(existing, _)| !existing.eq_ignore_ascii_case(name));
        if let Some(value) = value {
            values.push((name.to_os_string(), value.to_os_string()));
        }
    }
    values.sort_by_cached_key(|(name, _)| name.to_ascii_uppercase());
    let mut block = Vec::new();
    for (name, value) in values {
        block.extend(name.encode_wide());
        block.push(b'=' as u16);
        block.extend(value.encode_wide());
        block.push(0);
    }
    if block.is_empty() {
        block.push(0);
    }
    block.push(0);
    block
}
