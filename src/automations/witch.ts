import defaults from "./npcDefaults.js";

const blindAutomation: AutomationGroup = {
  ...defaults,
  reactions: [
    {
      triggers: ["onTechHit"],
      isReaction: false,
      actionType: "Automation",
      frequency: "Unlimited",
      autoActivate: true,
      awaitActivationCompletion: true,
      onlyOnSourceMatch: true,
      sceneReactor: "off",
      activationType: "code",
      activationMode: "instead",
      triggerSelf: true,
      triggerOther: false,
      triggerTarget: false,
      triggerEnvironment: false,
      outOfCombat: true,
      evaluate() {
        return true;
      },
      async activationCode(_triggerType, triggerData, reactorToken, item, _activationName, api) {
        for (const hit of triggerData.targets ?? []) {
          const target = hit?.target;
          if (!target?.actor) continue;

          await api.executeDamageRoll(
            reactorToken,
            [target],
            String(api.tierValue(reactorToken, [2, 3, 4])),
            "Heat",
            "Blind",
          );
          const danger = api.hasStatus(target, "dangerzone");
          const saves = await api.executeSaveVsEffect([target], {
            stat: "SYSTEMS",
            title: "Blind",
            origin: reactorToken,
            difficulty: danger ? 1 : 0,
            cardDescription:
              "Danger Zone: +1 Difficulty. Failure limits line of sight to adjacent spaces; success causes Impaired.",
          });
          if (!saves?.[0]?.result?.completed) continue;

          if (saves[0].passed) {
            await api.applyEffectsToTokens(
              {
                tokens: [target],
                effectNames: ["impaired"],
                note: "Blind",
                duration: api.untilEndOfTurn(target, 1),
              },
              { rebakedWitchBlind: item.id },
            );
          } else {
            await api.applyEffectsToTokens(
              {
                tokens: [target],
                effectNames: ["blind"],
                note: "Can draw line of sight only to adjacent spaces.",
                duration: api.untilEndOfTurn(target, 1),
              },
              { rebakedWitchBlind: item.id },
            );
          }
        }
      },
    },
  ],
};

const blurReact: AutomationConfig<TriggerDataOnInitAttack | TriggerDataOnInitTechAttack> = {
  triggers: ["onInitAttack", "onInitTechAttack", "onTechAttack", "onAttack"],
  isReaction: false,
  actionType: "Automation",
  frequency: "Unlimited",
  autoActivate: true,
  awaitActivationCompletion: true,
  onlyOnSourceMatch: false,
  sceneReactor: "off",
  activationType: "code",
  activationMode: "instead",
  triggerSelf: false,
  triggerOther: false,
  triggerTarget: true,
  triggerEnvironment: false,
  outOfCombat: true,
  evaluate(_triggerType, triggerData, reactorToken, _item, _activationName, api) {
    const attacker = triggerData.triggeringToken;
    const attackerDanger =
      !!attacker?.actor && attacker.id !== reactorToken.id && api.hasStatus(attacker, "dangerzone");
    const isTargetted =
      triggerData.isTarget ??
      [...(triggerData.hitTokens ?? []), ...(triggerData.targets ?? [])].some(
        (target) => target.id === reactorToken.id,
      );
    return attackerDanger && isTargetted;
  },
  async activationCode(triggerType, triggerData, reactorToken, item, _activationName, api) {
    if (triggerType === "onTechAttack" || triggerType === "onAttack") {
      item.beginSystemFlow();
    } else {
      await api.injectBonusToFlowState(triggerData.flowState, {
        id: "rebaked-witch-blur-" + item.id,
        name: "Blur — Invisible against Danger Zone attacker",
        type: "target_modifier",
        subtype: "invisible",
        applyTo: [reactorToken.id],
        rollTypes: ["attack", "tech_attack"],
      });
    }
  },
};

const blurAutomation: AutomationGroup = {
  ...defaults,
  reactions: [blurReact],
};

