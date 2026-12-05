import { ActivationTypeIcon } from "./ActivationType.js";
import { imgs } from "../images.js";

type ActionMap = Record<string, SubMenuItem>;

// In order to favorite, all non-item ids will need to start with macro-
// Basic routing, by using the id and starts with you can id thing that map to the same aciton, e.g. basic-attack/basic-attack-ram
export const actions = {
  overcharge: {
    id: "overcharge",
    name: "Overcharge",
    cost: ActivationTypeIcon.Free,
    img: "systems/lancer/assets/icons/macro-icons/overcharge.svg",
    description: `Once per turn, you can OVERCHARGE your mech, allowing you to make any quick action as a free action – even actions you have already taken this turn.`,
  },
  improvised_attack: {
    id: "basic-attack-improvised",
    name: "Improvised Attack",
    img: imgs.lancer.mech_weapon,
    cost: ActivationTypeIcon.Full,
    description:
      "Make a melee or ranged attack using a non-weapon object or piece of terrain. On a hit, deal 1d6 AP kinetic damage.",
  },
  basic_attack: {
    id: "basic-attack",
    name: `Basic Attack`,
    cost: ActivationTypeIcon.Quick,
    img: imgs.la.underhand,
    description: "Just roll to hit, useful for grapple and the likes.",
  },
  damage_flow: {
    id: "damage-flow",
    name: "Damage Flow",
    img: "cci cci-large-beam i--1",
    cost: ActivationTypeIcon.Quick,
    description: "Deal damage to the target and any adjacent targets.",
  },
} satisfies ActionMap;
/**
 *
 */
function la(): LancerAutomationsAPI {
  // @ts-ignore
  return game.modules.get("lancer-automations").api as LancerAutomationsAPI;
}

export function overchargeText(actor: LancerMECH): string {
  const cost = actor.system.overcharge.valueOf();
  let costs = actor.system.overcharge_sequence.split(",");
  return costs[Math.min(cost, costs.length)] ?? "1d6";
}

/**
 * To build the overchage item, we need to know the cost by looking it up.
 * @param actor
 */
export function overcharge(actor: LancerMECH): SubMenuItem {
  return {
    ...actions.overcharge,
    cost: `${actions.overcharge.cost} ${overchargeText(actor)} Heat`,
  };
}

export function isWreck(actor: LancerActor) {
  const [token] = actor.getActiveTokens();
  if (!token) return false;
  return la().getLAFlag(token.document, "isWreck") ?? false;
}

export async function resurrect(menuActor: LancerActor) {
  if (!isWreck(menuActor)) {
    console.log(`${menuActor.name} is not a wreck.`);
  }
  const [token] = menuActor.getActiveTokens();
  console.log(`Resurrecting ${token.name}!`);
  const tokenData = la().getLAFlag(token.document, "tokenDocument");
  if (!tokenData) return token;
  const actor = game.actors.get(tokenData.actorId) as unknown as LancerMECH;
  if (!actor) {
    console.log(`No actor found for wreck token ${token.name}`);
    return token;
  }
  delete tokenData._id;
  tokenData.x = token.document.x;
  tokenData.y = token.document.y;
  const fullRestore = {
    "system.structure.value": actor.system.structure?.max ?? 1,
    "system.stress.value": actor.system.stress?.max ?? 1,
    "system.hp.value": actor.system.hp?.max ?? 1,
    "system.heat.value": 0,
    "system.burn": 0,
    "system.overshield.value": 0,
  };
  if (tokenData.actorLink) {
    await actor.update(fullRestore);
    const newTokenDoc = await actor.getTokenDocument({ x: tokenData.x, y: tokenData.y });
    // @ts-ignore
    await canvas.scene.createEmbeddedDocuments("Token", [newTokenDoc]);
  } else {
    const [newToken] = await canvas.scene.createEmbeddedDocuments("Token", [tokenData]);
    if (newToken?.actor) await newToken.actor.update(fullRestore);
  }
  await token.document.delete();
  return token;
}
