import bastion from "./bastion.js";
import ronin from "./ronin.js";
import sergeant from "./sergeant.js";

// @ts-ignore
Hooks.once("lancer-automations.ready", (api: any) => {
  api.registerDefaultItemReactions({
    ...ronin,
    ...sergeant,
    ...bastion,
  });
});
