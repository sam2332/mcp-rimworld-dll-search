export interface AppConfig {
  rimworldPath: string;
  outputDir: string;
  defaultSearchLimit: number;
}

const defaultConfig: AppConfig = {
  rimworldPath: process.env.RIMWORLD_PATH || 'C:/Program Files (x86)/Steam/steamapps/common/RimWorld',
  outputDir: './decompile',
  defaultSearchLimit: 20,
};

export function getConfig(): AppConfig {
  // You could read from a config.json file here if needed
  return defaultConfig;
}
