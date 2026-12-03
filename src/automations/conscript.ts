import defaults from "./npcDefaults.js";

function adjacentAllyHit(
  triggerData: TriggerDataOnHit,
  reactorToken: Token,
  api: LancerAutomationsAPI,
) {
  return triggerData.targets?.find(
    ({ target }) =>
      target &&
      target.id !== reactorToken.id &&
      api.isFriendly(reactorToken, target) &&
      api.getTokenDistance(reactorToken, target) <= 1,
  );
}

const onHit: AutomationConfig<TriggerDataOnHit> = {
  triggers: ["onHit"],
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
  evaluate(_triggerType, triggerData, reactorToken, _item, _activationName, api) {
    return !!adjacentAllyHit(triggerData, reactorToken, api);
  },
  async activationCode(_triggerType, triggerData, reactorToken, item, _activationName, api) {
    const hit = adjacentAllyHit(triggerData, reactorToken, api);
    if (!hit) return;
    const ally = hit.target;
    if (!ally) return;

    const ask = await api.askCard({
      title: "BULLET CATCHER",
      description: `Redirect the hit against <b>${ally.name}</b> to <b>${reactorToken.name}</b>?`,
      item,
      originToken: ally,
      relatedToken: reactorToken,
      owner: reactorToken,
      yesText: "Intercept",
      yesIcon: "fas fa-shield-halved",
      noText: "Let the ally take the hit",
    });
    if (!ask.confirmed) return;
    hit.target = reactorToken;
  },
};

const bulletCatcherAutomation: AutomationGroup = {
  ...defaults,
  reactions: [onHit],
};

export default {
  "conscript-npc-rebake_npcf_bullet_catcher_conscript": bulletCatcherAutomation,
} satisfies Record<string, AutomationGroup>;
