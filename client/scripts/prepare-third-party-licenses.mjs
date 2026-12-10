import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scripts = dirname(fileURLToPath(import.meta.url));
const client = dirname(scripts);
const upstream = join(scripts, "third-party");
const output = join(client, "public", "third-party-licenses");
const rustCrateNotices = JSON.parse(readText(join(upstream, "rust-crates.json")));
const groups = [];

function group(id, title) {
  const entry = { id, title, files: [] };
  groups.push(entry);
  return (filename, name, text) => {
    if (!text.trim()) throw new Error(`Empty license document: ${id}/${filename}`);
    mkdirSync(join(output, id), { recursive: true });
    writeFileSync(join(output, id, filename), text);
    entry.files.push({ name, path: `${id}/${filename}` });
  };
}

function readText(path) {
  return readFileSync(path, "utf8").replace(/^\uFEFF/, "");
}

function documents(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^(?:licen[cs]e|copying|notice|copyright|unlicense)(?:$|[._-])/i.test(entry.name))
    .map((entry) => join(directory, entry.name))
    .sort();
}

function packageNotice({ name, version, license, source }, texts) {
  const header = [`${name} ${version}`, `License: ${license || "See the package source"}`, `Source: ${source}`];
  if (!texts.length) console.warn(`No standalone license text in ${name} ${version}. Source: ${source}`);
  return [...header, ...new Set(texts)].join("\n\n");
}

// The roots are packages imported by the shipped UI or used in its generated CSS.
// Build and Storybook packages are not roots of this inventory.
const webPackages = [
  "@heroui/react", "@heroui/styles", "@tanstack/react-query", "@tauri-apps/api",
  "clsx", "diff", "lucide-react", "motion", "react", "react-dom", "react-icons",
  "react-router-dom", "tailwind-merge", "tailwindcss", "zustand",
];

function findNodePackage(name, from) {
  for (let directory = from; directory !== dirname(directory); directory = dirname(directory)) {
    const manifest = join(directory, "node_modules", name, "package.json");
    if (existsSync(manifest)) return manifest;
  }
}

function frontendNotices() {
  const pending = webPackages.map((name) => findNodePackage(name, client));
  if (pending.includes(undefined)) throw new Error("Install the frontend dependencies before collecting their notices (npm ci).");
  const seen = new Set();
  const notices = [];

  for (const manifest of pending) {
    if (seen.has(manifest)) continue;
    seen.add(manifest);
    const pkg = JSON.parse(readText(manifest));
    const directory = dirname(manifest);
    const source = `https://www.npmjs.com/package/${pkg.name}/v/${pkg.version}`;
    // This browser export contains no code; its nonempty react-server export is not used by Vite.
    if (pkg.name !== "client-only" || statSync(join(directory, "index.js")).size !== 0) {
      notices.push(packageNotice({ ...pkg, source }, documents(directory).map(readText)));
    }
    for (const dependency of Object.keys(pkg.dependencies ?? {})) {
      const next = findNodePackage(dependency, directory);
      if (!next) throw new Error(`Installed npm dependency ${dependency} for ${pkg.name} was not found.`);
      pending.push(next);
    }
    for (const dependency of Object.keys(pkg.optionalDependencies ?? {})) {
      const next = findNodePackage(dependency, directory);
      if (next) pending.push(next);
    }
  }
  return notices.sort().join("\n\n" + "=".repeat(72) + "\n\n");
}

function rustMetadata() {
  const args = ["metadata", "--format-version", "1", "--locked", "--filter-platform", "x86_64-pc-windows-msvc"];
  const options = { cwd: join(client, "src-tauri"), encoding: "utf8", maxBuffer: 32 * 1024 * 1024 };
  try {
    return JSON.parse(execFileSync("cargo", [...args, "--offline"], options));
  } catch {
    return JSON.parse(execFileSync("cargo", args, options));
  }
}