const chainAutomation: AutomationGroup = {
  ...defaults,
  reactions: [
    {
      triggers: [
        "onTechHit",
        "onMove",
        "onInvoluntaryMove",
        "onStatusApplied",
        "onDestroyed",
        "onTokenRemoved",
        "onExitCombat",
      ],
      isReaction: false,
      actionType: "Automation",
      frequency: "Unlimited",
      autoActivate: true,
      awaitActivationCompletion: true,
      onlyOnSourceMatch: false,
      sceneReactor: "off",
      activationType: "code",
      activationMode: "instead",
      triggerSelf: true,
      triggerOther: true,
      triggerTarget: false,
      triggerEnvironment: false,
      outOfCombat: true,
      evaluate(triggerType, triggerData: any, reactorToken, item) {
        const subject = triggerData.triggeringToken;
        if (triggerType === "onTechHit") {
          return (
            subject?.id === reactorToken.id &&
            triggerData.techItem?.system?.lid === item.system?.lid
          );
        }
        if (["onDestroyed", "onExitCombat", "onStatusApplied"].includes(triggerType)) {
          return (
            subject?.id === reactorToken.id &&
            (triggerType !== "onStatusApplied" ||
              String(triggerData.statusId ?? "").toLowerCase() === "stunned")
          );
        }
        if (!["onMove", "onInvoluntaryMove", "onTokenRemoved"].includes(triggerType)) {
          return false;
        }
        if (!subject) return false;

        return canvas.scene.templates.some((zone) => {
          const mark = (zone as any).getFlag("lancer-automations", "rebakedWitchChain");
          return (
            mark?.ownerActorUuid === reactorToken.actor?.uuid &&
            (mark.targetId === subject.id || reactorToken.id === subject.id)
          );
        });
      },
      async activationCode(_triggerType, triggerData, reactorToken, item, _activationName, api) {
        const gmId = api.getActiveGMId();
        if (!gmId || !game.users.get(gmId)?.active) {
          ui.notifications.warn("Chain requires an active GM.");
          return;
        }
        await triggerData.sendMessageToReactor(
          {
            event: _triggerType,
            targetIds:
              _triggerType === "onTechHit"
                ? (triggerData.targets ?? []).map((entry) => entry?.target?.id).filter(Boolean)
                : [],
            subjectId: triggerData.triggeringToken?.id,
          },
          gmId,
          { wait: true },
        );
      },
      async onMessage(_triggerType, data, reactorToken, item, _activationName, api) {
        if (!game.user.isGM) return false;

        const getChainMark = (zone: any) => zone.getFlag("lancer-automations", "rebakedWitchChain");
        const own = () =>
          canvas.scene.templates.filter(
            (zone) => getChainMark(zone)?.ownerActorUuid === reactorToken.actor?.uuid,
          );
        const clear = async (zones) => {
          for (const zone of zones) {
            const mark = getChainMark(zone);
            const target = canvas.tokens.get(mark.targetId);
            if (target?.actor) {
              await api.removeEffectsByNameFromTokens({
                tokens: [target],
                effectNames: ["Chain"],
                extraFlags: { rebakedWitchChainZone: zone.id },
                notify: false,
              });
            } else if (mark.targetActorUuid) {
              const actor: any = await fromUuid(mark.targetActorUuid);
              const ids = Array.from((actor?.effects ?? []) as any[])
                .filter(
                  (effect) =>
                    effect.name === "Chain" &&
                    effect.getFlag("lancer-automations", "rebakedWitchChainZone") === zone.id,
                )
                .map((effect) => effect.id);
              if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
            }
            await zone.delete();
          }
        };

        if (
          ["onDestroyed", "onExitCombat", "onStatusApplied"].includes(data.event) ||
          (data.event === "onTokenRemoved" && data.subjectId === reactorToken.id)
        ) {
          await clear(own());
          return true;
        }

        if (data.event === "onTechHit") {
          for (const targetId of data.targetIds ?? []) {
            const target = canvas.tokens.get(targetId);
            if (!target?.actor) continue;

            const placed = await api.placeZone(target, {
              type: "Blast",
              size: 0,
              range: 3,
              count: 1,
              title: "CHAIN — ANCHOR",
              centerLabel: "CHAIN",
              fillColor: "#654f83",
              borderColor: "#c7a7ef",
              description:
                "GM: mark a space within Range 3 of " +
                target.name +
                ". The target suffers Heat and Jammed if it moves more than 3 spaces from this point.",
            });
            const zone = placed?.[0]?.template;
            if (!zone) continue;

            const size = canvas.grid.size;
            const anchor = {
              document: {
                x: zone.x - size / 2,
                y: zone.y - size / 2,
                width: 1,
                height: 1,
                elevation: zone.elevation ?? 0,
                getCenterPoint: () => ({ x: zone.x, y: zone.y }),
              },
            };
            if (api.getMinGridDistance(target, anchor as any, null, false) > 3) {
              await zone.delete();
              ui.notifications.warn("Chain anchor must be within Range 3 of the target.");
              continue;
            }

            await clear(own().filter((old) => getChainMark(old)?.targetId === target.id));
            await (zone as any).setFlag("lancer-automations", "rebakedWitchChain", {
              ownerActorUuid: reactorToken.actor.uuid,
              ownerTokenId: reactorToken.id,
              targetId: target.id,
              targetActorUuid: target.actor.uuid,
              itemId: item.id,
            });
            await api.applyEffectsToTokens(
              {
                tokens: [target],
                effectNames: [{ name: "Chain", icon: item.img, isCustom: true }],
                note: "Moving more than 3 spaces from the marked point deals tier Heat and Jammed, then ends Chain.",
                duration: { label: "indefinite" },
              },
              { rebakedWitchChainZone: zone.id },
            );
          }
          return true;
        }

        const zones = own().filter((zone) => getChainMark(zone)?.targetId === data.subjectId);
        if (data.event === "onTokenRemoved") {
          await clear(zones);
          return true;
        }

        const subject = canvas.tokens.get(data.subjectId);
        if (!subject?.actor) return false;
        for (const zone of zones) {
          const size = canvas.grid.size;
          const anchor = {
            document: {
              x: zone.x - size / 2,
              y: zone.y - size / 2,
              width: 1,
              height: 1,
              elevation: zone.elevation ?? 0,
              getCenterPoint: () => ({ x: zone.x, y: zone.y }),
            },
          };
          if (api.getMinGridDistance(subject, anchor as any, null, false) <= 3) continue;

          await clear([zone]);
          await api.executeDamageRoll(
            reactorToken,
            [subject],
            String(api.tierValue(reactorToken, [2, 3, 4])),
            "Heat",
            "Chain",
          );
          await api.applyEffectsToTokens(
            {
              tokens: [subject],
              effectNames: ["jammed"],
              note: "Chain",
              duration: api.untilEndOfTurn(subject, 1),
            },
            { rebakedWitchChainSource: item.id },
          );
        }
        return true;
      },
    },
  ],
};

