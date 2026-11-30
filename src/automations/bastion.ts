import { whiteIcon } from "./utils.js";

const INTERDICTION_NAME = "Friendly Interdiction";
const INTERDICTION_FLAG = "interdictionSourceId";
const EFFECT_NAME = "DeathCounterBigShield";

function enableShieldVisual(token: any) {
  // Don't add the shield if it already exists on this token
  const existingShield = Sequencer.EffectManager.getEffects({
    object: token,
    name: EFFECT_NAME,
  });

  if (existingShield.length > 0) return;
  return new Sequence()
    .effect("jb2a.shield.01.intro")
    .atLocation(token)
    .waitUntilFinished(-700)
    .scaleToObject(2, { uniform: true })
    .effect("jb2a.shield.01.loop.blue")
    .fadeIn(300)
    .name(EFFECT_NAME)
    .persist()
    .attachTo(token, { bindVisibility: true })
    .scaleToObject(2, { uniform: true })
    .play();
}

function endShieldVisual(token: any) {
  return new Sequence()
    .effect("jb2a.shield.01.outro_explode.blue")
    .atLocation(token)
    .scaleToObject(2, { uniform: true })
    .waitUntilFinished(-400)
    .thenDo(() => Sequencer.EffectManager.endEffects({ object: token, name: EFFECT_NAME }))
    .play();
}

export const deathcounterAutomation: AutomationGroup = {
  category: "NPC (George)",
  itemType: "npc_feature",
  reactions: [
    {
      triggers: [],
      triggerSelf: false,
      triggerOther: false,
      autoActivate: false,
      activationType: "none",
      async onInit(token, item, api) {
        await Sequencer.Preloader.preloadForClients([
          "jb2a.shield.01.intro",
          "jb2a.shield.01.loop.blue",
          "jb2a.shield.01.outro_explode.blue",
        ]);
        await api.ensureLinkedBonus({
          items: [item],
          bonusData: {
            // This bonus data is id'd by the item, which means 2 bastions share the same immunity.
            id: `deathcounter-${item.id}`,
            name: "Deathcounter",
            type: "immunity",
            subtype: "damage",
            damageTypes: ["all"],
            frequency: "round",
            condition: (state, actor, data, context) => {
              if (!state?.item?.is_weapon?.()) return false;
              const entry = (data?.targets ?? []).find(
                (target) => target?.target?.id === context?.ownerTokenId,
              );
              console.log("Bastion Hit?", entry?.hit);
              return entry?.hit === true;
            },
          },
          addOptions: { duration: "constant" },
        });
        await enableShieldVisual(token);
      },
    },
    {
      triggers: ["onRoundStart", "onActivation"],
      /*triggerSelf: false,
      triggerOther: false,*/
      autoActivate: true,
      activationType: "code",
      onlyOnSourceMatch: true,
      evaluate() {
        return true;
      },
      async activationCode(_triggerType, _triggerData, reactorToken) {
        if (_triggerType === "onRoundStart") await enableShieldVisual(reactorToken);
      },
    },
    {
      triggers: ["onDamage"],
      triggerSelf: false,
      triggerOther: false,
      triggerTarget: true,
      outOfCombat: true,
      autoActivate: true,
      activationType: "code",
      activationMode: "instead",
      evaluate(triggerType, triggerData, reactorToken, item) {
        return (triggerData.flowState?.la_extraData?.burnedFrequency ?? []).includes(
          `deathcounter-${item.id}`,
        );
      },
      async activationCode(triggerType, triggerData: TriggerData) {
        await triggerData.startRelatedFlow();
        if ("target" in triggerData) {
          await endShieldVisual(triggerData.target);
        }
      },
    },
  ],
};

// Serialized onto the bonus, so it reads the chosen enemy off the bearer's own mark.
function interdictionAppliesTo(target, state, reactorToken) {
  // @ts-ignore
  const api = game.modules.get("lancer-automations")?.api;
  if (!api || !target?.id) return false;
  return api
    .findEffectsOnToken(reactorToken, "Friendly Interdiction")
    .some((mark) => api.getLAFlag(mark, "interdictionEnemyId") === target.id);
}

async function releaseInterdiction(bearerToken, bastionToken, la) {
  if (!bearerToken?.actor) return;
  await la.removeGlobalBonus(
    bearerToken.actor,
    (bonus) => bonus.context?.ownerTokenId === bastionToken.id,
  );
}

async function clearInterdiction(bastionToken, la) {
  for (const bearer of la.findMarkedTokens(bastionToken, INTERDICTION_NAME, {
    flagKey: INTERDICTION_FLAG,
  }))
    await releaseInterdiction(bearer, bastionToken, la);
}

