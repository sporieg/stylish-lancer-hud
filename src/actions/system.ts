import { ActivationTypeIcon } from "./ActivationType.js";
import { imgs } from "../images.js";
import { LancerMECH } from "foundryvtt-lancer/actor/lancer-actor.js";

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
 * To build the overchage item, we need to know the cost by looking it up.
 * @param actor
 */
export function overcharge(actor: LancerMECH): SubMenuItem {
  const cost = actor.system.overcharge.valueOf();
  let costs = actor.system.overcharge_sequence.split(",");
  const seq = costs[Math.min(cost, costs.length)];
  return {
    ...actions.overcharge,
    cost: `${actions.overcharge.cost} ${seq} Heat`,
  };
}
