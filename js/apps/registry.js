import { createProfilApp } from "./profil.js";
import { createExplorerApp } from "./explorer.js";
import { createTerminalApp } from "./terminal.js";
import { createMusicApp } from "./music.js";
import { createContactApp } from "./contact.js";
import { createSnakeApp } from "./snake.js";
import { createSettingsApp } from "./settings.js";
import { createLinksApp } from "./links.js";

export const DOCK_APPS = ["profil", "explorer", "terminal", "music", "contact", "snake", "settings", "links"];

export function createApps(env) {
  return {
    profil: createProfilApp(env),
    explorer: createExplorerApp(env),
    terminal: createTerminalApp(env),
    music: createMusicApp(env),
    contact: createContactApp(env),
    snake: createSnakeApp(env),
    settings: createSettingsApp(env),
    links: createLinksApp(env),
  };
}
