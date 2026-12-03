type AutomationBonus = Parameters<LancerAutomationsAPI["addGlobalBonus"]>[1];

const ONE_TURN_BONUS_OPTIONS = (
  token: Token,
): NonNullable<Parameters<LancerAutomationsAPI["addGlobalBonus"]>[2]> => ({
  duration: "indefinite" as const,
  durationTurns: 1,
  origin: token.id,
  consumption: {
    trigger: ["onMiss", "onPreDamage", "onTurnEnd"] as TriggerType[],
    originId: token.id,
    role: "source",
  },
});

const automationReactionOptions = {
  actionType: "Automation",
  activationMode: "instead" as const,
  activationType: "code" as const,
  autoActivate: true,
  awaitActivationCompletion: false,
  checkReaction: false,
  checkUsage: false,
  frequency: "Unlimited",
  onlyOnSourceMatch: false,
  outOfCombat: false,
  sceneReactor: "off" as const,
  triggerEnvironment: false,
  triggerOther: false,
  triggerSelf: true,
  triggerTarget: false,
};

const aggressiveHeatBleed: AutomationConfig = {
  ...automationReactionOptions,
  reactionPath: "ranks[0]",
  category: "PC (George)",
  triggers: ["onTurnStart", "onAttack", "onTechAttack"],
  evaluate(triggerType, _triggerData, reactorToken, _item, _activationName, api) {
    const firstAttack = api.getTokenFlags(reactorToken, "firstAttack") ?? true;
    const firstTechAttack = api.getTokenFlags(reactorToken, "firstTechAttack") ?? true;
    const isCurrentTurn = game.combat?.combatant?.token?.id === reactorToken.id;
    const isInDangerZone = api.inDangerZone(reactorToken);

    if (firstAttack && firstTechAttack && isCurrentTurn && isInDangerZone) return true;
    return triggerType === "onTurnStart";
  },
  async activationCode(triggerType, _triggerData, reactorToken, _item, _activationName, api) {
    if (triggerType === "onTurnStart") {
      await api.addTokenFlags(reactorToken, {
        firstAttack: true,
        firstTechAttack: true,
      });
      return;
    }

    if (triggerType === "onAttack") {
      await api.addTokenFlags(reactorToken, { firstAttack: false });
    } else if (triggerType === "onTechAttack") {
      await api.addTokenFlags(reactorToken, { firstTechAttack: false });
    }

    await api.addGlobalBonus(
      reactorToken.actor,
      {
        name: "Aggressive Heat Bleed",
        type: "damage",
        uses: 1,
        damageMode: "add",
        damage: [{ val: "2", type: "Heat" }],
        consumeOnUsage: true,
      },
      ONE_TURN_BONUS_OPTIONS(reactorToken),
    );
  },
};

const fusionHemorrhage: AutomationConfig = {
  ...automationReactionOptions,
  reactionPath: "ranks[1]",
  category: "PC (George)",
  triggers: ["onTurnStart", "onAttack"],
  evaluate(triggerType, _triggerData, reactorToken, _item, _activationName, api) {
    const firstAttack = api.getTokenFlags(reactorToken, "firstAttack") ?? true;
    const isCurrentTurn = game.combat?.combatant?.token?.id === reactorToken.id;
    const isInDangerZone = api.inDangerZone(reactorToken);

    if (triggerType === "onTurnStart") return true;
    return firstAttack && isCurrentTurn && isInDangerZone;
  },
  async activationCode(triggerType, _triggerData, reactorToken, _item, _activationName, api) {
    if (triggerType === "onTurnStart") {
      await api.addTokenFlags(reactorToken, { firstAttack: true });
      return;
    }

    await api.addTokenFlags(reactorToken, { firstAttack: false });
    await api.addGlobalBonus(
      reactorToken.actor,
      {
        name: "Change Damage Type",
        type: "damage",
        uses: 1,
        rollTypes: ["all"],
        damageMode: "change_type",
        damage: [
          { from: "Kinetic", to: "Energy" },
          { from: "Explosive", to: "Energy" },
        ],
        consumeOnUsage: true,
      } as unknown as AutomationBonus,
      ONE_TURN_BONUS_OPTIONS(reactorToken),
    );
    await api.addGlobalBonus(
      reactorToken.actor,
      {
        name: "Fusion Hemorrhage",
        type: "damage",
        uses: 1,
        damageMode: "add",
        damage: [{ val: "1d6", type: "Energy" }],
        consumeOnUsage: true,
      },
      ONE_TURN_BONUS_OPTIONS(reactorToken),
    );
  },
};

const fuelRodGun: AutomationConfig = {
  ...automationReactionOptions,
  category: "PC (George)",
  reactionPath: "profiles[0]",
  triggers: ["onAttack"],
  onlyOnSourceMatch: true,
  outOfCombat: true,
  checkUsage: true,
  evaluate() {
    return true;
  },
  async activationCode(_triggerType, _triggerData, reactorToken) {
    const actor = reactorToken.actor as LancerMECH | null;
    if (!actor) return;

    await actor.update({
      "system.heat.value": Math.max(actor.system.heat.value - 4, 0),
    });
  },
};

export default {
  t_nuclear_cavalier: {
    itemType: "any",
    reactions: [aggressiveHeatBleed, fusionHemorrhage],
  },
  mw_fuel_rod_gun: {
    itemType: "any",
    reactions: [fuelRodGun],
  },
} satisfies Record<string, AutomationGroup>;
