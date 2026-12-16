import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const client = dirname(dirname(fileURLToPath(import.meta.url)));
const tauriDir = join(client, "src-tauri");
const updaterEnabled = process.argv.includes("--updater");
const args = process.argv.slice(2).filter((arg) => arg !== "--updater");
const updaterArgs = [];
if (updaterEnabled) {
  const pubkey = process.env.PERAMO_UPDATER_PUBLIC_KEY?.trim();
  if (!pubkey || !process.env.TAURI_SIGNING_PRIVATE_KEY) {
    throw new Error("Set PERAMO_UPDATER_PUBLIC_KEY and TAURI_SIGNING_PRIVATE_KEY before building an updater-enabled release.");
  }
  updaterArgs.push("--config", JSON.stringify({
    bundle: { createUpdaterArtifacts: true },
    plugins: {
      updater: {
        pubkey,
        endpoints: ["https://github.com/LimeIvy/peramo/releases/latest/download/latest.json"],
      },
    },
  }));
}
const targetArg = args.indexOf("--target");
const target = targetArg === -1
  ? args.find((arg) => arg.startsWith("--target="))?.slice("--target=".length)
  : args[targetArg + 1];

const { target_directory: targetDir } = JSON.parse(execFileSync(
  "cargo", ["metadata", "--format-version", "1", "--no-deps"], { cwd: tauriDir, encoding: "utf8" },
));
const buildDir = join(targetDir, target ?? "", "release", "build");
const cFlags = "/O2 /MD /DNDEBUG";
const cxxFlags = `${cFlags} /utf-8`;
const cudaArchitectures = process.env.CMAKE_CUDA_ARCHITECTURES ?? "75-virtual;89-real;89-virtual";

// whisper-rs-sys does not rerun when these CMake variables change.
const cachedBuilds = existsSync(buildDir) ? readdirSync(buildDir) : [];
const staleWhisper = cachedBuilds.some((dir) => {
  if (!dir.startsWith("whisper-rs-sys-")) return false;
  const cache = join(buildDir, dir, "out", "build", "CMakeCache.txt");
  if (!existsSync(cache)) return false;
  const config = readFileSync(cache, "utf8").split(/\r?\n/);
  const staleCuda = config.includes("GGML_CUDA:BOOL=ON")
    && !config.some((entry) => /^CMAKE_CUDA_ARCHITECTURES:[^=]+=(.*)$/.exec(entry)?.[1] === cudaArchitectures);
  return !config.includes(`CMAKE_C_FLAGS_RELEASE:STRING=${cFlags}`)
    || !config.includes(`CMAKE_CXX_FLAGS_RELEASE:STRING=${cxxFlags}`)
    || staleCuda;
});
if (staleWhisper) {
  const cleanArgs = ["clean", "--release", "-p", "whisper-rs-sys"];
  if (target) cleanArgs.push("--target", target);
  execFileSync("cargo", cleanArgs, { cwd: tauriDir, stdio: "inherit" });
}

const bundled = spawnSync(process.execPath, [
  join(client, "node_modules", "@tauri-apps", "cli", "tauri.js"),
  "build", "--bundles", "nsis", "--config", "src-tauri/tauri.zonos-bundled.conf.json", ...args, ...updaterArgs,
], {
  cwd: client,
  stdio: "inherit",
  env: {
    ...process.env,
    CMAKE_C_FLAGS_RELEASE: cFlags,
    CMAKE_CXX_FLAGS_RELEASE: cxxFlags,
    CMAKE_CUDA_ARCHITECTURES: cudaArchitectures,
  },
});
if (bundled.error) throw bundled.error;
process.exitCode = bundled.status ?? 1;