async function grantInterdiction(bearerToken, bastionToken, enemyToken, item, la) {
  await la.addGlobalBonus(
    bearerToken.actor,
    {
      id: `friendly-interdiction-${bastionToken.id}`,
      name: INTERDICTION_NAME,
      type: "immunity",
      subtype: "resistance",
      damageTypes: ["all"],
      applyToCondition: interdictionAppliesTo,
      context: { ownerTokenId: bastionToken.id },
    },
    {
      duration: "indefinite",
      origin: bastionToken,
      icon: whiteIcon(item.img),
      effectFlags: { [INTERDICTION_FLAG]: bastionToken.id, interdictionEnemyId: enemyToken.id },
    },
  );
}

export const INTERDICTION_LID = "npc-rebake_npcf_friendly_interdiction_bastion";

export const friendlyInterdictionAutomation: AutomationGroup = {
  category: "NPC (George)",
  itemType: "npc_feature",
  reactions: [
    {
      triggers: [],
      triggerSelf: false,
      triggerOther: false,
      autoActivate: false,
      activationType: "none",
      onInit: async function (token, item, api) {
        await api.addItemFlags(item, { hudRange: 1 });
      },
    },
    {
      triggers: ["onUpdate"],
      triggerSelf: true,
      triggerOther: true,
      outOfCombat: true,
      autoActivate: true,
      activationType: "code",
      activationMode: "instead",
      evaluate: function (triggerType, triggerData, reactorToken, item, activationName, api) {
        if (!api.isPositionChange(triggerData.change)) return false;
        const mover = triggerData.triggeringToken;
        const marked = api.findMarkedTokens(reactorToken, INTERDICTION_NAME, {
          flagKey: INTERDICTION_FLAG,
        });
        if (mover?.id !== reactorToken.id && !marked.some((entry) => entry.id === mover?.id))
          return false;
        return marked.some(
          (entry) => entry.id !== reactorToken.id && api.getTokenDistance(reactorToken, entry) > 1,
        );
      },
      activationCode: async function (
        triggerType,
        triggerData,
        reactorToken,
        item,
        activationName,
        api,
      ) {
        const marked = api.findMarkedTokens(reactorToken, INTERDICTION_NAME, {
          flagKey: INTERDICTION_FLAG,
        });
        for (const ally of marked) {
          if (ally.id === reactorToken.id || api.getTokenDistance(reactorToken, ally) <= 1)
            continue;
          await releaseInterdiction(ally, reactorToken, api);
        }
      },
    },
    {
      triggers: ["onActivation"],
      onlyOnSourceMatch: true,
      actionType: "Protocol",
      triggerSelf: true,
      triggerOther: false,
      outOfCombat: true,
      autoActivate: true,
      awaitActivationCompletion: true,
      activationType: "code",
      activationMode: "instead",
      activationCode: async function (
        triggerType,
        triggerData,
        reactorToken,
        item,
        activationName,
        api,
      ) {
        const presetAllyId = triggerData.extraData?.interdictionAlly;
        let ally: Token = presetAllyId ? (canvas.tokens.get(presetAllyId) ?? null) : null;
        if (!presetAllyId) {
          const chosenAlly = await api.chooseToken(reactorToken, {
            count: 1,
            range: 1,
            includeSelf: false,
            disposition: "friendly",
            //allowEmptyConfirm: true,
            title: "FRIENDLY INTERDICTION",
            description: "Choose one adjacent allied character to protect, or confirm with none.",
            icon: "modules/lancer-automations/icons/brace.svg",
          });
          ally = chosenAlly?.[0] ?? null;
        }

        const chosenEnemy = await api.chooseToken(reactorToken, {
          count: 1,
          includeSelf: false,
          filter: (target) => api.hasLineOfSight(reactorToken, target),
          filterWarning: "No line of sight",
          title: "FRIENDLY INTERDICTION",
          description: "Choose the character to gain <b>Resistance</b> from.",
          icon: "modules/lancer-automations/icons/brace.svg",
        });
        const enemy = chosenEnemy?.[0];
        if (!enemy) return;

        await clearInterdiction(reactorToken, api);
        await grantInterdiction(reactorToken, reactorToken, enemy, item, api);
        if (ally) await grantInterdiction(ally, reactorToken, enemy, item, api);
      },
    },
  ],
};

