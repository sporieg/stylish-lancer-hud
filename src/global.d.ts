import type {
  LancerActor as LancerActorType,
  LancerMECH as LancerMECHType,
  LancerNPC as LancerNPCType,
  LancerPILOT as LancerPILOTType,
} from "foundryvtt-lancer/actor/lancer-actor";
import type { LancerCombatant as LancerCombatantType } from "foundryvtt-lancer/combat/lancer-combat.js";
import type {
  ActivationType as ActivationTypeType,
  AttackType as AttackTypeType,
  DamageType as DamageTypeType,
  EntryType as EntryTypeType,
  RangeType as RangeTypeType,
} from "foundryvtt-lancer/enums.js";
import type {
  LancerBOND as LancerBONDType,
  LancerFRAME as LancerFRAMEType,
  LancerItem as LancerItemType,
  LancerMECH_WEAPON as LancerMECH_WEAPONType,
  LancerNPC_CLASS as LancerNPC_CLASSType,
  LancerNPC_FEATURE as LancerNPC_FEATUREType,
  LancerSKILL as LancerSKILLType,
  LancerWEAPON_MOD as LancerWEAPON_MODType,
} from "foundryvtt-lancer/item/lancer-item";
import type { ActionData as ActionDataType } from "foundryvtt-lancer/models/bits/action";
import type { LancerToken as LancerTokenType } from "foundryvtt-lancer/token";

declare global {
  type LancerActionData = ActionDataType;
  type ActivationType = ActivationTypeType;
  type AttackType = AttackTypeType;
  type DamageType = DamageTypeType;
  type EntryType = EntryTypeType;
  type LancerActor = LancerActorType;
  type LancerBOND = LancerBONDType;
  type LancerCombatant = LancerCombatantType;
  type LancerFRAME = LancerFRAMEType;
  type LancerItem = LancerItemType;
  type LancerMECH = LancerMECHType;
  type LancerMECH_WEAPON = LancerMECH_WEAPONType;
  type LancerNPC = LancerNPCType;
  type LancerNPC_CLASS = LancerNPC_CLASSType;
  type LancerNPC_FEATURE = LancerNPC_FEATUREType;
  type LancerPILOT = LancerPILOTType;
  type LancerSKILL = LancerSKILLType;
  type LancerToken = LancerTokenType;
  type LancerWEAPON_MOD = LancerWEAPON_MODType;
  type RangeType = RangeTypeType;
}
