import bastion from "./bastion.js";
import conscript from "./conscript.js";
import nuclearCavalier from "./nuclear_cavalier.js";
import ronin from "./ronin.js";
import sergeant from "./sergeant.js";
import witch from "./witch.js";

// @ts-ignore
Hooks.once("lancer-automations.ready", (api: any) => {
  api.registerDefaultItemReactions({
    ...ronin,
    ...sergeant,
    ...bastion,
    ...conscript,
    ...nuclearCavalier,
    ...witch,
  });
});
