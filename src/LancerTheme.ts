import { debug } from "./log.js";

// @ts-ignore
Hooks.once("stylish-action-hud.apiReady", (api: StylishActionHudAPI) => {
  debug("Registering Lancer System Adapter");
  // Will add .theme-lancer to classes.
  api.registerTheme("lancer", {
    label: "Lancer Theme",
    defaults: {},
  });
});
