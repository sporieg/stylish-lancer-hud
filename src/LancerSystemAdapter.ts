import {
  LancerActor,
  LancerMECH,
  LancerNPC,
  LancerPILOT,
} from "foundryvtt-lancer/actor/lancer-actor";
import { LancerItem, LancerSKILL } from "foundryvtt-lancer/item/lancer-item";
import type { ActionData } from "foundryvtt-lancer/models/bits/action";
import { debug } from "./log.js";
import {
  ActionItem,
  ActivationLabels,
  ActivationTypeIcon,
  ActivationTypeValue,
  bondSubMenuData,
  ENTRY_TYPE,
  getActorActionItems,
  getNpcActions,
  itemSubMenuData,
  RemapAction,
  weaponsByMount,
} from "./actions/ActivationType.js";
import { SimpleActionMacros } from "./actions/macro.js";
import { get, getCombatant, pilotForMech, visitSubMenuItems } from "./adapters/helpers.js";
import { activateCoreSystem, activateSystem, getItem } from "./actions/item.js";
import attributeLooks from "./adapters/attributes.js";
import "./LancerTheme.js";
import "./automations/index.js";
import { actions, overcharge } from "./actions/system.js";

const isInvade = (a: Pick<ActionData, "activation">) => a.activation === "Invade";

// Lancer icons at: https://github.com/massif-press/compcon/blob/master/src/assets/glyphs/glyphs.css
type SuperCategory = LayoutConfig & Omit<ActionMenuCategory, "id">;

const Groups = {
  activate: {
    systemId: "activate-player",
    label: "Start Turn",
    icon: "cci cci-activate",
    type: "system",
    visibility: {
      mode: "except",
      actorTypes: [ENTRY_TYPE.DEPLOYABLE],
    },
  },
  compconFlow: {
    systemId: "compcon",
    label: "Turn Flow",
    icon: "cci cci-activate",
    type: "submenu",
    visibility: {
      mode: "except",
      actorTypes: [ENTRY_TYPE.DEPLOYABLE],
    },
  },
  skills: {
    systemId: "pilot-skills",
    label: "Skills",
    icon: "cci cci-skill",
    type: "submenu",
    visibility: {
      mode: "only",
      actorTypes: [ENTRY_TYPE.PILOT],
    },
  },
  attack: {
    systemId: "weapons",
    label: "Attacks",
    icon: "cci cci-weapon",
    type: "submenu",
    visibility: {
      mode: "except",
      actorTypes: [ENTRY_TYPE.DEPLOYABLE],
    },
  },
  invade: {
    systemId: "invade-systems",
    label: "Invade",
    icon: "cci cci-role-controller",
    type: "submenu",
    visibility: {
      mode: "except",
      actorTypes: [ENTRY_TYPE.DEPLOYABLE],
    },
  },
  tech: {
    systemId: "tech-systems",
    label: "Other Actions",
    icon: "cci cci-role-support",
    type: "submenu",
    visibility: {
      mode: "except",
      actorTypes: [ENTRY_TYPE.DEPLOYABLE],
    },
  },
  recallDeployable: {
    systemId: "recall-deployable",
    label: "Recall",
    icon: "cci cci-activate",
    type: "system",
    visibility: {
      mode: "only",
      actorTypes: [ENTRY_TYPE.DEPLOYABLE],
    },
  },
} satisfies Record<string, SuperCategory>;

function _isCategoryVisible(visibility: CategoryVisibility, actor: LancerActor) {
  if (!visibility || !visibility.mode || visibility.mode === "all") return true;
  if (!actor) return true;

  const actorType = actor.type;
  const actorId = actor.id;
  const types = visibility.actorTypes || [];
  const ids = visibility.actorIds || [];

  const isMatched = types.includes(actorType) || ids.includes(actorId);

  if (visibility.mode === "only") return isMatched;
  if (visibility.mode === "except") return !isMatched;

  return true;
}

const CompconHeaders = {
  combatMacros: {
    name: "Combat",
    isHeader: true,
  },
  techMacros: {
    name: "Tech",
    isHeader: true,
  },
  otherMacros: {
    name: "Other",
    isHeader: true,
  },
} satisfies Record<string, SubMenuHeaderItem>;

interface CompconSubMenuData extends Record<string, unknown> {
  title: string;
  theme?: string;
  hasTabs?: boolean;
  hasSubTabs?: boolean;
  items: SidebarSubMenuItems;
  tabLabels?: Record<string, string>;
  tabTooltips?: Record<string, string>;
  subTabLabels?: Record<string, Record<string, string>>;
}

