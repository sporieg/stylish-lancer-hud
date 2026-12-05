import { ENTRY_TYPE, SheetTypes } from "../actions/ActivationType.js";

/**
 * Static path lookups for the different classes of Actor.
 * Its okay to have static values as long as they are not specific actor dependant,
 * which none are in lancer imo.
 */

const npc: TrackableAttribute[] = [
  {
    path: "system.hp.value",
    label: "Hp",
  },
  {
    path: "system.overshield.value",
    label: "Overshield",
  },
  {
    path: "system.heat.value",
    label: "Heat",
  },
  {
    path: "system.stress.value",
    label: "Stress",
  },
  {
    path: "system.structure.value",
    label: "Structure",
  },
];

const mech: TrackableAttribute[] = [
  {
    path: "system.repairs.value",
    label: "Repairs",
  },
  {
    path: "system.grit",
    label: "Grit",
  },
  {
    path: "system.overcharge",
    label: "Overcharge",
  },
  {
    path: "system.hp.value",
    label: "Hp",
  },
  {
    path: "system.overshield.value",
    label: "Overshield",
  },
  {
    path: "system.heat.value",
    label: "Heat",
  },
  {
    path: "system.stress.value",
    label: "Stress",
  },
  {
    path: "system.structure.value",
    label: "Structure",
  },
  {
    path: "system.armor",
    label: "Armor",
  },
  {
    path: "system.core_energy",
    label: "Core Power Available",
  },
  {
    path: "system.core_active",
    label: "Core Active",
  },
  {
    path: "system.edef",
    label: "E Defense",
  },
  {
    path: "system.burn",
    label: "Burn",
  },
  {
    path: "system.agi",
    label: "Agility",
  },
  {
    path: "system.eng",
    label: "Engineering",
  },
  {
    path: "system.evasion",
    label: "Evasion",
  },
  {
    path: "system.hull",
    label: "Hull",
  },
  {
    path: "system.save",
    label: "Save",
  },
  {
    path: "system.sensor_range",
    label: "Sensors",
  },
  {
    path: "system.sys",
    label: "Systems",
  },
  {
    label: "Name",
    path: "name",
  },
];

let pilot: TrackableAttribute[] = [
  {
    path: "system.bond_state.xp.value",
    label: "Xp",
  },
  {
    path: "system.grit.value",
    label: "Grit",
  },
  {
    path: "system.bond.name",
    label: "Bond",
  },
  {
    path: "system.bond_state.minor_ideal",
    label: "Minor Ideal",
  },
  {
    path: "system.callsign",
    label: "Call Sign",
  },
  {
    path: "system.background",
    label: "Background",
  },
  {
    path: "system.level",
    label: "Level",
  },
  {
    path: "name",
    label: "Name",
  },
  {
    path: "system.bond_state.stress.value",
    label: "Stress",
  },
  {
    path: "system.hp.value",
    label: "Hp",
  },
  {
    path: "system.active_mech.value.name",
    label: "Active Mech",
  },
  {
    path: "system.active_mech.value.img",
    label: "Active Mech Img",
  },
].concat(
  mech.map((at) => ({
    label: `Mech ${at.label}`,
    path: `system.active_mech.value.${at.path}`,
  })),
);

const lookup: Record<SheetTypes, TrackableAttribute[]> = {
  [ENTRY_TYPE.MECH]: mech,
  [ENTRY_TYPE.PILOT]: pilot,
  [ENTRY_TYPE.NPC]: npc,
  [ENTRY_TYPE.DEPLOYABLE]: [
    {
      path: "system.hp.value",
      label: "Hp",
    },
  ],
};

export const defaultAttributes: AttributeConfig[] = [
  { path: "system.hp", label: "HP", color: "#2ca020", style: "bar", combatOnly: true },
  { path: "system.heat", label: "Heat", color: "#e61c34", style: "bar", combatOnly: true },
  {
    path: "system.bond_state.stress",
    label: "Heat",
    color: "#e61c34",
    style: "bar",
    hideInCombat: true,
  },
  // style number = just the number, text number/max
  {
    path: "system.structure",
    label: "Structure",
    color: "#195e14",
    style: "bar",
    combatOnly: true,
  },
  {
    path: "system.stress",
    label: "Stress",
    color: "#80101c",
    style: "bar",
    combatOnly: true,
  },
  // Put your own saves in
  {
    path: "system.hull",
    label: "Hull",
    color: "#1a6f73",
    style: "dots",
    ownerOnly: true,
    combatOnly: true,
  },
  {
    path: "system.agi",
    label: "Agility",
    color: "#1a6f73",
    style: "dots",
    ownerOnly: true,
    combatOnly: true,
  },
  {
    path: "system.sys",
    label: "System",
    color: "#1a6f73",
    style: "dots",
    ownerOnly: true,
    combatOnly: true,
  },
  {
    path: "system.eng",
    label: "Engineering",
    color: "#1a6f73",
    style: "dots",
    ownerOnly: true,
    combatOnly: true,
  },
  {
    path: "system.grit",
    label: "Grit",
    color: "#e61c34",
    style: "dots",
    ownerOnly: true,
    combatOnly: true,
  },
];

export default lookup;
