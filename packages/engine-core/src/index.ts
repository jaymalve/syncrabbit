import path from "path";
import fs from "fs";
import { createRequire } from "module";
import { getPlatformPackageName, getPlatformKey } from "./platform";

function resolveModuleDir(): string {
  const requireForResolve = createRequire(path.resolve(process.cwd(), "package.json"));

  try {
    return path.dirname(requireForResolve.resolve("@syncrabbit/engine-core/package.json"));
  } catch {
    return process.cwd();
  }
}

const moduleDir = resolveModuleDir();

export const ENGINE_VERSION = "0.1.0";

export function getEnginePath(): string {
  const binaryName =
    process.platform === "win32" ? "syncrabbit-engine.exe" : "syncrabbit-engine";

  // 1. Check SYNCRABBIT_ENGINE_PATH env var (manual override)
  if (process.env.SYNCRABBIT_ENGINE_PATH) {
    const envPath = process.env.SYNCRABBIT_ENGINE_PATH;
    if (fs.existsSync(envPath)) return envPath;
    throw new Error(`SYNCRABBIT_ENGINE_PATH is set to "${envPath}" but the file does not exist.`);
  }

  const packageName = getPlatformPackageName();
  const platformDirName = packageName.replace("@syncrabbit/", "");

  // 2. Look in sibling package directory (local monorepo / workspace development)
  const monorepoPath = path.resolve(moduleDir, "..", "..", platformDirName, "bin", binaryName);
  if (fs.existsSync(monorepoPath)) return monorepoPath;

  // 3. Look in node_modules (installed from npm)
  //    Walk up from this file to find the closest node_modules containing the platform package
  let searchDir = moduleDir;
  for (let i = 0; i < 10; i++) {
    const candidate = path.join(searchDir, "node_modules", packageName, "bin", binaryName);
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(searchDir);
    if (parent === searchDir) break;
    searchDir = parent;
  }

  throw new Error(
    `Could not find the SyncRabbit engine binary for ${getPlatformKey()}.\n\n` +
      `Tried:\n` +
      `  1. $SYNCRABBIT_ENGINE_PATH (not set)\n` +
      `  2. ${monorepoPath} (not found)\n` +
      `  3. node_modules/${packageName}/bin/${binaryName} (not found)\n\n` +
      `Try running: npm install ${packageName}`
  );
}

export { getPlatformKey, getPlatformPackageName } from "./platform";