function backendNotices() {
  const graph = rustMetadata();
  const packages = new Map(graph.packages.map((pkg) => [pkg.id, pkg]));
  const nodes = new Map(graph.resolve.nodes.map((node) => [node.id, node]));
  const root = graph.resolve.root;
  const pending = [root];
  const seen = new Set();
  const notices = [];

  for (const id of pending) {
    if (seen.has(id)) continue;
    seen.add(id);
    const pkg = packages.get(id);
    if (pkg.targets.some((target) => target.kind.includes("proc-macro"))) continue;
    if (id !== root) {
      const directory = dirname(pkg.manifest_path);
      const licenses = documents(directory);
      if (pkg.license_file) licenses.push(join(directory, pkg.license_file));
      if (pkg.name === "whisper-rs-sys") {
        const bundledSources = join(directory, "whisper.cpp");
        licenses.push(...documents(bundledSources));
        const ggml = join(bundledSources, "ggml");
        if (existsSync(ggml)) licenses.push(...documents(ggml));
      }
      const upstreamName = /^webview2-com(?:-sys)?$/.test(pkg.name) ? "webview2-rs" : pkg.name;
      const verifiedNotices = rustCrateNotices[`${upstreamName}-${pkg.version}`] ?? [];
      const source = pkg.source?.startsWith("registry+")
        ? `https://crates.io/api/v1/crates/${pkg.name}/${pkg.version}/download`
        : (pkg.repository ?? pkg.source ?? "See Cargo.lock");
      notices.push(packageNotice({ ...pkg, source }, [...new Set(licenses)].map(readText).concat(verifiedNotices)));
    }
    for (const dependency of nodes.get(id).deps) {
      if (dependency.dep_kinds.some(({ kind }) => kind === null)) pending.push(dependency.pkg);
    }
  }
  return notices.sort().join("\n\n" + "=".repeat(72) + "\n\n");
}

const frontend = frontendNotices();
const backend = backendNotices();
const app = group("application", "Peramo dependencies");
app("frontend.txt", "Frontend packages", frontend);
app("rust.txt", "Rust packages and their sources", backend);
app("installer.txt", "NSIS and Windows WebView2 components", readText(join(upstream, "installer.txt")));

const translation = group("translation", "llama.cpp");
translation("llama-cpp.txt", "llama.cpp and embedded libraries", readText(join(upstream, "llama-cpp.txt")));
const opensslLicense = join(client, "src-tauri", "runtimes", "openssl", "LICENSE.txt");
if (existsSync(opensslLicense)) {
  translation("openssl.txt", "OpenSSL 4.1.1", [
    "OpenSSL 4.1.1. Copyright 1998–2026 The OpenSSL Authors. All rights reserved.",
    "Source: https://github.com/openssl/openssl/releases/tag/openssl-4.1.1",
    "Windows binaries: https://github.com/openssl/installer/releases/tag/publish/4.1.1-2",
    readText(opensslLicense),
  ].join("\n\n"));
}

const zonos = group("zonos", "ZONOS3-Mini and GGML");
zonos("zonos3.txt", "ZONOS3-Mini, GGML and embedded libraries", readText(join(upstream, "zonos3.txt")));

const assets = group("assets", "Fonts and icons");
assets("font-and-icons.txt", "Noto Sans CJK JP, Font Awesome and flags", readText(join(upstream, "assets.txt")));

const runtimeNotices = join(client, "src-tauri", "runtimes", "zonos3", "licenses");
const buildCudaToolkit = process.platform === "win32" ? process.env.CUDA_PATH : undefined;
for (const [directory, id, title] of [["FFmpeg", "ffmpeg", "FFmpeg"], ["CUDA", "cuda", "NVIDIA CUDA"]]) {
  const path = directory === "CUDA" && buildCudaToolkit && existsSync(join(buildCudaToolkit, "EULA.txt"))
    ? buildCudaToolkit
    : join(runtimeNotices, directory);
  if (!existsSync(path)) continue;
  const addDocument = group(id, title);
  for (const filename of readdirSync(path).sort()) {
    if (statSync(join(path, filename)).isFile() && /^(?:licen[cs]e|copying|build|eula|notice|source)/i.test(filename)) {
      addDocument(`${filename.replace(/\.txt$/i, "").toLowerCase()}.txt`, `${title} ${filename}`, readText(join(path, filename)));
    }
  }
}

const manifest = { groups };
const termsFilename = "terms-of-use.txt";
const termsSource = join(client, termsFilename);
const termsOutput = join(output, termsFilename);
const terms = existsSync(termsSource) ? readText(termsSource) : "";
if (terms.trim()) {
  writeFileSync(termsOutput, terms);
  manifest.terms = { name: "利用規約", path: termsFilename };
} else {
  // This path is owned by the generator. Dropping the source must drop the shipped copy too.
  rmSync(termsOutput, { force: true });
}

writeFileSync(join(output, "index.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Collected third-party notices in ${output}`);