const darkCloudAutomation: AutomationGroup = {
  ...defaults,
  reactions: [
    {
      triggers: ["onPreDamage"],
      isReaction: false,
      actionType: "Automation",
      frequency: "Unlimited",
      autoActivate: true,
      awaitActivationCompletion: true,
      onlyOnSourceMatch: false,
      sceneReactor: "off",
      activationType: "code",
      activationMode: "instead",
      triggerSelf: true,
      triggerOther: false,
      triggerTarget: false,
      triggerEnvironment: false,
      outOfCombat: true,
      evaluate(_triggerType, triggerData, reactorToken, _item, _activationName, api) {
        if (
          triggerData.triggeringToken?.id !== reactorToken.id ||
          triggerData.actionName !== "Tear Down"
        )
          return false;
        const damage = triggerData.flowState?.data?.damage ?? [];
        if (
          damage.length !== 1 ||
          String(damage[0]?.val) !== "4" ||
          String(damage[0]?.type).toLowerCase() !== "heat"
        )
          return false;

        const marked = api.findMarkedTokens(reactorToken, "Tear Down", {
          flagKey: "tearDownWitchId",
        });
        return (triggerData.targets ?? []).some(
          (target) =>
            marked.some((entry) => entry.id === target.id) && api.hasStatus(target, "dangerzone"),
        );
      },
      activationCode(_triggerType, triggerData, reactorToken, _item, _activationName, api) {
        const marked = api.findMarkedTokens(reactorToken, "Tear Down", {
          flagKey: "tearDownWitchId",
        });
        for (const target of triggerData.targets ?? []) {
          if (
            !marked.some((entry) => entry.id === target.id) ||
            !api.hasStatus(target, "dangerzone")
          )
            continue;
          triggerData.flowState.injectBonus({
            name: "Dark Cloud — Tear Down Heat",
            type: "damage",
            damageMode: "add",
            damage: [{ val: "3", type: "Heat" }],
            applyTo: [target.id],
            rollTypes: ["damage"],
          });
        }
      },
    },
  ],
};

