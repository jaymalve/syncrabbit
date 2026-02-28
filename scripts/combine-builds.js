import { cpSync, rmSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const dist = join(root, "dist");
const landingOut = join(root, "landing", "out");
const docsOut = join(root, "docs", ".vitepress", "dist");

// Clean and create dist directory
if (existsSync(dist)) {
  rmSync(dist, { recursive: true });
}
mkdirSync(dist, { recursive: true });

// Copy landing page build to dist/
console.log("Copying landing page to dist/...");
cpSync(landingOut, dist, { recursive: true });

// Copy docs build to dist/docs/
console.log("Copying docs to dist/docs/...");
cpSync(docsOut, join(dist, "docs"), { recursive: true });

console.log("Build combination complete!");