const CompconLabels = {
  protocol: `${ActivationTypeIcon.Protocol}Prtcl`,
  quick: `${ActivationTypeIcon.Quick}\nQuick`,
  full: `${ActivationTypeIcon.Full}Full`,
  free: `${ActivationTypeIcon.Free}Free`,
  reactions: `${ActivationTypeIcon.Reaction}Rct`,
};

const CompconTabLabels: Record<string, string> = {
  all: "All",
  mech: "Mech",
  npc: "NPC",
  pilot: "Pilot",
};

const BaseItems = () =>
  ({
    protocol: [],
    quick: [],
    full: [],
    free: [],
    reactions: [],
  }) satisfies TabbedSubMenuItems;

/*
 * The basic scaffolding before any systems are read from the Mech/Pilot.
 */
const CompconFLow = () => {
  return {
    title: "Active Mode",
    hasTabs: true,
    hasSubTabs: true,
    tabLabels: {
      all: CompconTabLabels.all,
    },
    subTabLabels: {
      all: CompconLabels,
    },
    items: {
      all: {
        protocol: [] as SubMenuItem[],
        quick: [
          CompconHeaders.combatMacros,
          SimpleActionMacros.Skirmish,
          actions.basic_attack,
          SimpleActionMacros.Ram,
          SimpleActionMacros.Grapple_Choice,
          SimpleActionMacros.Invade_Proper,
          SimpleActionMacros.Deploy_Item,
          CompconHeaders.techMacros,
          SimpleActionMacros.Lock_On,
          SimpleActionMacros.Search,
          SimpleActionMacros.Scan,
          SimpleActionMacros.Bolster,
          CompconHeaders.otherMacros,
          SimpleActionMacros.Hide,
          SimpleActionMacros.Eject,
          SimpleActionMacros.Shut_Down,
        ],
        full: [
          CompconHeaders.combatMacros,
          SimpleActionMacros.Barrage,
          SimpleActionMacros.Disengage,
          SimpleActionMacros.Stabilize,
          SimpleActionMacros.Dismount,
          actions.improvised_attack,
          CompconHeaders.otherMacros,
          SimpleActionMacros.Boot_Up,
        ],
        free: [] as SubMenuItem[],
        reactions: [SimpleActionMacros.Overwatch],
      },
    },
  } as const satisfies CompconSubMenuData;
};

function initTab<K extends string>(base: CompconSubMenuData, key: K): K {
  base.tabLabels[key] = CompconTabLabels[key] ?? "Custom";
  base.subTabLabels[key] = CompconLabels;
  base.items[key] = BaseItems();
  return key;
}

type _SubMenuData = {
  theme?: string;
  hasTabs?: boolean;
  hasSubTabs?: boolean;
  items: FlatSubMenuItems | TabbedSubMenuItems | SidebarSubMenuItems;
  tabLabels?: Record<string, string>;
  tabTooltips?: Record<string, string>;
  subTabLabels?: Record<string, Record<string, string>>;
};

function fixupSmItems(sm: SubMenuData): SubMenuData {
  // Sub Men Items that are macros have a hidden property, globalFlavor.  Set that here from the description
  // to bring back a useful tooltip;
  visitSubMenuItems(sm.items, (i) => {
    i.globalFlavor = i.description;
  });
  return sm;
}

function byActionType(...activationType: ActivationTypeValue[]) {
  return (a: ActionItem): [SubMenuHeaderItem, ...SubMenuActionItem[]] | [] => {
    const validationActions = a.actions.filter((at) =>
      activationType.includes(at.action.activation),
    );
    if (validationActions.length === 0) return [];
    return [
      {
        name: a.item.name,
        isHeader: true,
      },
      ...validationActions.map((a) => a.subMenuItem),
    ];
  };
}

/**
 * Categories
 *
 * * Weapon Actions
 * * Invade Actions
 * * Deployables
 * * Other Systems
 */