export const fearlessDefenderAutomation: AutomationGroup = {
  category: "NPC (George)",
  itemType: "npc_feature",
  reactions: [
    {
      triggers: ["onDamage"],
      actionType: "Reaction",
      frequency: "1/Round",
      triggerSelf: false,
      triggerOther: true,
      outOfCombat: false,
      autoActivate: true,
      awaitActivationCompletion: true,
      checkReaction: true,
      activationType: "code",
      activationMode: "instead",
      evaluate: function (triggerType, triggerData, reactorToken, item, activationName, api) {
        const ally = triggerData.target;
        if (!ally || ally.id === reactorToken.id) return false;
        if (api.hasStatus(reactorToken, "immobilized", "slow", "stunned")) return false;
        if (!(triggerData.damages ?? []).some((amount) => Number(amount) > 0)) return false;
        if (api.getTokenDistance(reactorToken, ally) > 5) return false;
        return api.isFriendly(reactorToken, ally);
      },
      activationCode: async function (
        triggerType,
        triggerData,
        reactorToken,
        item,
        activationName,
        api,
      ) {
        const ally = triggerData.target;
        const entry = (triggerData.flowState?.data?.targets ?? []).find(
          (candidate) => candidate?.target?.id === ally.id,
        );
        const redirected = (entry?.damage ?? [])
          .map((damage) => ({
            val: String(damage.amount ?? damage.val ?? 0),
            type: damage.type,
          }))
          .filter((damage) => Number(damage.val) > 0);
        if (!redirected.length) return;

        const summary = redirected.map((damage) => `${damage.val} ${damage.type}`).join(" + ");
        const ask = await api.askCard({
          title: "FEARLESS DEFENDER",
          description: `<b>${ally.name}</b> is taking ${summary}. Take it instead?`,
          item,
          originToken: ally,
          relatedToken: reactorToken,
          owner: reactorToken,
          yesText: "Intercept",
          yesIcon: "fas fa-shield-halved",
          noText: "Stand down",
        });
        if (!ask.confirmed) return;
        await triggerData.startRelatedFlowToReactor(ask.responderIds[0]);

        await api.moveTokenRuler(reactorToken, {
          free: true,
          title: "FEARLESS DEFENDER",
          description: `Move <b>${reactorToken.name}</b> to a space adjacent to <b>${ally.name}</b>.`,
        });

        for (const damage of entry.damage ?? []) {
          if (damage.amount !== undefined) damage.amount = 0;
          if (damage.val !== undefined) damage.val = 0;
        }

        // Actor-sourced roll, so it carries no weapon and never reads as a hit on the Bastion.
        await api.executeDamageRoll(
          triggerData.triggeringToken,
          [reactorToken],
          null,
          null,
          `Fearless Defender - intercepted for ${ally.name}`,
          { damage: redirected },
        );

        const interdiction = api.findItemByLid(reactorToken.actor, INTERDICTION_LID);
        if (interdiction)
          await api.executeItemActivation(interdiction, {}, { interdictionAlly: ally.id });
      },
    },
  ],
};

function buildSiegeGuardianAuraCallback(api: LancerAutomationsAPI) {
  return async (token: any, parent: any, aura: any, options: any) => {
    if (options.isPreview || !api || !token?.actor || token.id === parent.id) return;

    if (!options.hasEntered) {
      await api.removeGlobalBonus(
        token.actor,
        (bonus) => bonus.context?.ownerTokenId === parent.id,
      );
      return;
    }
    if (!api.isFriendly(parent, token)) return;

    await api.addGlobalBonus(
      token.actor,
      {
        id: `siege-guardian-${parent.id}`,
        name: "Siege Guardian",
        type: "immunity",
        subtype: "resistance",
        damageTypes: ["all"],
        condition: (state) => {
          const weapon = state?.item;
          const profile = weapon?.currentProfile?.();
          const ranges =
            weapon?.rangesFor?.(profile) ?? profile?.range ?? weapon?.system?.range ?? [];
          return ranges.some((range) =>
            ["line", "cone", "burst", "blast"].includes(String(range?.type ?? "").toLowerCase()),
          );
        },
        context: { ownerTokenId: parent.id },
      },
      { duration: "indefinite" },
    );
  };
}

/** @type {AutomationGroup} */
export const siegeGuardianAutomation = {
  category: "NPC (George)",
  itemType: "npc_feature",
  reactions: [
    {
      triggers: [],
      triggerSelf: false,
      triggerOther: false,
      autoActivate: false,
      activationType: "none",
      onInit: async function (token, item, api) {
        await api.ensureAura(item, {
          name: "Siege Guardian",
          radius: 1,
          elevationAware: true,
          macros: [{ function: buildSiegeGuardianAuraCallback(api) }],
        });
      },
    },
  ],
};

export default {
  "npc-rebake_npcf_fearless_defender_bastion": fearlessDefenderAutomation,
  "npc-rebake_npcf_deathcounter_bastion": deathcounterAutomation,
  [INTERDICTION_LID]: friendlyInterdictionAutomation,
} satisfies Record<string, AutomationGroup>;
