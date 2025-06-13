"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfig = getConfig;
const defaultConfig = {
    rimworldPath: process.env.RIMWORLD_PATH || 'C:/Program Files (x86)/Steam/steamapps/common/RimWorld',
    outputDir: './decompile',
    defaultSearchLimit: 20,
};
function getConfig() {
    // You could read from a config.json file here if needed
    return defaultConfig;
}
