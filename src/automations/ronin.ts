import defaults from "./npcDefaults.js";

const RONIN_MARK_NAME = "Ronin's Mark";
const RONIN_MARK_FLAG = "roninMarkSourceId";
const RONIN_SWORD_LID = "npc-rebake_npcf_carbon_fiber_sword_ronin";

const counterBallisticAutomation: AutomationGroup = {
  ...defaults,
  reactions: [
    {
      triggers: ["onAttack"],
      triggerSelf: false,
      triggerOther: true,
      outOfCombat: false,
      autoActivate: true,
      awaitActivationCompletion: true,
      dispositionFilter: ["hostile"],
      activationType: "code",
      activationMode: "instead",
      evaluate: function (triggerType, triggerData, reactorToken, item, activationName, api) {
        const attacker = triggerData.triggeringToken;
        if (!attacker || triggerData.distanceToTrigger > 5) return false;
        if (!triggerData.isRangedAttack()) return false;
        const marked = api.findMarkedTokens(reactorToken, RONIN_MARK_NAME, {
          flagKey: RONIN_MARK_FLAG,
        });
        return !marked.some((mark) => mark.id === attacker.id);
      },
      activationCode: async function (
        triggerType,
        triggerData,
        reactorToken,
        item,
        activationName,
        api,
      ) {
        const attacker = triggerData.triggeringToken;
        const ask = await api.askCard({
          title: "COUNTER-BALLISTIC SUITE",
          description: `Give <b>${attacker?.name ?? "the attacker"}</b> a Ronin's Mark?`,
          item,
          originToken: reactorToken,
          relatedToken: attacker,
          owner: reactorToken,
        });
        if (!ask.confirmed) return;
        await triggerData.startRelatedFlow();
        await api.clearMarks(reactorToken, RONIN_MARK_NAME, { flagKey: RONIN_MARK_FLAG });
        await api.applyMark(reactorToken, [attacker], {
          effect: {
            name: RONIN_MARK_NAME,
            isCustom: true,
            icon: "modules/lancer-automations/icons/cross-mark.svg",
            description: "Carbon Fiber Sword hits consume this for +1d6 bonus damage.",
          },
          note: "Carbon Fiber Sword hits can consume this for +1d6 bonus damage",
          duration: { label: "indefinite" },
          flagKey: RONIN_MARK_FLAG,
        });
      },
    },
    {
      triggers: ["onHit"],
      triggerSelf: true,
      triggerOther: false,
      outOfCombat: false,
      autoActivate: true,
      awaitActivationCompletion: true,
      activationType: "code",
      activationMode: "instead",
      evaluate: function (triggerType, triggerData, reactorToken, item, activationName, api) {
        if (triggerData.weapon?.system?.lid !== RONIN_SWORD_LID) return false;
        const marked = api.findMarkedTokens(reactorToken, RONIN_MARK_NAME, {
          flagKey: RONIN_MARK_FLAG,
        });
        if (!marked.length) return false;
        return (triggerData.hitTokens ?? []).some((hit) =>
          marked.some((mark) => mark.id === hit.id),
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
        const marked = api.findMarkedTokens(reactorToken, RONIN_MARK_NAME, {
          flagKey: RONIN_MARK_FLAG,
        });
        const target = (triggerData.hitTokens ?? []).find((hit) =>
          marked.some((mark) => mark.id === hit.id),
        );
        if (!target) return;
        const ask = await api.askCard({
          title: "COUNTER-BALLISTIC SUITE",
          description: `Consume the Ronin's Mark on <b>${target.name}</b> for <b>+1d6 bonus damage</b>?`,
          item,
          originToken: reactorToken,
          relatedToken: target,
          owner: reactorToken,
        });
        if (!ask.confirmed) return;
        await api.clearMarks(reactorToken, RONIN_MARK_NAME, { flagKey: RONIN_MARK_FLAG });
        await api.injectBonusToFlowState(triggerData.flowState, {
          name: RONIN_MARK_NAME,
          type: "damage",
          damage: [{ val: "1d6", type: "Kinetic" }],
          applyTo: [target.id],
        });
      },
    },
  ],
};

export default {
  "npc-rebake_npcf_counter-ballistic_suite_ronin": counterBallisticAutomation,
} satisfies Record<string, AutomationGroup>;
