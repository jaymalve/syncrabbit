import fs from "fs";

const LOCAL_DIR = ".syncrabbit";
const CONFIG_FILE = `${LOCAL_DIR}/config.json`;

export interface LocalConfig {
  databaseUrl: string;
  slotName: string;
  publicationName: string;
}

export function saveLocalConfig(config: LocalConfig): void {
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function loadLocalConfig(): LocalConfig | null {
  try {
    const data = fs.readFileSync(CONFIG_FILE, "utf-8");
    return JSON.parse(data) as LocalConfig;
  } catch {
    return null;
  }
}
