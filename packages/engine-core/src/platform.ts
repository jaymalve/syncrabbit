import os from "os";

const PLATFORM_MAP: Record<string, string> = {
  "darwin-arm64": "@syncrabbit/engine-darwin-arm64",
  "darwin-x64": "@syncrabbit/engine-darwin-x64",
  "linux-x64": "@syncrabbit/engine-linux-x64-gnu",
  "linux-arm64": "@syncrabbit/engine-linux-arm64-gnu",
  "win32-x64": "@syncrabbit/engine-win32-x64-msvc",
};

export function getPlatformKey(): string {
  return `${os.platform()}-${os.arch()}`;
}

export function getPlatformPackageName(): string {
  const key = getPlatformKey();
  const pkg = PLATFORM_MAP[key];
  if (!pkg) {
    throw new Error(
      `Unsupported platform: ${key}. ` +
        `SyncRabbit currently supports: ${Object.keys(PLATFORM_MAP).join(", ")}. ` +
        `If you need support for this platform, please open an issue.`
    );
  }
  return pkg;
}