const immolateAutomation: AutomationGroup = {
  ...defaults,
  reactions: [
    {
      triggers: ["onTechHit", "onTechMiss"],
      isReaction: false,
      actionType: "Automation",
      frequency: "Unlimited",
      autoActivate: true,
      awaitActivationCompletion: true,
      onlyOnSourceMatch: true,
      sceneReactor: "off",
      activationType: "code",
      activationMode: "instead",
      triggerSelf: true,
      triggerOther: false,
      triggerTarget: false,
      triggerEnvironment: false,
      outOfCombat: true,
      evaluate() {
        return true;
      },
      async activationCode(
        triggerType,
        triggerData: any,
        reactorToken,
        item,
        _activationName,
        api,
      ) {
        const targets: Token[] = [
          ...new Set<Token>(
            (triggerData.targets ?? [])
              .map((entry: any) => entry?.target)
              .filter((target: any) => target?.actor),
          ),
        ];
        for (const target of targets) {
          if (triggerType === "onTechMiss") {
            await api.executeDamageRoll(reactorToken, [target], "2", "Heat", "Immolate — Miss");
            await api.applyEffectsToTokens(
              {
                tokens: [target],
                effectNames: ["impaired"],
                note: "Immolate",
                duration: api.untilEndOfTurn(target, 1),
              },
              { rebakedWitchImmolate: item.id },
            );
            continue;
          }

          const heat = Math.max(0, Number((target.actor as any).system?.heat?.value ?? 0));
          if (heat > 0) {
            await api.executeDamageRoll(reactorToken, [target], String(heat), "Burn", "Immolate");
          }
          if (!api.hasStatus(target, "dangerzone") || heat <= 0) continue;

          const splash = await api.chooseToken(target, {
            title: "IMMOLATE — DANGER ZONE SPLASH",
            count: -1,
            range: 2,
            includeSelf: true,
            soft: true,
            description:
              "GM: select any characters within Burst 2 of " +
              target.name +
              " to make Systems saves against half the primary target's Burn (rounded up).",
          });
          const damage = Math.ceil(heat / 2);
          for (const other of splash ?? []) {
            if (!other?.actor || api.getMinGridDistance(target, other) > 2) continue;
            const saves = await api.executeSaveVsEffect([other], {
              stat: "SYSTEMS",
              title: "Immolate — Splash",
              origin: reactorToken,
              cardDescription: "Failure: take " + damage + " Burn.",
            });
            if (!saves?.[0]?.result?.completed || saves[0].passed) continue;
            await api.executeDamageRoll(
              reactorToken,
              [other],
              String(damage),
              "Burn",
              "Immolate — Splash",
            );
          }
        }
      },
    },
  ],
};

export default {
  "npc-rebake_npcf_blind_witch": blindAutomation,
  "npc-rebake_npcf_blur_witch": blurAutomation,
  "npc-rebake_npcf_chain_witch": chainAutomation,
  "npc-rebake_npcf_dark_cloud_witch": darkCloudAutomation,
  "npc-rebake_npcf_immolate_witch": immolateAutomation,
} satisfies Record<string, AutomationGroup>;