// @ts-ignore
Hooks.once("stylish-action-hud.apiReady", (api: StylishActionHudAPI) => {
  debug("Registering Lancer System Adapter");

  class LancerSystemAdapter extends api.BaseSystemAdapter {
    systemId: string = "lancer-system";

    constructor() {
      super();
    }

    override getStats(actor: LancerActor, configAttributes: AttributeConfig[]) {
      return super.getStats(actor, configAttributes).map((a) => {
        if (/^system\.(hull|agi|sys|eng)$/.test(a.path)) {
          a.max = 6;
        }
        //Most attributes won't change, but just in case.
        a.hitFeedback = /^system\.(hp|structure|heat|stress)$/.test(a.path);
        return a;
      });
    }

    getResourceForEdit(actor: LancerActor, itemId: string) {
      //If itemId is a macro, remove it.  There is a bug in SUH where it never opens the normal macro method.
      if (itemId.startsWith("macro-")) {
        const macroId = itemId.replace("macro-", "");
        // @ts-ignore
        const existingMacros: string[] = actor.getFlag("stylish-action-hud", "macros") || [];
        const exists = existingMacros.find((id) => id === macroId);
        // You know I really should check if the macro exists and something the player dropepd on.
        if (exists) {
          // @ts-ignore
          StylishAction.removeMacro(macroId);
        }
      }
      const item = (actor.items.get(itemId, {
        strict: false,
      }) ?? getItem(actor, itemId)[0]) as LancerItem | null;
      if (item) {
        if (
          item.isLimited() &&
          item.system.uses &&
          (item.system.uses.max || item.system.uses.value > 0)
        ) {
          return {
            itemId: item.id,
            isItem: true,
            itemName: item.name,

            label: "Uses",
            value: item.system.uses.value ?? 0,
            max: item.system.uses.max,
            path: "system.uses.value",
            isSpent: false,
          };
        }
        return null; //What should even happy when you set the value of Hacker 1 to 7?
      }
      return null;
    }

    override getConditions(actor: LancerActor) {
      return (actor.temporaryEffects || [])
        .filter((e) => e.img)
        .map<ConditionData>((e) => {
          return {
            id: e.id || e.name,
            src: e.img,
            name: e.name || "Unknown",
            value: null,
          };
        });
    }

    override rollStat(actor: LancerActor, path: string, _event: Event) {
      if (this.isStatRollable(path)) {
        return actor.beginStatFlow(path);
      }
      return null;
    }

    override isStatRollable(path: string) {
      return /^system\.(hull|agi|sys|eng|grit)$/.test(path);
    }

    override resolveQuickSlotData(actor: LancerActor, itemId: string): QuickSlotData {
      const base = super.resolveQuickSlotData(actor, itemId);
      if (base) {
        return base;
      }
      const action = Object.values(actions).find((a) => a.id === itemId);
      if (action) {
        return action;
      }
      const [embeddedItemAction, path] = getItem(actor, itemId);
      let activ: ActionData | undefined = get(embeddedItemAction, path);
      if (embeddedItemAction) {
        return {
          name: activ?.name ?? embeddedItemAction.name,
          img: embeddedItemAction.img,
        };
      }
      return null;
    }

    /**
     * The ordering of checks is very specific.  A action subm menu item could be many things.
     * In order we go
     *
     * * Macros.
     * * Specific menu actions like overcharge.
     * * Mech core system, that is not other sub items like passive/active.
     * * Pathed mech items that have an targeted internal activation.
     * * Generic items with one real use like skill/bond.
     * * Finally, anything falling back to generic activate.
     * @param actor
     * @param itemId
     * @param _event
     */
    override async useItem(actor: LancerActor, itemId: string, _event = null) {
      const item = actor.items.get(itemId, {
        strict: false,
      }) as LancerItem | null;

      // Send macros to our base adapter.
      if (itemId.startsWith("macro-")) return super.useItem(actor, itemId);
      if (itemId === actions.overcharge.id) return actor.beginOverchargeFlow();
      if (itemId === actions.basic_attack.id) return actor.beginBasicAttackFlow("Basic Attack");
      if (itemId === actions.damage_flow.id) return actor.beginDamageFlow();
      // We built an encoded id for system activations. Go specialized to general-purpose system flows.
      if (
        itemId.includes("system.core_system") &&
        !itemId.includes("system.core_system.active_actions") &&
        !itemId.includes("system.core_system.passive_actions")
      ) {
        return activateCoreSystem(actor, itemId);
      }
      if (itemId.includes("system")) return activateSystem(actor, itemId);
      if (!item) {
        ui.notifications?.warn(`Item not found: ${itemId}`);
        return;
      }
      const hasActions = item.hasActions() && item.system.actions.length > 0;
      if (item.is_weapon()) return item.beginWeaponAttackFlow();
      if (item.is_mech_system()) return item.beginSystemFlow();
      if (item.is_skill()) return item.beginSkillFlow();
      if (item.is_bond()) return item.beginBondPowerFlow(0);
      if (item.is_weapon_mod() && hasActions) {
        return item.beginActivationFlow();
      }
      if (item.is_npc_feature()) {
        return item.beginSystemFlow();
      }
      return item.sheet.render(true);
    }

    override async executeAction(actor: LancerActor, actionId: string) {
      const categories = this.getActionCategories(actor);
      const category = categories.find((entry) => entry.id === actionId);
      switch (category.systemId) {
        case Groups.activate.systemId:
          const combatant = getCombatant(actor);
          // @ts-ignore
          return await game.combat.activateCombatant(combatant.id);
        case Groups.recallDeployable.systemId:
          const tokenA = actor.token;
          // This kills the crab
          return tokenA.delete();
      }
    }

    override getActionCategories(actor: LancerActor): ActionMenuCategory[] {
      return this.getDefaultLayout()
        .filter((a) => _isCategoryVisible(a.visibility, actor))
        .filter((a) => {
          // Leave activate on, if you got activations.
          const combatant = getCombatant(actor);
          return a.systemId !== Groups.activate.systemId || combatant?.activations.value > 0;
        })
        .map<ActionMenuCategory>((cat, index) => ({
          id: `menu-${index}`,
          systemId: cat.systemId,
          label: cat.label,
          icon: cat.icon,
          type: cat.type,
        }));
    }

    // Dramatically simplified from core stylish hud.
    override getSubMenuData(actor: LancerActor, categoryId: string) {
      const categories = this.getActionCategories(actor);
      const category = categories.find((entry) => entry.id === categoryId);

      if (!category?.systemId) {
        return { title: "", items: [] };
      }

      return this._getSystemSubMenuData(actor, category.systemId, category);
    }

    _getSystemSubMenuData(
      actor: LancerActor,
      systemId: string,
      menuData: ActionMenuCategory,
    ): SubMenuData {
      let menu: _SubMenuData | undefined;
      if (systemId === Groups.attack.systemId && actor.is_mech()) {
        menu = this._buildWeapons(actor);
      } else if (systemId === Groups.invade.systemId && actor.is_mech()) {
        menu = this._buildInvades(actor);
      } else if (systemId === Groups.tech.systemId) {
        menu = this._buildTechActivations(actor);
      } else if (
        systemId === Groups.compconFlow.systemId &&
        (actor.is_mech() || actor.is_npc() || actor.is_pilot())
      ) {
        menu = this._buildCompconFlow(actor);
      } else if (systemId === Groups.skills.systemId && actor.is_pilot()) {
        if (actor.is_pilot()) {
          menu = this._buildSkills(actor);
        }
        if (actor.is_mech()) {
          menu = this._buildSkills(pilotForMech(actor));
        }
      }

      return fixupSmItems({
        ...(menu ?? { items: [] }),
        title: menuData.label,
      });
    }

    _buildCompconFlow(actor: LancerMECH | LancerNPC | LancerPILOT) {
      const base = CompconFLow();
      function pushMainTab(cat: "mech" | "pilot" | "all" | "npc", source: ActionItem[]) {
        const { protocol, quick, full, free, reactions } = base.items[cat];
        function push(to: SubMenuItem[], filter: (a: ActionItem) => SubMenuItem[]) {
          const actions = source.flatMap(filter);
          if (actions.length > 0) {
            to.push(...actions);
          }
        }
        push(protocol, byActionType("Protocol"));
        push(quick, byActionType("Quick", "Quick Tech"));
        push(full, byActionType("Full", "Full Tech"));
        push(free, byActionType("Free"));
        push(reactions, byActionType("Reaction"));
      }

      if (actor.is_mech()) {
        let mechActionItems = getActorActionItems(actor);
        const k = initTab(base, "mech");
        pushMainTab("all", mechActionItems);
        pushMainTab(k, mechActionItems);
        base.items.all.free.push(overcharge(actor));
        base.items.all.reactions.push(SimpleActionMacros.Brace);

        let pilotActionItmes = getActorActionItems(pilotForMech(actor));
        initTab(base, "pilot");
        pushMainTab("all", pilotActionItmes);
        pushMainTab("pilot", pilotActionItmes);
      }
      if (actor.is_npc()) {
        let items = getNpcActions(actor);
        initTab(base, "npc");
        pushMainTab("all", items);
        pushMainTab("npc", items);
      }
      return base;
    }

    _buildSkills(actor: LancerPILOT): _SubMenuData {
      const skills = actor.items
        .map((x) => x as LancerItem)
        .filter((i): i is LancerSKILL => i.is_skill());
      const bond = actor.system.bond;
      let tabLabels = {
        skill: "Skills",
        bond: "Bonds",
      };
      let items = {
        bond: bondSubMenuData(bond),
        skill: skills.map((skill: LancerSKILL) => {
          const s = skill.system;
          return {
            ...itemSubMenuData(skill),
            cost: `+${s.curr_rank * 2}`,
            description: s.description,
          };
        }),
      };
      return {
        hasTabs: true,
        tabLabels,
        items,
      };
    }

    _buildWeapons(actor: LancerMECH): _SubMenuData {
      let weaponItems = weaponsByMount(actor);
      let tabLabels = {
        attack: "Attacks",
        mounts: "Mounts",
      };
      let items = {
        attack: [
          SimpleActionMacros.Skirmish,
          SimpleActionMacros.Barrage,
          {
            isHeader: true,
            name: "Basic Attacks",
          } as SubMenuHeaderItem,
          actions.basic_attack,
          SimpleActionMacros.Ram,
          SimpleActionMacros.Grapple_Choice,
        ],
        mounts: weaponItems,
      };
      return {
        theme: "red",
        hasTabs: true,
        tabLabels: tabLabels,
        items: items,
      };
    }

    _buildInvades(actor: LancerMECH): _SubMenuData {
      const invades = [...getActorActionItems(actor), ...getActorActionItems(pilotForMech(actor))]
        .map((ai) => ({
          item: ai.item,
          actions: ai.actions.filter((a) => isInvade(a.action)),
        }))
        .filter((ai) => ai.actions.length > 0)
        .flatMap<SubMenuItem>((ai) => [
          {
            isHeader: true,
            name: ai.item.name,
          },
          ...ai.actions.map((a) => a.subMenuItem),
        ]);
      const items: TabbedSubMenuItems = {
        flow: [SimpleActionMacros.Invade_Proper, SimpleActionMacros.Fragment_Signal],
        full: [SimpleActionMacros.Fragment_Signal, ...invades],
      };
      return {
        hasTabs: true,
        tabLabels: {
          flow: "Invade Flow",
          full: "All Invade Options",
        },
        items,
      };
    }

    _buildTechActivations(actor: LancerActor): _SubMenuData {
      // ToDO: We should also add the item as a header for each action/pair of actins.
      let actions: ActionItem[] = [];
      if (actor.is_npc()) {
        actions.push(...getNpcActions(actor));
      }
      if (actor.is_mech()) {
        actions.push(...getActorActionItems(actor));
        let pactions = getActorActionItems(pilotForMech(actor));
        actions.push(...pactions);
      }
      if (actor.is_pilot()) {
        actions.push(...getActorActionItems(actor));
      }
      const keyItems: Record<keyof typeof ActivationLabels, SubMenuItem[]> = Object.fromEntries(
        Object.keys(ActivationLabels).map((k) => [k, []]),
      ) as Record<keyof typeof ActivationLabels, SubMenuItem[]>;
      // I could just use the enum if it weren't for needing to filter it out.
      const tabLabels: Record<keyof typeof ActivationLabels, string> = {
        ...ActivationLabels,
      } as Record<keyof typeof ActivationLabels, string>;
      actions
        .map((ai) => ({
          item: ai.item,
          actions: ai.actions.filter((a) => !isInvade(a.action)),
        }))
        .filter((ai) => ai.actions.length > 0)
        .flatMap((ai) => ai.actions)
        .forEach((at) => {
          const activ = at.action.activation;
          const mapped = RemapAction[activ];
          const k = keyItems[mapped ?? activ];
          if (!k) {
            console.error("Missing key for", at);
            return;
          }
          k.push(at.subMenuItem);
        });
      keyItems.Quick.push(SimpleActionMacros.Deploy_Item);
      // No nice collections way of doing this :(
      // Remove our empties and add in a headers splitter.
      for (const key of Object.keys(keyItems)) {
        const value = keyItems[key];
        if (value == null || value === "" || (Array.isArray(value) && value.length === 0)) {
          delete keyItems[key];
          delete tabLabels[key];
        }
      }
      return {
        tabLabels,
        items: keyItems,
        hasTabs: true,
      };
    }

    override getDefaultAttributes() {
      return [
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
    }

    getTrackableAttributes(actor: LancerActor): TrackableAttribute[] {
      const type = actor.type;
      return attributeLooks[type];
    }

    override getDefaultLayout(): SuperCategory[] {
      return Object.values(Groups);
    }
  }

  api.registerSystemAdapter("lancer", LancerSystemAdapter);
});
