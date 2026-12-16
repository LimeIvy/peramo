import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const [installer] = process.argv.slice(2);
const name = installer && basename(installer);
const version = name && /^Peramo_((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))_x64-setup\.exe$/.exec(name)?.[1];
if (!version) {
  throw new Error("Pass the signed Peramo Windows x64 installer for a stable release.");
}

const signature = readFileSync(`${installer}.sig`, "utf8").trim();
if (!signature) {
  throw new Error("The Tauri updater signature is empty.");
}

const manifest = {
  version,
  platforms: {
    "windows-x86_64": {
      signature,
      url: `https://github.com/LimeIvy/peramo/releases/download/v${version}/${name}`,
    },
  },
};
writeFileSync(join(dirname(installer), "latest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
