import { imgs } from "../images.js";

const COMMAND_DICE_NAME = "Command Dice";
const COMMAND_DICE_FLAG = "commandDiceSourceId";
export const TACTICAL_COORDINATION_LID = "vrf_tactical_coordination_sergeant";
export const COMMAND_RIFLE_LID = "vrf_advanced_combat_rifle_sergeant";
import defaults from "./npcDefaults.js";

type ApplyMarkOptions = Parameters<LancerAutomationsAPI["applyMark"]>[2];
const COMMAND_DICE_EFFECT: ApplyMarkOptions = {
  effect: {
    name: COMMAND_DICE_NAME,
    isCustom: true,
    icon: imgs.lancer.accuracy,
    description: "A seargents command die",
  },
  note: "Just read whatever seargent you put on the field.",
  duration: { label: "indefinite" },
  flagKey: COMMAND_DICE_FLAG,
};

//const t = canvas.tokens.controlled[0];

async function pickDiceTargets(reactorToken: Token, api: LancerAutomationsAPI, count: 1 | 2 = 1) {
  const marked = api.findMarkedTokens(reactorToken, COMMAND_DICE_NAME, {
    flagKey: COMMAND_DICE_FLAG,
  });
  const target = await api.chooseToken(reactorToken, {
    count,
    disposition: "friendly",
    filter: (token) => !marked.some((mark) => mark.id === token.id),
    filterWarning: "Pick someone without a die.",
    title: "Give the cube",
    description: "Gib a buddy a command die",
    icon: "fas fa-dice",
  });
  await api.applyMark(reactorToken, target, COMMAND_DICE_EFFECT);
}

const applyDice: AutomationConfig<TriggerDataOnAttack> = {
  triggers: ["onAttack"],
  triggerSelf: true,
  onlyOnSourceMatch: true,
  triggerOthers: false,
  outOfCombat: false,
  autoActivate: true,
  awaitActivationCompletion: true,
  frequency: "Unlimited",
  activationType: "code",
  evaluate(_triggerType, _triggerData, reactorToken) {
    return game.user.isGM || reactorToken.actor?.isOwner === true;
  },
  async activationCode(_triggerType, triggerData, reactorToken, item, _name, api) {
    const ask = await api.askCard({
      title: "Give command dice?",
      description: `Give <b>A buddy</b> a Command Dice?`,
      item,
      originToken: reactorToken,
      owner: reactorToken,
    });
    if (!ask.confirmed) return;
    await pickDiceTargets(reactorToken, api, 1);
  },
};

const rifleAutomation: AutomationGroup = {
  ...defaults,
  reactions: [applyDice],
};

const tacticalCoordination: AutomationGroup = {
  ...defaults,
  reactions: [
    //On round start, we can activate the item.  Then do something?
    {
      triggers: ["onRoundStart", "onActivation"],
      autoActivate: true,
      activationType: "code",
      onlyOnSourceMatch: true,
      evaluate() {
        console.log("FIND ME--------");
        return true;
      },
      async activationCode(_triggerType, _triggerData, reactorToken, item, _name, api) {
        await pickDiceTargets(reactorToken, api, 2);
      },
    },
  ],
};

export default {
  [COMMAND_RIFLE_LID]: rifleAutomation,
  [TACTICAL_COORDINATION_LID]: tacticalCoordination,
} satisfies Record<string, AutomationGroup>;
