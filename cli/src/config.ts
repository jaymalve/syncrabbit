import fs from "fs";
import path from "path";
import os from "os";

const GLOBAL_DIR = path.join(os.homedir(), ".syncrabbit");
const CREDENTIALS_FILE = path.join(GLOBAL_DIR, "credentials");

const LOCAL_DIR = ".syncrabbit";
const CONFIG_FILE = path.join(LOCAL_DIR, "config.json");

// ---- Global credentials (auth token) ----

export interface Credentials {
  token: string;
  apiUrl: string;
}

export function saveCredentials(creds: Credentials): void {
  fs.mkdirSync(GLOBAL_DIR, { recursive: true });
  fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(creds, null, 2));
}

export function loadCredentials(): Credentials | null {
  try {
    const data = fs.readFileSync(CREDENTIALS_FILE, "utf-8");
    return JSON.parse(data) as Credentials;
  } catch {
    return null;
  }
}

// ---- Project config (project ID, URL) ----

export interface ProjectConfig {
  projectId: string;
  url: string;
  apiUrl: string;
}

export function saveProjectConfig(config: ProjectConfig): void {
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function loadProjectConfig(): ProjectConfig | null {
  try {
    const data = fs.readFileSync(CONFIG_FILE, "utf-8");
    return JSON.parse(data) as ProjectConfig;
  } catch {
    return null;
  }
}
