import {
  STAGES,
  STAGE_CHECKIN_CONFIG,
  getWishesForStage,
  getAllWishDefsForStage,
  rollWishesForStage,
  kinkTwist,
  pr,
  wantReceiveOralPrompt,
  buildStage1Cards,
  buildStage2Cards,
  buildStage2KinkPauseCard,
  buildStage2CouchMoveCard,
  buildBedPrepCard,
  buildCatchupUndressCard,
  buildPartnerAnchorCard,
  buildSensualPauseCard,
  buildGroupChainCard,
  buildFourWayScene,
  buildBareScene,
  buildChainCard,
  buildStage3TouchScene,
  buildStage3KissScene,
  buildStage3TopOffCard,
  buildStage3EdgeTeaseCard,
  buildStage3RiskCard,
  buildStage3FallbackCoupleCard,
  buildStage4UnderwearTeaseScene,
  buildStage4UnderwearGrindScene,
  buildStage4SlowStripScene,
  buildStage4UpperBodyScene,
  buildStage4HandsScene,
  buildStage4RiskCard,
  buildStage4SameRoomCard,
  buildStage5LipTeaseBridge,
  buildStage5OralScene,
  buildStage5IntimateMixScene,
  buildStage5RiskCard,
  buildStage5SameRoomOralCard,
  buildStage6ThresholdBridge,
  buildStage6SexScene,
  buildStage6SameRoomSexCard,
  buildStage6SlowMoCard,
  buildStage6RiskCard,
  buildStage7PlayerClimaxCard,
  buildStage7WatchedCard,
  buildStage7AftercareCard,
  buildWishCard,
  buildKinkCards,
} from './cards.js';

export const PLAYER_COLORS = ['#e6b887', '#9cc4b2', '#df93a2', '#d99873'];

export function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createPlayersFromInput(list) {
  return list.map((p, idx) => ({
    id: `p${idx + 1}`,
    name: p.name.trim(),
    coupleId: idx < 2 ? 1 : 2,
    pronoun: p.pronoun || 'f',
    color: PLAYER_COLORS[idx],
  }));
}

export function createInitialState(players, { reunion = false } = {}) {
  const baseContact = {};
  const clothing = {};
  const skinLimit = {};
  for (const a of players) {
    clothing[a.id] = 3;
    skinLimit[a.id] = 3;
    baseContact[a.id] = {};
    for (const b of players) {
      if (a.id === b.id) continue;
      baseContact[a.id][b.id] = 'yes';
    }
  }

  const seedBase = Math.floor(Math.random() * 4);
  const state = {
    players,
    stage: 1,
    reunion: Boolean(reunion),
    seedBase,
    baseContact,
    clothing,
    skinLimit,
    kinks: Object.fromEntries(players.map((p) => [p.id, {}])),
    kinksAsked: false,
    wishes: { 2: {}, 3: {}, 4: {}, 5: {}, 6: {}, 7: {} },
    stageWishOffers: {},
    matchedChains: { 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] },
    checkins: { 2: {}, 3: {}, 4: {}, 5: {}, 6: {}, 7: {} },
    unlockedAnchors: [],
    seenCardIds: [],
    focusCounts: Object.fromEntries(players.map((p) => [p.id, 0])),
    queue: [],
    cardIndex: 0,
    completedCards: 0,
    soundEnabled: true,
    usingSofter: false,
  };
  state.queue = buildStageQueue(state, 1);
  return state;
}

// Rolls 4 fresh rotating Geheimwünsche once per check-in round so all 4 players see the exact same 4 chips!
export function prepareWishOffersForStage(state, stage, { forceFresh = false } = {}) {
  if (!state.stageWishOffers) state.stageWishOffers = {};
  const prevKeys = state.stageWishOffers[stage] || [];
  if (!forceFresh && prevKeys.length > 0) return prevKeys;
  const groupKinks = computeActiveKinks(state);
  const rolled = rollWishesForStage(stage, groupKinks, prevKeys);
  const keys = rolled.map((w) => w.key);
  state.stageWishOffers[stage] = keys;
  return keys;
}

export function getPartner(players, playerId) {
  const me = players.find((p) => p.id === playerId);
  if (!me) return null;
  return players.find((p) => p.coupleId === me.coupleId && p.id !== me.id) || null;
}

export function getCrossCouplePlayers(players, playerId) {
  const me = players.find((p) => p.id === playerId);
  if (!me) return [];
  return players.filter((p) => p.coupleId !== me.coupleId);
}

export function getCrossCouplePairs(players) {
  const c1 = players.filter((p) => p.coupleId === 1);
  const c2 = players.filter((p) => p.coupleId === 2);
  const pairs = [];
  for (const a of c1) {
    for (const b of c2) {
      pairs.push([a, b]);
    }
  }
  return pairs;
}

export function getOpenCrossPairs(state) {
  return getCrossCouplePairs(state.players).filter(
    ([a, b]) => state.baseContact[a.id]?.[b.id] !== 'no' && state.baseContact[b.id]?.[a.id] !== 'no'
  );
}

export function setBaseContact(state, fromId, targetMap) {
  state.baseContact[fromId] = { ...state.baseContact[fromId], ...targetMap };
}

export function setBaseKinks(state, playerId, kinksMap) {
  if (!kinksMap) return;
  state.kinks[playerId] = { ...(state.kinks[playerId] || {}), ...kinksMap };
}

export function markKinksAsked(state) {
  state.kinksAsked = true;
}

export function markBaseCheckinComplete(state) {
  // Base check-in now stays ultra-fast (contact openness only); Kinks are asked once halfway through Stage 2!
  return state;
}

// Enriches the remaining second half of Stage 2 immediately after the mid-Stage-2 Kinks pause
export function enrichStage2AfterKinks(state) {
  if (!state || state.stage !== 2) return;
  const openCrossPairs = getOpenCrossPairs(state);
  const activeKinks = computeActiveKinks(state);
  const matchedWishesNow = new Set(computeMatchedWishes(state, 2).map((w) => w.key));
  const kinkCards = buildKinkCards(2, state.players, activeKinks, openCrossPairs, getPartner, state.seenCardIds, matchedWishesNow, state.kinks);
  if (kinkCards.length === 0) return;

  const existingIds = new Set(state.queue.map((c) => c.id));
  const freshKinks = shuffle(kinkCards).filter((c) => !existingIds.has(c.id)).slice(0, 2);
  if (freshKinks.length === 0) return;

  // Insert right after the current card (before s2_move_couch if present) while keeping queue <= 12
  const insertAt = Math.min(state.cardIndex + 1, state.queue.length);
  const before = state.queue.slice(0, insertAt);
  const after = state.queue.slice(insertAt);
  const couchIdx = after.findIndex((c) => c.id === 's2_move_couch');
  const couchCard = couchIdx >= 0 ? after.splice(couchIdx, 1)[0] : null;
  const combinedAfter = smartMixQueue([...freshKinks, ...after]);
  const room = Math.max(1, 12 - before.length - (couchCard ? 1 : 0));
  state.queue = dedupeRound([...before, ...combinedAfter.slice(0, room), ...(couchCard ? [couchCard] : [])]);
}

export function setAllClothingLevel(state, level) {
  for (const p of state.players) {
    state.clothing[p.id] = Math.max(0, Math.min(3, level));
  }
}

export function saveStageCheckin(state, targetStage, playerId, entry) {
  if (!state.checkins[targetStage]) state.checkins[targetStage] = {};
  const prev = state.checkins[targetStage][playerId] || {};

  // When a player taps "Lieber noch hier" (ready: false), NEVER alter skinLimit, targets, or wishes!
  if (entry.ready === false) {
    state.checkins[targetStage][playerId] = { ...prev, ready: false };
    return;
  }

  state.checkins[targetStage][playerId] = entry;

  if (typeof entry.skinTarget === 'number') {
    state.skinLimit[playerId] = Math.min(state.skinLimit[playerId] ?? 3, entry.skinTarget);
  } else if (entry.skinTarget === null && typeof entry.skinLevelFloor === 'number') {
    // Only raise skinLimit if the player previously consented to <= skinLevelFloor (never lower it!)
    const currentCloth = state.clothing[playerId] ?? 3;
    const currentLim = state.skinLimit[playerId] ?? 3;
    if (currentLim <= entry.skinLevelFloor && currentCloth > entry.skinLevelFloor) {
      state.skinLimit[playerId] = Math.min(currentCloth, entry.skinLevelFloor + 1);
    }
  }

  if (entry.kinks) {
    state.kinks[playerId] = { ...(state.kinks[playerId] || {}), ...entry.kinks };
  }

  if (entry.wishes) {
    if (!state.wishes[targetStage]) state.wishes[targetStage] = {};
    state.wishes[targetStage][playerId] = entry.wishes;
  }

  if (entry.perTarget) {
    for (const [targetId, flags] of Object.entries(entry.perTarget)) {
      if (Object.values(flags).some(Boolean) && state.baseContact[playerId]?.[targetId] === 'no') {
        state.baseContact[playerId][targetId] = 'yes';
      }
    }
  }
}

export function hasSymmetricMatch(state, stage, aId, bId, key) {
  const c = state.checkins[stage] || {};
  const pA = getPartner(state.players, aId);
  const pB = getPartner(state.players, bId);

  const aWants = Boolean(c[aId]?.perTarget?.[bId]?.[key]);
  const bWants = Boolean(c[bId]?.perTarget?.[aId]?.[key]);
  const pAAllows = c[pA?.id]?.partnerAllowed ? c[pA.id].partnerAllowed[key] !== false : true;
  const pBAllows = c[pB?.id]?.partnerAllowed ? c[pB.id].partnerAllowed[key] !== false : true;

  return aWants && bWants && pAAllows && pBAllows;
}

export function hasDirectedMatch(state, stage, giverId, receiverId, giveKey, receiveKey) {
  const c = state.checkins[stage] || {};
  const pG = getPartner(state.players, giverId);
  const pR = getPartner(state.players, receiverId);

  const gWants = Boolean(c[giverId]?.perTarget?.[receiverId]?.[giveKey]);
  const rWants = Boolean(c[receiverId]?.perTarget?.[giverId]?.[receiveKey]);
  const pGAllows = c[pG?.id]?.partnerAllowed ? c[pG.id].partnerAllowed[giveKey] !== false : true;
  const pRAllows = c[pR?.id]?.partnerAllowed ? c[pR.id].partnerAllowed[receiveKey] !== false : true;

  return gWants && rWants && pGAllows && pRAllows;
}

// Strict 4/4 bareback consent (checks Stage 6/7 wish AND zero partner vetos on `bare`!)
export function hasBareConsent(state, stage) {
  const anyBareVeto = state.players.some(
    (p) => state.checkins[stage]?.[p.id]?.partnerAllowed?.bare === false ||
           state.checkins[6]?.[p.id]?.partnerAllowed?.bare === false ||
           state.checkins[7]?.[p.id]?.partnerAllowed?.bare === false
  );
  if (anyBareVeto) return false;
  const w6 = new Set(computeMatchedWishes(state, 6).map((w) => w.key));
  const w7 = new Set(computeMatchedWishes(state, 7).map((w) => w.key));
  if (stage === 6) return w6.has('w6_bare_ok');
  return w7.has('w7_bare') || w6.has('w6_bare_ok');
}

// ---------------------------------------------------------------------------
// SWIPE CHECK-IN DECK & SECRET CONSENT CHAIN ENGINE
// ---------------------------------------------------------------------------
export function hasMfPairInGroup(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      if ((a.pronoun === 'm' && b.pronoun === 'f') || (a.pronoun === 'f' && b.pronoun === 'm')) return true;
    }
  }
  return false;
}

export function hasMalePlayer(players) {
  return players.some((p) => p.pronoun === 'm');
}

const CHAIN_EXCLUDES_WISH = {
  wall_makeout: 'w3_wall_kiss',
  crotch_over: 'w3_over_clothes',
  four_hands_one: 'w4_four_hands',
  ice_or_oil_trail: 'w4_ice_oil',
  oral_switch_69: 'w5_69',
  bare_custom: 'w6_bare_ok',
  finish_whisper_command: 'w7_command_cum',
};

// Generates a fast, 2-phase swipe stack (5–7 cards total):
//   Card 0 (phase: 'ready'): Warm check-in gate ("Fühlst du dich wohl und darf es heißer werden?")
//   Phase 1 (phase: 'imagine'): "Kannst du dir gleich vorstellen …" -> short, active 3–6 word Basics
//   Phase 2 (phase: 'hot'): "Dieser Moment wäre jetzt heiß …" -> crystal-clear Wildcards & Secret Chains
export function buildSwipeDeckForPlayer(
  state,
  targetStage,
  player,
  roundChains = [],
  offeredWishKeys = null,
  remainingPlayerIds = []
) {
  const stageMeta = STAGES[targetStage - 1];
  const partner = getPartner(state.players, player.id);
  const others = getCrossCouplePlayers(state.players, player.id);
  const isMutualOpen = (x, y) =>
    state.baseContact[x.id]?.[y.id] !== 'no' && state.baseContact[y.id]?.[x.id] !== 'no';
  const openOthers = others.filter((o) => state.baseContact[player.id]?.[o.id] !== 'no');
  const mutualOpenOthers = others.filter((o) => isMutualOpen(player, o));
  const activeTargets = openOthers.length > 0 ? openOthers : others;
  const remainingSet = new Set(remainingPlayerIds);
  const hasMf = hasMfPairInGroup(state.players);
  const hasMale = hasMalePlayer(state.players);

  const readyQuestion =
    targetStage === 7
      ? 'Fühlst du dich wohl und bist bereit fürs Finale?'
      : 'Fühlst du dich wohl und darf es heißer werden?';

  const cards = [
    {
      id: `sw_ready_${targetStage}`,
      kind: 'ready',
      phase: 'ready',
      badge: `Runde ${targetStage} · Kurzer Check`,
      art: targetStage <= 2 ? 'eye_gaze' : targetStage <= 4 ? 'hands_touching' : 'slow_flame',
      question: readyQuestion,
      hint: stageMeta.intro,
      yesLabel: targetStage === 7 ? 'Ja, bereit' : 'Ja, heißer',
      noLabel: 'Noch hier',
    },
  ];

  // --- PHASE 1: "Kannst du dir gleich vorstellen …" (proper grammatical German questions, per person!) ---
  if (targetStage === 2) {
    if ((state.clothing[player.id] ?? 3) > 2) {
      cards.push({
        id: 'sw_skin_2', kind: 'skin', phase: 'imagine', skinTarget: 2, badge: 'Kleidung', art: 'unbutton_collar',
        question: '… ein bequemes Teil abzulegen?',
        hint: 'Schuhe, Pulli oder erste Knöpfe.',
      });
    }
    cards.push(
      {
        id: 'sw_s2_flirt', kind: 'self', phase: 'imagine', key: 'flirtBets', badge: 'Stimmung', art: 'whisper_ear',
        question: `… frech mit ${activeTargets[0].name} zu wetten?`,
      },
      {
        id: 'sw_s2_couch', kind: 'self', phase: 'imagine', key: 'moveCouch', badge: 'Nähe', art: 'closer_chairs',
        question: '… am Ende alle vier eng auf die Couch zu rücken?',
      }
    );
  } else if (targetStage === 3) {
    for (const o of openOthers) {
      cards.push({
        id: `sw_s3_touch_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'touch', badge: 'Angezogen', art: 'hands_tracing_waist',
        question: `… mit ${o.name} angezogen rumzumachen?`,
      });
      cards.push({
        id: `sw_s3_kiss_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'kiss', badge: 'Kuss', art: 'first_kiss_embrace',
        question: `… ${o.name} richtig zu küssen?`,
      });
    }
    if ((state.clothing[player.id] ?? 3) > 1) {
      cards.push({
        id: 'sw_skin_1', kind: 'skin', phase: 'imagine', skinTarget: 1, badge: 'Kleidung', art: 'slipping_strap',
        question: '… dich bis zur Unterwäsche auszuziehen?',
      });
    }
  } else if (targetStage === 4) {
    for (const o of openOthers) {
      cards.push({
        id: `sw_s4_upper_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'upperBody', badge: 'Haut', art: 'lips_collarbone',
        question: `… ${o.name} an ${pr(o).chestPlain}, Bauch & Po anzufassen?`,
      });
      cards.push({
        id: `sw_s4_hands_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'intimateHands', badge: 'Hände', art: 'entwined_hands_intimate',
        question: pr(o).imagineGiveHand,
      });
    }
    if ((state.clothing[player.id] ?? 3) > 0) {
      cards.push({
        id: 'sw_skin_0', kind: 'skin', phase: 'imagine', skinTarget: 0, badge: 'Kleidung', art: 'bare_back_sheet',
        question: '… dich ganz auszuziehen?',
      });
    }
    cards.push({
      id: 'sw_s4_sameroom', kind: 'self', phase: 'imagine', key: 'sameRoom', badge: 'Im Raum', art: 'two_couples_bed',
      question: `… mit ${partner.name} direkt neben dem anderen Paar heiß zu werden?`,
    });
  } else if (targetStage === 5) {
    for (const o of openOthers) {
      cards.push({
        id: `sw_s5_give_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'oralGive', badge: 'Oral · Aktiv', art: 'lips_collarbone',
        question: pr(o).imagineGiveOral,
      });
      cards.push({
        id: `sw_s5_recv_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'oralReceive', badge: 'Oral · Empfangen', art: 'throne_recline',
        question: wantReceiveOralPrompt(player, o),
      });
    }
    if ((state.clothing[player.id] ?? 3) > 0 && (state.skinLimit[player.id] ?? 3) > 0) {
      cards.push({
        id: 'sw_skin_0_late', kind: 'skin', phase: 'imagine', skinTarget: 0, badge: 'Kleidung', art: 'bare_back_sheet',
        question: '… dich jetzt ganz auszuziehen?',
      });
    }
  } else if (targetStage === 6) {
    for (const o of openOthers) {
      cards.push({
        id: `sw_s6_sex_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'sex', badge: 'Sex', art: 'embrace_from_behind',
        question: `… mit ${o.name} zu schlafen?`,
      });
    }
    if (hasMf) {
      cards.push({
        id: 'sw_s6_bare', kind: 'wish', phase: 'imagine', wishKey: 'w6_bare_ok', badge: '4/4 Consent', art: 'slow_flame',
        question: '… Sex ohne Kondom zu haben?',
        hint: 'Nur aktiv, wenn alle 4 Ja sagen.',
      });
    }
    if ((state.clothing[player.id] ?? 3) > 0 && (state.skinLimit[player.id] ?? 3) > 0) {
      cards.push({
        id: 'sw_skin_0_s6', kind: 'skin', phase: 'imagine', skinTarget: 0, badge: 'Kleidung', art: 'bare_back_sheet',
        question: '… dich jetzt ganz auszuziehen?',
      });
    }
  } else if (targetStage === 7) {
    for (const o of openOthers) {
      cards.push({
        id: `sw_s7_climax_${o.id}`, kind: 'target', phase: 'imagine', targetId: o.id, key: 'climaxTogether', badge: 'Finale', art: 'slow_flame',
        question: `… mit ${o.name} bis zum Orgasmus zu gehen?`,
      });
    }
    cards.push({
      id: 'sw_s7_watched', kind: 'self', phase: 'imagine', key: 'climaxWatched', badge: 'Finale', art: 'eye_gaze',
      question: '… vor den anderen zu kommen und zuzuschauen?',
    });
    if (hasMf) {
      cards.push({
        id: 'sw_s7_bare', kind: 'wish', phase: 'imagine', wishKey: 'w7_bare', badge: '4/4 Consent', art: 'night_candle_flow',
        question: '… ohne Kondom bis zum Schluss zu gehen?',
        hint: 'Nur aktiv, wenn alle 4 Ja sagen.',
      });
    }
  }

  // --- PHASE 2: "Dieser Moment wäre jetzt heiß …" (Geheimfunken: 1–3 cards, compact <= 8 total!) ---
  const wildcardLimit = targetStage === 7 ? 1 : (cards.length >= 7 ? 1 : cards.length >= 4 ? 2 : 3);
  const wildcards = [];
  const usedTemplates = new Set();
  const excludedWishKeys = new Set(cards.filter((c) => c.kind === 'wish').map((c) => c.wishKey));
  if (!hasMf) {
    excludedWishKeys.add('w6_bare_ok');
    excludedWishKeys.add('w7_bare');
  }
  if (!hasMale) {
    excludedWishKeys.add('w7_cum_play');
  }

  // 1. Discreet follow-up cards triggered by earlier players in THIS check-in round!
  for (const chain of roundChains) {
    if (wildcards.length >= wildcardLimit) break;
    if (chain.rejected) continue;
    const pending = chain.pendingFor[player.id];
    if (pending && chain.approvals[player.id] === undefined) {
      wildcards.push({
        id: `wc_chain_follow_${chain.id}_${player.id}`,
        kind: 'chain_followup',
        phase: 'hot',
        chainId: chain.id,
        badge: 'Geheimfunke',
        art: pending.art || 'spark_compliment',
        question: pending.question,
        hint: pending.hint || '',
      });
      usedTemplates.add(chain.template);
      if (CHAIN_EXCLUDES_WISH[chain.template]) excludedWishKeys.add(CHAIN_EXCLUDES_WISH[chain.template]);
    }
  }

  // 2. Offer 1 fresh Secret-Consent-Chain trigger card (ONLY with mutual openness & all 3rd-party participants still remaining!)
  if (wildcards.length < wildcardLimit && mutualOpenOthers.length > 0 && remainingSet.size > 0) {
    const targetCross = mutualOpenOthers[Math.floor(Math.random() * mutualOpenOthers.length)];
    const otherSameCouple = partner;
    const crossPartner = getPartner(state.players, targetCross.id);
    const partnerOpenCross = others.filter((o) => isMutualOpen(otherSameCouple, o));
    const partnerTarget = partnerOpenCross[0] || null;
    const partnerRemaining = remainingSet.has(otherSameCouple.id);

    const chainCandidates = [];

    if (targetStage === 2) {
      if (remainingSet.has(targetCross.id) && Math.random() < 0.7) {
        chainCandidates.push({
          template: 'lap_whisper',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'whisper_ear',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [],
          vetoChecks: [],
          question: `Kurz auf ${targetCross.name}s Schoß sitzen und heiß ins Ohr flüstern.`,
          followups: {
            [targetCross.id]: {
              art: 'whisper_ear',
              question: `Kurz mit ${player.name} auf dem Schoß sitzen und heiß flüstern.`,
            },
          },
        });
      }
    } else if (targetStage === 3) {
      if (partnerTarget && remainingSet.has(partnerTarget.id) && partnerRemaining) {
        chainCandidates.push({
          template: 'strip_touch',
          roles: { a: player.id, b: partnerTarget.id, c: otherSameCouple.id },
          art: 'slipping_strap',
          crossPairs: [[partnerTarget.id, otherSameCouple.id]],
          basisChecks: [
            { playerId: partnerTarget.id, targetId: otherSameCouple.id, key: 'touch' },
            { playerId: otherSameCouple.id, targetId: partnerTarget.id, key: 'touch' },
          ],
          vetoChecks: [
            { playerId: partnerTarget.id, key: 'touch' },
            { playerId: otherSameCouple.id, key: 'touch' },
          ],
          requireSkinMax: [{ playerId: partnerTarget.id, max: 1 }],
          question: `${partnerTarget.name} strippt langsam für ${otherSameCouple.name}. ${otherSameCouple.name} fasst dabei zu.`,
          followups: {
            [partnerTarget.id]: {
              art: 'slipping_strap',
              question: 'Langsam bis zur Unterwäsche ausziehen und mich dabei anfassen lassen.',
            },
            [otherSameCouple.id]: {
              art: 'hands_tracing_waist',
              question: `${partnerTarget.name} beim Ausziehen an Taille und Po anfassen.`,
            },
          },
        });
        chainCandidates.push({
          template: 'blind_kiss_guess',
          roles: { a: player.id, b: partnerTarget.id, c: otherSameCouple.id },
          art: 'silk_blindfold',
          crossPairs: [[partnerTarget.id, otherSameCouple.id]],
          basisChecks: [
            { playerId: partnerTarget.id, targetId: otherSameCouple.id, key: 'kiss' },
            { playerId: otherSameCouple.id, targetId: partnerTarget.id, key: 'kiss' },
          ],
          vetoChecks: [
            { playerId: partnerTarget.id, key: 'kiss' },
            { playerId: otherSameCouple.id, key: 'kiss' },
          ],
          question: `${otherSameCouple.name} schließt die Augen und rät, wer gerade küsst.`,
          followups: {
            [partnerTarget.id]: {
              art: 'silk_blindfold',
              question: `${otherSameCouple.name} mit geschlossenen Augen überraschend küssen.`,
            },
            [otherSameCouple.id]: {
              art: 'silk_blindfold',
              question: 'Augen schließen und erraten, wer mich gerade küsst.',
            },
          },
        });
      }
      if (remainingSet.has(targetCross.id)) {
        chainCandidates.push({
          template: 'crotch_over',
          roles: { a: player.id, b: targetCross.id, c: crossPartner.id },
          art: 'hands_tracing_waist',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'touch' },
            { playerId: targetCross.id, targetId: player.id, key: 'touch' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'touch' },
            { playerId: targetCross.id, key: 'touch' },
          ],
          question: `${targetCross.name} streichelt dich durch die Kleidung im Schritt.`,
          followups: {
            [targetCross.id]: {
              art: 'hands_tracing_waist',
              question: `${player.name} durch die Kleidung im Schritt streicheln.`,
            },
          },
        });
        chainCandidates.push({
          template: 'wall_makeout',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'first_kiss_embrace',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'kiss' },
            { playerId: targetCross.id, targetId: player.id, key: 'kiss' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'kiss' },
            { playerId: targetCross.id, key: 'kiss' },
          ],
          question: `Noch angezogen mit ${targetCross.name} an der Wand rummachen.`,
          followups: {
            [targetCross.id]: {
              art: 'first_kiss_embrace',
              question: `Noch angezogen mit ${player.name} an der Wand rummachen.`,
            },
          },
        });
        chainCandidates.push({
          template: 'thigh_squeeze',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'hands_tracing_waist',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'touch' },
            { playerId: targetCross.id, targetId: player.id, key: 'touch' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'touch' },
            { playerId: targetCross.id, key: 'touch' },
          ],
          question: `Unter einer Decke mit ${targetCross.name} heimlich untern Bund fassen.`,
          followups: {
            [targetCross.id]: {
              art: 'hands_tracing_waist',
              question: `Unter einer Decke mit ${player.name} heimlich untern Bund fassen.`,
            },
          },
        });
      }
    } else if (targetStage === 4) {
      if (remainingSet.has(targetCross.id)) {
        if (partnerRemaining) {
          chainCandidates.push({
            template: 'four_hands_one',
            roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
            art: 'four_hands_spotlight',
            crossPairs: [[player.id, targetCross.id]],
            basisChecks: [
              { playerId: player.id, targetId: targetCross.id, key: 'intimateHands' },
              { playerId: targetCross.id, targetId: player.id, key: 'intimateHands' },
            ],
            vetoChecks: [
              { playerId: player.id, key: 'intimateHands' },
              { playerId: targetCross.id, key: 'intimateHands' },
            ],
            question: `${targetCross.name} und ${otherSameCouple.name} verwöhnen dich gleichzeitig mit vier Händen.`,
            followups: {
              [targetCross.id]: {
                art: 'four_hands_spotlight',
                question: `${player.name} zu zweit mit vier Händen verwöhnen.`,
              },
              [otherSameCouple.id]: {
                art: 'four_hands_spotlight',
                question: `${player.name} zusammen mit ${targetCross.name} verwöhnen.`,
              },
            },
          });
          chainCandidates.push({
            template: 'partner_guides_hand',
            roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
            art: 'guiding_hand',
            crossPairs: [[player.id, targetCross.id]],
            basisChecks: [
              { playerId: player.id, targetId: targetCross.id, key: 'intimateHands' },
              { playerId: targetCross.id, targetId: player.id, key: 'intimateHands' },
            ],
            vetoChecks: [
              { playerId: player.id, key: 'intimateHands' },
              { playerId: targetCross.id, key: 'intimateHands' },
            ],
            question: `${otherSameCouple.name} führt ${targetCross.name}s Hand direkt auf dir.`,
            followups: {
              [targetCross.id]: {
                art: 'guiding_hand',
                question: `Hand auf Hand gezeigt bekommen, was ${player.name} am meisten mag.`,
              },
              [otherSameCouple.id]: {
                art: 'guiding_hand',
                question: `${targetCross.name}s Hand auf ${player.name} führen und das Tempo zeigen.`,
              },
            },
          });
        }
        chainCandidates.push({
          template: 'ice_or_oil_trail',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'lips_collarbone',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'upperBody' },
            { playerId: targetCross.id, targetId: player.id, key: 'upperBody' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'upperBody' },
            { playerId: targetCross.id, key: 'upperBody' },
          ],
          question: `${targetCross.name} verteilt warmes Öl auf dir und küsst jede Stelle nach.`,
          followups: {
            [targetCross.id]: {
              art: 'lips_collarbone',
              question: `Warmes Öl auf ${player.name} verteilen und jede Stelle nachküssen.`,
            },
          },
        });
      }
      if (partnerTarget && remainingSet.has(partnerTarget.id) && partnerRemaining) {
        chainCandidates.push({
          template: 'undress_partner_watch',
          roles: { a: player.id, b: partnerTarget.id, c: otherSameCouple.id },
          art: 'bare_back_sheet',
          crossPairs: [[partnerTarget.id, otherSameCouple.id]],
          basisChecks: [
            { playerId: partnerTarget.id, targetId: otherSameCouple.id, key: 'upperBody' },
            { playerId: otherSameCouple.id, targetId: partnerTarget.id, key: 'upperBody' },
          ],
          vetoChecks: [
            { playerId: partnerTarget.id, key: 'upperBody' },
            { playerId: otherSameCouple.id, key: 'upperBody' },
          ],
          requireSkinMax: [{ playerId: otherSameCouple.id, max: 0 }],
          question: `Zuschauen, wie ${partnerTarget.name} gleich ${otherSameCouple.name} langsam auszieht.`,
          followups: {
            [partnerTarget.id]: {
              art: 'bare_back_sheet',
              question: `${otherSameCouple.name} ganz langsam vor den anderen ausziehen.`,
            },
            [otherSameCouple.id]: {
              art: 'bare_back_sheet',
              question: `Mich ganz langsam von ${partnerTarget.name} ausziehen lassen.`,
            },
          },
        });
      }
    } else if (targetStage === 5 && remainingSet.has(targetCross.id)) {
      if (partnerRemaining) {
        chainCandidates.push({
          template: 'oral_watch',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'lips_collarbone',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'oralReceive' },
            { playerId: targetCross.id, targetId: player.id, key: 'oralGive' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'oralReceive' },
            { playerId: targetCross.id, key: 'oralGive' },
          ],
          question: `${targetCross.name} verwöhnt dich oral, während ${otherSameCouple.name} nah zuschaut und das Tempo ansagt.`,
          followups: {
            [targetCross.id]: {
              art: 'lips_collarbone',
              question: `${player.name} oral verwöhnen – mit ${otherSameCouple.name} direkt daneben als Regie.`,
            },
            [otherSameCouple.id]: {
              art: 'eye_gaze',
              question: `Bei ${player.name} & ${targetCross.name} beim Oral zuschauen und Tempo ansagen.`,
            },
          },
        });
      }
      chainCandidates.push({
        template: 'oral_switch_69',
        roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
        art: 'spooning_curves',
        crossPairs: [[player.id, targetCross.id]],
        basisChecks: [
          { playerId: player.id, targetId: targetCross.id, key: 'oralGive' },
          { playerId: player.id, targetId: targetCross.id, key: 'oralReceive' },
          { playerId: targetCross.id, targetId: player.id, key: 'oralGive' },
          { playerId: targetCross.id, targetId: player.id, key: 'oralReceive' },
        ],
        vetoChecks: [
          { playerId: player.id, key: 'oralGive' },
          { playerId: player.id, key: 'oralReceive' },
          { playerId: targetCross.id, key: 'oralGive' },
          { playerId: targetCross.id, key: 'oralReceive' },
        ],
        question: `Mit ${targetCross.name} mitten auf dem Bett eine 69 machen.`,
        followups: {
          [targetCross.id]: {
            art: 'spooning_curves',
            question: `Mit ${player.name} mitten auf dem Bett eine 69 machen.`,
          },
        },
      });
      if (partnerRemaining && isMutualOpen(otherSameCouple, targetCross)) {
        chainCandidates.push({
          template: 'double_tease_oral',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'throne_recline',
          crossPairs: [[player.id, targetCross.id], [otherSameCouple.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'oralReceive' },
            { playerId: targetCross.id, targetId: player.id, key: 'oralGive' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'oralReceive' },
            { playerId: targetCross.id, key: 'oralGive' },
          ],
          question: `${targetCross.name} verwöhnt dich oral, während ${otherSameCouple.name} ${targetCross.name} dabei von hinten küsst.`,
          followups: {
            [targetCross.id]: {
              art: 'throne_recline',
              question: `${player.name} oral verwöhnen, während ${otherSameCouple.name} mich von hinten am Nacken küsst.`,
            },
            [otherSameCouple.id]: {
              art: 'hands_tracing_waist',
              question: `Hinter ${targetCross.name} knien und Nacken küssen, während ${player.name} verwöhnt wird.`,
            },
          },
        });
      }
    } else if (targetStage === 6 && remainingSet.has(targetCross.id)) {
      chainCandidates.push({
        template: 'direct_ride_watch',
        roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
        art: 'night_candle_flow',
        crossPairs: [[player.id, targetCross.id]],
        basisChecks: [
          { playerId: player.id, targetId: targetCross.id, key: 'sex' },
          { playerId: targetCross.id, targetId: player.id, key: 'sex' },
        ],
        vetoChecks: [
          { playerId: player.id, key: 'sex' },
          { playerId: targetCross.id, key: 'sex' },
        ],
        question: `Sex obenauf mit ${targetCross.name}. Eure Partner küssen euch dabei.`,
        followups: {
          [targetCross.id]: {
            art: 'night_candle_flow',
            question: `Sex obenauf mit ${player.name}. Eure Partner küssen euch dabei.`,
          },
        },
      });
      if (hasMf && player.pronoun !== targetCross.pronoun && player.pronoun !== 'n' && targetCross.pronoun !== 'n') {
        chainCandidates.push({
          template: 'bare_custom',
          roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
          art: 'slow_flame',
          crossPairs: [[player.id, targetCross.id]],
          basisChecks: [
            { playerId: player.id, targetId: targetCross.id, key: 'sex' },
            { playerId: targetCross.id, targetId: player.id, key: 'sex' },
          ],
          vetoChecks: [
            { playerId: player.id, key: 'sex' },
            { playerId: targetCross.id, key: 'sex' },
          ],
          requireAllBare: true,
          question: `Ohne Kondom direkt Haut an Haut mit ${targetCross.name} schlafen.`,
          hint: 'Nur wenn alle 4 zustimmen.',
          followups: {
            [targetCross.id]: {
              art: 'slow_flame',
              question: `Ohne Kondom direkt Haut an Haut mit ${player.name} schlafen.`,
              hint: 'Nur wenn alle 4 zustimmen.',
            },
          },
        });
      }
    } else if (targetStage === 7 && remainingSet.has(targetCross.id) && partnerRemaining && Math.random() < 0.7) {
      chainCandidates.push({
        template: 'finish_whisper_command',
        roles: { a: player.id, b: targetCross.id, c: otherSameCouple.id },
        art: 'crown_playful',
        crossPairs: [[player.id, targetCross.id]],
        basisChecks: [
          { playerId: player.id, targetId: targetCross.id, key: 'climaxTogether' },
          { playerId: targetCross.id, targetId: player.id, key: 'climaxTogether' },
        ],
        vetoChecks: [
          { playerId: player.id, key: 'climaxTogether' },
          { playerId: targetCross.id, key: 'climaxTogether' },
        ],
        question: `${targetCross.name} bringt dich an den Rand. Du kommst auf „Jetzt!“ von ${otherSameCouple.name}.`,
        followups: {
          [targetCross.id]: {
            art: 'crown_playful',
            question: `${player.name} bis an den Rand bringen und auf Kommando kommen lassen.`,
          },
          [otherSameCouple.id]: {
            art: 'crown_playful',
            question: `Beim Finale von ${player.name} laut „Jetzt darfst du!“ rufen.`,
          },
        },
      });
    }

    const freshChains = chainCandidates.filter(
      (ch) => !usedTemplates.has(ch.template) && !roundChains.some((rc) => rc.template === ch.template)
    );
    if (freshChains.length > 0) {
      const chosen = freshChains[Math.floor(Math.random() * freshChains.length)];
      wildcards.push({
        id: `wc_chain_trig_${targetStage}_${chosen.template}`,
        kind: 'chain_trigger',
        phase: 'hot',
        chainSpec: chosen,
        badge: 'Geheimfunke',
        art: chosen.art,
        question: chosen.question,
        hint: chosen.hint || '',
      });
      usedTemplates.add(chosen.template);
      if (CHAIN_EXCLUDES_WISH[chosen.template]) excludedWishKeys.add(CHAIN_EXCLUDES_WISH[chosen.template]);
    }
  }

  // 3. Fill remaining Geheimfunke slots from rotating stage Wishes, then SHUFFLE!
  const wishList = getWishesForStage(targetStage, state.kinks[player.id], computeActiveKinks(state), offeredWishKeys);
  for (const w of shuffle(wishList)) {
    if (wildcards.length >= wildcardLimit) break;
    if (excludedWishKeys.has(w.key)) continue;
    wildcards.push({
      id: `wc_wish_${w.key}`,
      kind: 'wish',
      phase: 'hot',
      wishKey: w.key,
      badge: w.requireAll ? 'Geheimfunke · Alle 4' : 'Geheimfunke',
      art: 'crown_playful',
      question: w.label,
      hint: w.requireAll ? 'Kommt nur, wenn alle 4 Ja sagen.' : '',
    });
  }

  return [...cards, ...shuffle(wildcards)];
}

export function recordSwipeChainAnswer(roundChains, card, accepted, player, targetStage) {
  if (card.kind === 'chain_trigger' && accepted && card.chainSpec) {
    const spec = card.chainSpec;
    const id = `${targetStage}_${spec.template}_${roundChains.length + 1}`;
    roundChains.push({
      id,
      stage: targetStage,
      template: spec.template,
      roles: spec.roles,
      crossPairs: spec.crossPairs || [],
      basisChecks: spec.basisChecks || [],
      vetoChecks: spec.vetoChecks || [],
      requireSkinMax: spec.requireSkinMax || [],
      requireAllBare: Boolean(spec.requireAllBare),
      pendingFor: spec.followups || {},
      approvals: { [player.id]: true },
      rejected: false,
    });
  } else if (card.kind === 'chain_followup' && card.chainId) {
    const chain = roundChains.find((c) => c.id === card.chainId);
    if (chain) {
      chain.approvals[player.id] = Boolean(accepted);
      if (!accepted) chain.rejected = true;
    }
  }
}

export function saveMatchedChainsForStage(state, targetStage, roundChains = []) {
  if (!state.matchedChains) state.matchedChains = {};
  const stageCheckin = state.checkins[targetStage] || {};

  const matched = roundChains.filter((ch) => {
    if (ch.rejected) return false;
    const requiredIds = Object.keys(ch.pendingFor || {});
    const allApproved = requiredIds.length > 0 && requiredIds.every((id) => ch.approvals[id] === true);
    if (!allApproved) return false;

    // 1. Enforce mutual baseContact (NEVER override a platonic setting!)
    for (const [xId, yId] of ch.crossPairs || []) {
      if (state.baseContact[xId]?.[yId] === 'no' || state.baseContact[yId]?.[xId] === 'no') {
        return false;
      }
    }

    // 2. Enforce Basis-Consent (NEVER let a chain override an explicit Basis-NO or cause an anchor deadlock!)
    for (const bc of ch.basisChecks || []) {
      const val = stageCheckin[bc.playerId]?.perTarget?.[bc.targetId]?.[bc.key];
      if (val === false) return false;
    }

    // 3. Enforce Partner Vetos strictly!
    for (const vc of ch.vetoChecks || []) {
      const partner = getPartner(state.players, vc.playerId);
      if (partner && stageCheckin[partner.id]?.partnerAllowed?.[vc.key] === false) {
        return false;
      }
    }

    // 4. Enforce clothing limits strictly (e.g. strip_touch / undress_partner_watch)
    for (const sk of ch.requireSkinMax || []) {
      if ((state.skinLimit[sk.playerId] ?? 3) > sk.max) {
        return false;
      }
    }

    if (ch.requireAllBare && !hasBareConsent(state, targetStage)) return false;
    return true;
  });

  state.matchedChains[targetStage] = matched;
  return matched;
}

export function computeActiveKinks(state) {
  const all = state.players;
  const count = (key) => all.filter((p) => Boolean(state.kinks[p.id]?.[key])).length;
  const c1 = all.filter((p) => p.coupleId === 1);
  const c2 = all.filter((p) => p.coupleId === 2);
  const bothCouplesHave = (key) =>
    c1.some((p) => state.kinks[p.id]?.[key]) && c2.some((p) => state.kinks[p.id]?.[key]);

  return {
    voyeur: count('voyeur') === 4 || bothCouplesHave('voyeur'),
    bdsm: bothCouplesHave('bdsm'),
    spank: bothCouplesHave('spank'),
    cuckold: bothCouplesHave('cuckold'),
    anal: bothCouplesHave('anal'),
    toys: count('toys') >= 2 || bothCouplesHave('toys'),
    lingerie: count('lingerie') >= 2 || bothCouplesHave('lingerie'),
    recording: count('recording') === 4,
  };
}

// Evaluates all wishes across the full stage pool (including rotating offers & kink overrides)!
export function computeMatchedWishes(state, stage) {
  const stageWishes = state.wishes?.[stage] || {};
  const wishDefs = getAllWishDefsForStage(stage);

  const matched = [];
  for (const w of wishDefs.values()) {
    const voters = state.players.filter((p) => Boolean(stageWishes[p.id]?.[w.key]));
    const minNeeded = w.requireAll ? state.players.length : 2;
    if (voters.length >= minNeeded) {
      matched.push({ key: w.key, voters, def: w });
    }
  }
  return matched;
}

// Helper: did all 4 agree to Same-Room intimacy (set in Stage 4, carries into 5 & 6)?
export function hasSameRoomConsent(state) {
  const c4 = state.checkins[4] || {};
  return state.players.every((p) => Boolean(c4[p.id]?.self?.sameRoom));
}

export function computeStageMatches(state, stage) {
  const pairs = getCrossCouplePairs(state.players);
  const c = state.checkins[stage] || {};

  if (stage === 2) {
    const willingTo2 = state.players.filter((p) => (state.skinLimit[p.id] ?? 3) <= 2);
    return { willingTo2 };
  }

  if (stage === 3) {
    const willingTo1 = state.players.filter((p) => (state.skinLimit[p.id] ?? 3) <= 1);
    return {
      touch: pairs.filter(([a, b]) => hasSymmetricMatch(state, 3, a.id, b.id, 'touch')),
      kiss: pairs.filter(([a, b]) => hasSymmetricMatch(state, 3, a.id, b.id, 'kiss')),
      willingTo1,
    };
  }

  if (stage === 4) {
    const willingTo0 = state.players.filter((p) => (state.skinLimit[p.id] ?? 3) <= 0);
    return {
      willingTo0,
      upperBody: pairs.filter(([a, b]) => hasSymmetricMatch(state, 4, a.id, b.id, 'upperBody')),
      intimateHands: pairs.filter(([a, b]) => hasSymmetricMatch(state, 4, a.id, b.id, 'intimateHands')),
      sameRoom: hasSameRoomConsent(state),
    };
  }

  if (stage === 5) {
    const oral = [];
    for (const [a, b] of pairs) {
      if (hasDirectedMatch(state, 5, a.id, b.id, 'oralGive', 'oralReceive')) {
        oral.push({ giver: a, receiver: b });
      }
      if (hasDirectedMatch(state, 5, b.id, a.id, 'oralGive', 'oralReceive')) {
        oral.push({ giver: b, receiver: a });
      }
    }
    return { oral, sameRoom: hasSameRoomConsent(state) };
  }

  if (stage === 6) {
    return {
      sex: pairs.filter(([a, b]) => hasSymmetricMatch(state, 6, a.id, b.id, 'sex')),
      sameRoom: hasSameRoomConsent(state),
    };
  }

  if (stage === 7) {
    const climaxWatched = state.players.every((p) => Boolean(c[p.id]?.self?.climaxWatched));
    return {
      climaxTogether: pairs.filter(([a, b]) => hasSymmetricMatch(state, 7, a.id, b.id, 'climaxTogether')),
      climaxWatched,
    };
  }

  return {};
}

function orderForFairFocus(state, a, b) {
  const fa = state.focusCounts[a.id] || 0;
  const fb = state.focusCounts[b.id] || 0;
  let ordered;
  if (fa < fb) ordered = [a, b];
  else if (fb < fa) ordered = [b, a];
  else ordered = Math.random() < 0.5 ? [a, b] : [b, a];
  state.focusCounts[ordered[0].id] = (state.focusCounts[ordered[0].id] || 0) + 1;
  return ordered;
}

function pairKey(a, b) {
  return [a.id, b.id].sort().join('_');
}

// Picks the least-used pair from `pairs` (breaking ties randomly!) and records the usage — eliminates matches[0] bias!
function pickFairestPair(pairs, pairCounts) {
  if (!pairs || pairs.length === 0) return null;
  let minCount = Infinity;
  for (const [a, b] of pairs) {
    const c = pairCounts[pairKey(a, b)] || 0;
    if (c < minCount) minCount = c;
  }
  const candidates = pairs.filter(([a, b]) => (pairCounts[pairKey(a, b)] || 0) === minCount);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  pairCounts[pairKey(chosen[0], chosen[1])] = (pairCounts[pairKey(chosen[0], chosen[1])] || 0) + 1;
  return chosen;
}

// Finds an exact pair [a, b] whose complementary partner pair [pA, pB] ALSO matched (for safe full-swap!)
function findDisjointSwapPair(players, pairs) {
  for (const [a, b] of shuffle(pairs)) {
    const pA = getPartner(players, a.id);
    const pB = getPartner(players, b.id);
    if (pairs.some(([x, y]) => (x.id === pA.id && y.id === pB.id) || (x.id === pB.id && y.id === pA.id))) {
      return [a, b];
    }
  }
  return null;
}

function hasDisjointSwapPairs(pairs, players = null) {
  if (players) return Boolean(findDisjointSwapPair(players, pairs));
  for (let i = 0; i < pairs.length; i++) {
    const [a1, b1] = pairs[i];
    for (let j = i + 1; j < pairs.length; j++) {
      const [a2, b2] = pairs[j];
      if (a1.id !== a2.id && a1.id !== b2.id && b1.id !== a2.id && b1.id !== b2.id) {
        return true;
      }
    }
  }
  return false;
}

function applyKinkTwistToCard(card, stage, activeKinks, variant = 0) {
  const twist = kinkTwist(stage, activeKinks, variant);
  if (!twist || !card) return card;
  if (card.paragraphs && card.paragraphs.length >= 2) {
    card.paragraphs[1] = `${card.paragraphs[1]}${twist}`;
  } else if (card.lead) {
    card.lead = `${card.lead}${twist}`;
  }
  return card;
}

function pushAnchorIfNeeded(state, queue, anchorId, willingPlayers, opts = {}) {
  if (state.unlockedAnchors.includes(anchorId)) return;
  if (queue.some((c) => c.isPartnerAnchor && c.anchorId === anchorId)) return;
  const card = buildPartnerAnchorCard(anchorId, state.players, willingPlayers || state.players, opts);
  if (card) queue.push(card);
}

export function dedupeRound(cards) {
  const seenIds = new Set();
  const seenTitles = new Set();
  const out = [];
  for (const c of cards) {
    if (!c) continue;
    const titleKey = (c.title || '').trim().toLowerCase();
    if (seenIds.has(c.id)) continue;
    if (titleKey && seenTitles.has(titleKey)) continue;
    seenIds.add(c.id);
    if (titleKey) seenTitles.add(titleKey);
    out.push(c);
  }
  return out;
}

// Smart interleaving shuffle: avoids back-to-back identical mechanics, badges, lead players, or pairs!
export function smartMixQueue(cards) {
  if (!cards || cards.length <= 2) return shuffle(cards || []);
  const pool = shuffle(cards);
  const out = [pool.shift()];

  const cardPairKey = (c) => {
    if (c?.matchMeta?.pair) return [...c.matchMeta.pair].sort().join('_');
    if (c?.matchMeta?.giver && c?.matchMeta?.receiver) return [c.matchMeta.giver, c.matchMeta.receiver].sort().join('_');
    return null;
  };
  const cardKindKey = (c) => (c?.isPlayful ? 'playful' : c?.type || 'action');

  while (pool.length > 0) {
    const prev = out[out.length - 1];
    const prevPair = cardPairKey(prev);
    const prevKind = cardKindKey(prev);
    const prevLead = prev?.leadPlayerId || null;
    const prevBadge = prev?.badge || null;

    let bestIdx = 0;
    let bestPenalty = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const cand = pool[i];
      let penalty = 0;
      const cPair = cardPairKey(cand);
      if (prevPair && cPair && prevPair === cPair) penalty += 5;
      if (prevLead && cand.leadPlayerId && prevLead === cand.leadPlayerId) penalty += 4;
      if (prevKind === cardKindKey(cand)) penalty += 3;
      if (prevBadge && cand.badge && prevBadge === cand.badge) penalty += 2;
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestIdx = i;
        if (penalty === 0) break;
      }
    }
    out.push(pool.splice(bestIdx, 1)[0]);
  }
  return out;
}

function preferUnseen(state, cards, batchLimit = 0, doShuffle = false) {
  const deduped = dedupeRound(cards);
  const seen = new Set(state.seenCardIds || []);
  const unseen = deduped.filter((c) => !seen.has(c.id));
  const pool = unseen.length > 0 ? unseen : deduped;
  const ordered = doShuffle ? smartMixQueue(pool) : pool;
  return batchLimit > 0 ? ordered.slice(0, batchLimit) : ordered;
}

function pickPlayfulMix(state, allCards, total = 6, minPlayful = 3, guaranteedIds = []) {
  const deduped = dedupeRound(allCards);
  const seen = new Set(state.seenCardIds || []);
  const unseen = deduped.filter((c) => !seen.has(c.id));
  const pool = unseen.length >= total ? unseen : deduped;

  const chosen = [];
  const usedIds = new Set();
  for (const gid of guaranteedIds) {
    const found = pool.find((c) => c.id === gid);
    if (found && !usedIds.has(found.id)) {
      chosen.push(found);
      usedIds.add(found.id);
    }
  }

  const playful = shuffle(pool.filter((c) => c.isPlayful && !usedIds.has(c.id)));
  const rest = shuffle(pool.filter((c) => !c.isPlayful && !usedIds.has(c.id)));
  const needPlayful = Math.max(0, minPlayful - chosen.filter((c) => c.isPlayful).length);
  for (const c of playful.slice(0, needPlayful)) {
    chosen.push(c);
    usedIds.add(c.id);
  }
  const leftover = shuffle([...rest, ...playful.slice(needPlayful)]).filter((c) => !usedIds.has(c.id));
  chosen.push(...leftover.slice(0, Math.max(0, total - chosen.length)));
  return smartMixQueue(chosen);
}

// Compute consent-safe flags for the 2 watching partners (pA & pB) in a cross-couple scene!
function getSideOptsForPair(state, stage, pA, pB, { beforeFirstKiss = false } = {}) {
  if (!pA || !pB) return { beforeFirstKiss };
  const notPlatonic =
    state.baseContact[pA.id]?.[pB.id] !== 'no' && state.baseContact[pB.id]?.[pA.id] !== 'no';
  if (!notPlatonic) return { otherCanTouch: false, otherCanKiss: false, otherCanHands: false, beforeFirstKiss };

  const otherCanTouch = hasSymmetricMatch(state, 3, pA.id, pB.id, 'touch');
  const otherCanKiss = !beforeFirstKiss && hasSymmetricMatch(state, 3, pA.id, pB.id, 'kiss');
  const otherCanHands =
    hasSymmetricMatch(state, 4, pA.id, pB.id, 'intimateHands') ||
    hasSymmetricMatch(state, 4, pA.id, pB.id, 'upperBody') ||
    (stage >= 5 && (hasSymmetricMatch(state, 6, pA.id, pB.id, 'sex') ||
      hasDirectedMatch(state, 5, pA.id, pB.id, 'oralGive', 'oralReceive') ||
      hasDirectedMatch(state, 5, pB.id, pA.id, 'oralGive', 'oralReceive')));

  const allNaked = state.players.every((p) => (state.clothing[p.id] ?? 3) === 0);
  return { otherCanTouch, otherCanKiss, otherCanHands, beforeFirstKiss, allNaked };
}

// Strict voter-aware & consent-safe Geheimwunsch placement (plays ALL matched wishes up to maxCount!)
function appendWishCards(state, stage, queue, matchedPairs, { maxCount = 3, wishOpts = {}, pairCounts = {} } = {}) {
  const seen = new Set(state.seenCardIds || []);
  const wishes = computeMatchedWishes(state, stage);
  const addedKeys = new Set();

  for (const w of shuffle(wishes)) {
    if (addedKeys.size >= maxCount) break;
    // NEVER emit bareback wishes when 4/4 bare consent or bare partner veto fails!
    if ((w.key === 'w6_bare_ok' || w.key === 'w7_bare') && !hasBareConsent(state, stage)) {
      continue;
    }
    const def = w.def || {};
    const voterIds = new Set(w.voters.map((v) => v.id));

    // Guard full-swap wishes & strict voter-matched pairing (NEVER force a non-voter into a pair wish!)
    let pair = null;
    if (w.key === 'w6_live_swap') {
      pair = findDisjointSwapPair(state.players, matchedPairs);
      if (!pair) continue;
    } else if (w.key === 'w5_cuck_cheer') {
      // Cuckold/Hotwife wishes use opposite-sex cross pairs whenever available
      const mfVoters = matchedPairs.filter(([a, b]) =>
        voterIds.has(a.id) && voterIds.has(b.id) && a.pronoun !== b.pronoun && a.pronoun !== 'n' && b.pronoun !== 'n'
      );
      const mfAny = matchedPairs.filter(([a, b]) => a.pronoun !== b.pronoun && a.pronoun !== 'n' && b.pronoun !== 'n');
      pair = pickFairestPair(mfVoters.length ? mfVoters : (mfAny.length ? mfAny : matchedPairs), pairCounts);
      if (!pair) continue;
    } else if (matchedPairs.length > 0) {
      const voterPairs = matchedPairs.filter(([a, b]) => voterIds.has(a.id) && voterIds.has(b.id));
      if (voterPairs.length > 0) {
        pair = pickFairestPair(voterPairs, pairCounts);
      } else if (def.sensitive || def.needsPair) {
        // Check if an own couple both voted for this wish (safe fallback for own-couple play!), else skip!
        const ownCoupleVoters = w.voters.length === 2 && w.voters[0].coupleId === w.voters[1].coupleId
          ? [w.voters[0], w.voters[1]]
          : null;
        if (ownCoupleVoters && !def.sensitive) {
          pair = ownCoupleVoters;
        } else {
          continue;
        }
      } else {
        const partialVoterPairs = matchedPairs.filter(([a, b]) => voterIds.has(a.id) || voterIds.has(b.id));
        pair = pickFairestPair(partialVoterPairs.length > 0 ? partialVoterPairs : matchedPairs, pairCounts);
      }
    } else if (def.needsPair || def.sensitive) {
      const ownCoupleVoters = w.voters.length === 2 && w.voters[0].coupleId === w.voters[1].coupleId && !def.sensitive
        ? [w.voters[0], w.voters[1]]
        : null;
      if (ownCoupleVoters) {
        pair = ownCoupleVoters;
      } else {
        continue;
      }
    }

    const card = buildWishCard(stage, w.key, state.players, pair, getPartner, wishOpts);
    if (card && !seen.has(card.id)) {
      queue.push(card);
      addedKeys.add(w.key);
    }
  }
  return addedKeys;
}

function compactShuffle(cards, maxLen) {
  if (cards.length <= maxLen) return smartMixQueue(cards);
  // Strict priority so matched Chains NEVER get dropped in S3 and Kinks NEVER get starved in S6!
  const tier1Chains = cards.filter((c) => c.id.startsWith('chain_'));
  const tier2Bare = cards.filter((c) => c.id.startsWith('bare_'));
  const tier3Rec = cards.filter((c) => c.id === 'kink_recording_once');
  const tier4Kinks = shuffle(cards.filter((c) => c.id.startsWith('kink_') && c.id !== 'kink_recording_once')).slice(0, 2);
  const tier5Special = shuffle(cards.filter((c) => c.id.startsWith('fourway_') || c.id.startsWith('wish_')));
  const ordered = [...tier1Chains, ...tier2Bare, ...tier3Rec, ...tier4Kinks, ...tier5Special];
  const kept = [];
  const keptIds = new Set();
  for (const c of ordered) {
    if (kept.length >= maxLen) break;
    if (!keptIds.has(c.id)) {
      kept.push(c);
      keptIds.add(c.id);
    }
  }
  const rest = shuffle(cards.filter((c) => !keptIds.has(c.id)));
  return smartMixQueue([...kept, ...rest.slice(0, Math.max(0, maxLen - kept.length))]);
}

function appendChainCards(state, stage, targetArr) {
  const chains = state.matchedChains?.[stage] || [];
  const seen = new Set(state.seenCardIds || []);
  for (const ch of chains) {
    const card = buildChainCard(ch, state.players, getPartner);
    if (card && !seen.has(card.id)) {
      targetArr.push(card);
    }
  }
}

function getDisjointPairCouple(players, pairs) {
  const first = findDisjointSwapPair(players, pairs);
  if (!first) return null;
  const pA = getPartner(players, first[0].id);
  const pB = getPartner(players, first[1].id);
  return { pairA: first, pairB: [pA, pB] };
}

// Catch-up undressing for players who consented to be more undressed (skinLimit <= target)
// but still wear clothes (clothing > target) when entering a hotter stage!
function pushCatchupUndressIfNeeded(state, stage, targetLevel, queue) {
  const lagging = state.players.filter(
    (p) => (state.skinLimit[p.id] ?? 3) <= targetLevel && (state.clothing[p.id] ?? 3) > targetLevel
  );
  if (lagging.length > 0) {
    queue.push(buildCatchupUndressCard(stage, targetLevel, lagging));
  }
}

export function buildStageQueue(state, stage, { unseenOnly = false } = {}) {
  const { players } = state;
  const pickVariants = (count) => shuffle(Array.from({ length: count }, (_, i) => i));
  const openCrossPairs = getOpenCrossPairs(state);
  const allCrossOpen = openCrossPairs.length === 4;
  const pairCounts = {};

  if (stage === 1) {
    return pickPlayfulMix(state, buildStage1Cards(players, state.seedBase, { reunion: Boolean(state.reunion) }), 8, 3);
  }

  const matches = computeStageMatches(state, stage);
  const activeKinks = computeActiveKinks(state);
  const matchedWishesNow = new Set(computeMatchedWishes(state, stage).map((w) => w.key));

  if (stage === 2) {
    const c2 = state.checkins[2] || {};
    const allowFlirtBets = players.every((p) => c2[p.id]?.self?.flirtBets !== false);
    const allowCouchMove = players.every((p) => c2[p.id]?.self?.moveCouch !== false);
    let all = buildStage2Cards(players, {
      willingTo2: matches.willingTo2,
      clothing: state.clothing,
      seedBase: state.seedBase,
      openCrossPairs,
      reunion: Boolean(state.reunion),
    });
    if (!allowFlirtBets) {
      all = all.filter((c) => c.type !== 'risk' && c.id !== 's2_dare_whisper');
    }
    // Guarantee `s2_comfy_undress` in Stage 2 whenever players consented to loosen up!
    const guaranteed = matches.willingTo2.some((p) => (state.clothing[p.id] ?? 3) >= 3) ? ['s2_comfy_undress'] : [];
    const batch = pickPlayfulMix(state, all, 8, 3, guaranteed);
    if (state.kinksAsked) {
      const s2Kinks = buildKinkCards(2, players, activeKinks, openCrossPairs, getPartner, state.seenCardIds, matchedWishesNow, state.kinks);
      batch.push(...shuffle(s2Kinks).slice(0, 1));
    }
    appendWishCards(state, 2, batch, openCrossPairs, { maxCount: 2, pairCounts });
    appendChainCards(state, 2, batch);

    const needsKinkPause = !state.kinksAsked && !state.seenCardIds.includes('s2_kink_pause');
    const hasCouch = allowCouchMove && !state.seenCardIds.includes('s2_move_couch');
    const maxPlayCards = 12 - (needsKinkPause ? 1 : 0) - (hasCouch ? 1 : 0);
    const capped = compactShuffle(batch, maxPlayCards);

    // Insert the one-time Kinks/Preferences short pause right halfway through Stage 2!
    if (needsKinkPause) {
      const mid = Math.min(4, Math.max(2, Math.floor(capped.length / 2)));
      capped.splice(mid, 0, buildStage2KinkPauseCard());
    }
    if (hasCouch) {
      capped.push(buildStage2CouchMoveCard(players, openCrossPairs));
    }
    return dedupeRound(capped);
  }

  const queue = [];

  if (stage === 3) {
    const s3ChainTemplates = new Set((state.matchedChains?.[3] || []).map((ch) => ch.template));
    // Rich clothed make-out ramp: 9 heavy clothed petting & breast-tease variants (0..8) + 5 playful touch variants (9..13)
    const clothedEroticPool = s3ChainTemplates.has('crotch_over') ? [1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const clothedEroticVars = shuffle(clothedEroticPool);
    const playfulTouchVars = shuffle([9, 10, 11, 12, 13]);
    const touchVars = [clothedEroticVars[0], clothedEroticVars[1], playfulTouchVars[0], clothedEroticVars[2]];
    // Skip `s3_kiss_wall` (variant 1) if `wall_makeout` chain already matched!
    const kissVars = shuffle(s3ChainTemplates.has('wall_makeout') ? [0, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7]);
    const touchBlock = [];
    const kissBlock = [];
    const needUnderwear = matches.willingTo1.filter((p) => (state.clothing[p.id] ?? 3) > 1);
    const willBeUnderwear = needUnderwear.length > 0 && !state.unlockedAnchors.includes('partial_undress');

    if (matches.touch.length > 0) {
      pushAnchorIfNeeded(state, queue, 'light_touch');
      const touchCardCount = 2;
      for (let idx = 0; idx < touchCardCount; idx++) {
        const picked = pickFairestPair(matches.touch, pairCounts);
        if (!picked) break;
        const [first, second] = orderForFairFocus(state, picked[0], picked[1]);
        const pA = getPartner(players, first.id);
        const pB = getPartner(players, second.id);
        const card = buildStage3TouchScene(
          first, second, pA, pB, touchVars[idx],
          // NEVER spoil first kiss or crotch-massage before anchor_kissing!
          getSideOptsForPair(state, 3, pA, pB, { beforeFirstKiss: true })
        );
        card.matchMeta = { stage: 3, key: 'touch', pair: [picked[0].id, picked[1].id] };
        touchBlock.push(card);
      }
    }

    if (needUnderwear.length > 0 && matches.touch.length > 0 && !s3ChainTemplates.has('strip_touch')) {
      const eligible = matches.touch.filter(([a, b]) => needUnderwear.some((p) => p.id === a.id || p.id === b.id));
      const pair = pickFairestPair(eligible.length ? eligible : matches.touch, pairCounts);
      if (pair) {
        const [ta, tb] = orderForFairFocus(state, pair[0], pair[1]);
        const canUndressA = (state.skinLimit[ta.id] ?? 3) <= 1 && (state.clothing[ta.id] ?? 3) > 2;
        const canUndressB = (state.skinLimit[tb.id] ?? 3) <= 1 && (state.clothing[tb.id] ?? 3) > 2;
        if (canUndressA || canUndressB) {
          const pA = getPartner(players, ta.id);
          const pB = getPartner(players, tb.id);
          touchBlock.push(buildStage3TopOffCard(ta, tb, pA, pB, {
            canUndressA,
            canUndressB,
            sideOpts: getSideOptsForPair(state, 3, pA, pB, { beforeFirstKiss: true }),
          }));
        }
      }
    }
    queue.push(...touchBlock);

    if (matches.kiss.length > 0) {
      pushAnchorIfNeeded(state, queue, 'kissing');
      const kissCap = matches.kiss.length === 1 ? 1 : 2;
      for (let idx = 0; idx < kissCap; idx++) {
        const picked = pickFairestPair(matches.kiss, pairCounts);
        if (!picked) break;
        const [first, second] = orderForFairFocus(state, picked[0], picked[1]);
        const pA = getPartner(players, first.id);
        const pB = getPartner(players, second.id);
        const card = buildStage3KissScene(
          first, second, pA, pB, kissVars[idx],
          getSideOptsForPair(state, 3, pA, pB, { beforeFirstKiss: false })
        );
        card.matchMeta = { stage: 3, key: 'kiss', pair: [picked[0].id, picked[1].id] };
        kissBlock.push(card);
      }
      const edgePair = pickFairestPair(matches.kiss, pairCounts);
      if (edgePair) {
        const [ea, eb] = orderForFairFocus(state, edgePair[0], edgePair[1]);
        const pEA = getPartner(players, ea.id);
        const pEB = getPartner(players, eb.id);
        kissBlock.push(buildStage3EdgeTeaseCard(ea, eb, pEA, pEB, getSideOptsForPair(state, 3, pEA, pEB)));
      }
      queue.push(...shuffle(kissBlock));
    }

    const tail = [];
    if (matches.touch.length === 1 && matches.kiss.length <= 1) {
      tail.push(buildStage3FallbackCoupleCard(players));
    } else if (matches.touch.length > 0 && !matchedWishesNow.has('w3_four_chain')) {
      const disjointKiss = getDisjointPairCouple(players, matches.kiss);
      const focusPair = pickFairestPair(matches.touch, pairCounts);
      tail.push(
        buildFourWayScene(3, players, {
          pairA: disjointKiss?.pairA,
          pairB: disjointKiss?.pairB,
          focus: focusPair ? focusPair[1] : players[0],
          actor: focusPair ? focusPair[0] : null,
          canAllTouch: allCrossOpen && matches.touch.length >= 4,
          variantIndex: disjointKiss ? 1 : Math.floor(Math.random() * 2),
        })
      );
    }

    const riskPool = matches.kiss.length ? matches.kiss : matches.touch;
    const riskPair = pickFairestPair(riskPool, pairCounts);
    if (riskPair) {
      const [first, second] = orderForFairFocus(state, riskPair[0], riskPair[1]);
      tail.push(
        buildStage3RiskCard(first, second, getPartner(players, first.id), getPartner(players, second.id), {
          canKiss: matches.kiss.length > 0,
          canUndressA: (state.skinLimit[first.id] ?? 3) <= 1,
          clothing: state.clothing,
          willAlreadyBeUnderwear: willBeUnderwear,
          variantIndex: Math.floor(Math.random() * 2),
        })
      );
    }
    const wishKeys3 = appendWishCards(state, 3, tail, riskPool, { maxCount: 2, pairCounts });
    appendChainCards(state, 3, tail);
    const s3KinkPairs = matches.touch.length ? matches.touch : openCrossPairs;
    const s3Kinks = buildKinkCards(3, players, activeKinks, s3KinkPairs, getPartner, state.seenCardIds, wishKeys3, state.kinks);
    tail.push(...shuffle(s3Kinks).slice(0, 2));

    // Reserve slots for trailing partial_undress + bed_prep so Stage 3 stays crisp (<= 12 cards!)
    const trailingSlots = (needUnderwear.length > 0 && !state.unlockedAnchors.includes('partial_undress') ? 1 : 0)
      + (!state.seenCardIds.includes('s3_move_bed_prep') ? 1 : 0);
    const maxTail3 = Math.max(2, 12 - queue.length - trailingSlots);
    queue.push(...compactShuffle(tail, maxTail3));

    if (needUnderwear.length > 0) {
      pushAnchorIfNeeded(state, queue, 'partial_undress', needUnderwear);
    }

    if (queue.length === 0) {
      pushAnchorIfNeeded(state, queue, 'light_touch');
      queue.push(buildStage3FallbackCoupleCard(players));
    }

    if (!state.seenCardIds.includes('s3_move_bed_prep')) {
      queue.push(buildBedPrepCard(players));
    }

    return dedupeRound(unseenOnly ? preferUnseen(state, queue) : queue);
  }

  if (stage === 4) {
    const handVars = pickVariants(10);
    const upperVars = pickVariants(5);
    const keepLingerie = Boolean(activeKinks.lingerie || matchedWishesNow.has('w4_keep_lingerie'));
    const needsHandsAnchor = matches.upperBody.length > 0 || matches.intimateHands.length > 0;
    if (needsHandsAnchor) {
      pushAnchorIfNeeded(state, queue, 'intimate_hands');
    }

    // STEP 1 in Stage 4: Erotic contact WHILE STILL IN UNDERWEAR (balanced across matched pairs!)
    const anyStillClothed = players.some((p) => (state.clothing[p.id] ?? 3) > 0);
    if (anyStillClothed && matches.intimateHands.length > 0) {
      const p1Pair = pickFairestPair(matches.intimateHands, pairCounts);
      const [first, second] = orderForFairFocus(state, p1Pair[0], p1Pair[1]);
      const pA = getPartner(players, first.id);
      const pB = getPartner(players, second.id);
      queue.push(buildStage4UnderwearTeaseScene(first, second, pA, pB, getSideOptsForPair(state, 4, pA, pB)));

      const p2Pair = pickFairestPair(matches.intimateHands, pairCounts);
      const [ga, gb] = orderForFairFocus(state, p2Pair[0], p2Pair[1]);
      const pGA = getPartner(players, ga.id);
      const pGB = getPartner(players, gb.id);
      queue.push(buildStage4UnderwearGrindScene(ga, gb, pGA, pGB, getSideOptsForPair(state, 4, pGA, pGB)));
    }

    // STEP 2 in Stage 4: Slow strip & undressing (or Lingerie-On mode!) — NEVER strip same person twice!
    const stillDressedAboveNaked = matches.willingTo0.filter((p) => (state.clothing[p.id] ?? 3) > 0);
    if (stillDressedAboveNaked.length > 0) {
      if (keepLingerie) {
        pushAnchorIfNeeded(state, queue, 'full_undress', stillDressedAboveNaked, { keepLingerie: true });
      } else {
        let strippedId = null;
        const stripPool = matches.intimateHands.length ? matches.intimateHands : matches.upperBody;
        const eligibleStrip = stripPool.filter(([a, b]) => stillDressedAboveNaked.some((p) => p.id === a.id || p.id === b.id));
        const stripPair = pickFairestPair(eligibleStrip.length ? eligibleStrip : stripPool, pairCounts);
        if (stripPair) {
          const candidateB = stillDressedAboveNaked.find((p) => p.id === stripPair[0].id || p.id === stripPair[1].id);
          if (candidateB) {
            const sa = candidateB.id === stripPair[0].id ? stripPair[1] : stripPair[0];
            const pSA = getPartner(players, sa.id);
            const pSB = getPartner(players, candidateB.id);
            queue.push(buildStage4SlowStripScene(sa, candidateB, pSA, pSB, getSideOptsForPair(state, 4, pSA, pSB)));
            strippedId = candidateB.id;
          }
        }
        const remainingToUndress = stillDressedAboveNaked.filter((p) => p.id !== strippedId);
        if (remainingToUndress.length > 0) {
          pushAnchorIfNeeded(state, queue, 'full_undress', remainingToUndress);
        }
      }
    }

    // STEP 3 in Stage 4: Bare-skin scenes + Genuine 4-way + Kinks + Chains
    const middle = [];
    const upperCap = Math.min(2, matches.upperBody.length);
    for (let idx = 0; idx < upperCap; idx++) {
      const picked = pickFairestPair(matches.upperBody, pairCounts);
      const [first, second] = orderForFairFocus(state, picked[0], picked[1]);
      // When one player is female and a breast-focus variant (idx >= 2) is picked, favor exploring her breasts!
      const ordered = (upperVars[idx] >= 2 && first.pronoun === 'f' && second.pronoun !== 'f') ? [second, first] : [first, second];
      const pA = getPartner(players, ordered[0].id);
      const pB = getPartner(players, ordered[1].id);
      const card = buildStage4UpperBodyScene(ordered[0], ordered[1], pA, pB, upperVars[idx], getSideOptsForPair(state, 4, pA, pB));
      card.matchMeta = { stage: 4, key: 'upperBody', pair: [picked[0].id, picked[1].id] };
      middle.push(card);
    }

    for (let idx = 0; idx < Math.min(2, matches.intimateHands.length); idx++) {
      const picked = pickFairestPair(matches.intimateHands, pairCounts);
      const [first, second] = orderForFairFocus(state, picked[0], picked[1]);
      const pA = getPartner(players, first.id);
      const pB = getPartner(players, second.id);
      const card = buildStage4HandsScene(first, second, pA, pB, handVars[idx], getSideOptsForPair(state, 4, pA, pB));
      card.matchMeta = { stage: 4, key: 'intimateHands', pair: [picked[0].id, picked[1].id] };
      middle.push(idx === 0 ? applyKinkTwistToCard(card, 4, activeKinks, handVars[idx]) : card);
    }

    // Genuine 4-way scene in Stage 4 (avoid duplicating `four_hands_one` chain!)
    const s4ChainTemplates = new Set((state.matchedChains?.[4] || []).map((ch) => ch.template));
    if (matches.intimateHands.length > 0) {
      const fwPair = pickFairestPair(matches.intimateHands, pairCounts);
      const [fwActor, fwFocus] = orderForFairFocus(state, fwPair[0], fwPair[1]);
      middle.push(
        buildFourWayScene(4, players, {
          focus: fwFocus,
          actor: fwActor,
          canAllTouch: allCrossOpen && matches.upperBody.length >= 4,
          variantIndex: s4ChainTemplates.has('four_hands_one') ? 1 : Math.floor(Math.random() * 2),
        })
      );
    }

    const activePairs = matches.intimateHands.length ? matches.intimateHands : matches.upperBody;
    const riskPair = pickFairestPair(activePairs, pairCounts);
    if (riskPair) {
      const [first, second] = orderForFairFocus(state, riskPair[0], riskPair[1]);
      middle.push(buildStage4RiskCard(first, second, getPartner(players, second.id), { canHands: matches.intimateHands.length > 0 }));
    }

    const wishKeys = appendWishCards(state, 4, middle, activePairs, { maxCount: 2, pairCounts });
    appendChainCards(state, 4, middle);
    const sortedActivePairs = [...activePairs].sort((p1, p2) => (pairCounts[pairKey(p1[0], p1[1])] || 0) - (pairCounts[pairKey(p2[0], p2[1])] || 0));
    const kinkCards = buildKinkCards(4, players, activeKinks, sortedActivePairs, getPartner, state.seenCardIds, wishKeys, state.kinks);
    middle.push(...shuffle(kinkCards).slice(0, 2));
    // Keep Stage 4 punchy (never bloat past 12 cards even when underwear + strip + 4-way + kinks all fire)
    const maxMiddle = Math.max(4, 12 - queue.length);
    queue.push(...compactShuffle(middle, maxMiddle));

    if ((matches.sameRoom && queue.length <= 9) || queue.length === 0) {
      pushAnchorIfNeeded(state, queue, 'intimate_hands');
      queue.push(buildStage4SameRoomCard(players));
    }

    return dedupeRound(unseenOnly ? preferUnseen(state, queue) : queue);
  }

  if (stage === 5) {
    const oralVars = pickVariants(8);
    const mixVars = pickVariants(8);
    pushCatchupUndressIfNeeded(state, 5, 0, queue);
    pushAnchorIfNeeded(state, queue, 'oral');

    if (matches.oral.length > 0) {
      // Pick distinct pairs fairly instead of repeating the same pair across bridge + oral + mix + risk!
      const oralAsPairs = matches.oral.map((m) => [m.giver, m.receiver]);
      const pickOralMatch = () => {
        const pair = pickFairestPair(oralAsPairs, pairCounts);
        if (!pair) return matches.oral[0];
        const matchingDirs = matches.oral.filter(
          (m) => (m.giver.id === pair[0].id && m.receiver.id === pair[1].id) || (m.giver.id === pair[1].id && m.receiver.id === pair[0].id)
        );
        return matchingDirs[Math.floor(Math.random() * matchingDirs.length)];
      };

      const bridge = pickOralMatch();
      const pBG = getPartner(players, bridge.giver.id);
      const pBR = getPartner(players, bridge.receiver.id);

      // SMOOTH RAMP: 1. Lip-Tease Bridge + 2. Non-Oral Intimate Mix BEFORE first active cross-couple Oral!
      queue.push(buildStage5LipTeaseBridge(bridge.giver, bridge.receiver, pBG, pBR, getSideOptsForPair(state, 5, pBG, pBR)));
      const warmMatch = pickOralMatch();
      const [warmA, warmB] = orderForFairFocus(state, warmMatch.giver, warmMatch.receiver);
      const pWA = getPartner(players, warmA.id);
      const pWB = getPartner(players, warmB.id);
      queue.push(buildStage5IntimateMixScene(warmA, warmB, pWA, pWB, mixVars[0], getSideOptsForPair(state, 5, pWA, pWB)));

      const body = [];
      for (let idx = 0; idx < Math.min(2, matches.oral.length); idx++) {
        const { giver, receiver } = pickOralMatch();
        const pG = getPartner(players, giver.id);
        const pR = getPartner(players, receiver.id);
        const sOpts = getSideOptsForPair(state, 5, pG, pR);
        const oralCard = buildStage5OralScene(giver, receiver, pG, pR, oralVars[idx], sOpts);
        oralCard.matchMeta = { stage: 5, key: 'oral', giver: giver.id, receiver: receiver.id };
        body.push(idx === 0 ? applyKinkTwistToCard(oralCard, 5, activeKinks, oralVars[idx]) : oralCard);

        if (idx === 0) {
          const mixMatch = pickOralMatch();
          const [mA, mB] = orderForFairFocus(state, mixMatch.giver, mixMatch.receiver);
          const pMA = getPartner(players, mA.id);
          const pMB = getPartner(players, mB.id);
          body.push(buildStage5IntimateMixScene(mA, mB, pMA, pMB, mixVars[1], getSideOptsForPair(state, 5, pMA, pMB)));
        }
      }

      // Genuine 4-way scene in Stage 5!
      const fwOral = pickOralMatch();
      let relayA = null, relayB = null;
      for (const m1 of shuffle(matches.oral)) {
        const m2 = matches.oral.find(
          (x) => x.giver.id !== m1.giver.id && x.giver.id !== m1.receiver.id && x.receiver.id !== m1.giver.id && x.receiver.id !== m1.receiver.id
        );
        if (m2) {
          relayA = [m1.giver, m1.receiver];
          relayB = [m2.giver, m2.receiver];
          break;
        }
      }
      body.push(
        buildFourWayScene(5, players, {
          focus: fwOral.receiver,
          actor: fwOral.giver,
          pairA: relayA,
          pairB: relayB,
          canAllTouch: allCrossOpen,
          // Avoid duplicating w5_throne_three (`Alle für eine Person`) with `fourway_s5_center` (variant 0)!
          variantIndex: matchedWishesNow.has('w5_throne_three') ? (relayA ? 2 : 1) : Math.floor(Math.random() * 3),
        })
      );

      const risk = pickOralMatch();
      body.push(buildStage5RiskCard(risk.giver, risk.receiver, getPartner(players, risk.receiver.id)));

      const mutualOral = matches.oral.find((m) =>
        matches.oral.some((rev) => rev.giver.id === m.receiver.id && rev.receiver.id === m.giver.id)
      );
      const mutualOralPair = mutualOral ? [mutualOral.giver, mutualOral.receiver] : null;

      const wishKeys = appendWishCards(state, 5, body, oralAsPairs, { maxCount: 2, wishOpts: { mutualOralPair }, pairCounts });
      appendChainCards(state, 5, body);
      const sortedOralPairs = [...oralAsPairs].sort((p1, p2) => (pairCounts[pairKey(p1[0], p1[1])] || 0) - (pairCounts[pairKey(p2[0], p2[1])] || 0));
      const kinkCards = buildKinkCards(5, players, activeKinks, sortedOralPairs, getPartner, state.seenCardIds, wishKeys, state.kinks);
      const recCard = kinkCards.find((c) => c.id === 'kink_recording_once');
      const otherKinks = shuffle(kinkCards.filter((c) => c.id !== 'kink_recording_once'));
      body.push(...(recCard ? [recCard, ...otherKinks.slice(0, 1)] : otherKinks.slice(0, 2)));
      const maxBody5 = Math.max(4, 12 - queue.length);
      queue.push(...compactShuffle(body, maxBody5));
    } else {
      // Same-Room Fallback: NEVER force platonic partners into a cross-sidequest!
      queue.push(buildStage5SameRoomOralCard(players));
      const [c1a, c1b] = players.filter((p) => p.coupleId === 1);
      const [c2a, c2b] = players.filter((p) => p.coupleId === 2);
      queue.push(buildStage5IntimateMixScene(c1a, c1b, c2a, c2b, mixVars[0] % 2 === 0 ? 0 : 2, { isSameRoomCouple: true }));
      queue.push(buildSensualPauseCard(5, players));
      const wishKeys = appendWishCards(state, 5, queue, [], { maxCount: 2, pairCounts });
      queue.push(...buildKinkCards(5, players, activeKinks, [], getPartner, state.seenCardIds, wishKeys, state.kinks).slice(0, 2));
    }

    if (matches.sameRoom && matches.oral.length > 0 && queue.length <= 9) {
      queue.push(buildStage5SameRoomOralCard(players));
    }

    return dedupeRound(unseenOnly ? preferUnseen(state, queue) : queue);
  }

  if (stage === 6) {
    const sexVars = pickVariants(8);
    const bareVars = pickVariants(4);
    const bareActive = hasBareConsent(state, 6);
    pushCatchupUndressIfNeeded(state, 6, 0, queue);
    pushAnchorIfNeeded(state, queue, 'full_swap');

    if (matches.sex.length > 0) {
      const threshPair = pickFairestPair(matches.sex, pairCounts);
      const [ta, tb] = orderForFairFocus(state, threshPair[0], threshPair[1]);
      const pTA = getPartner(players, ta.id);
      const pTB = getPartner(players, tb.id);
      queue.push(buildStage6ThresholdBridge(ta, tb, pTA, pTB, getSideOptsForPair(state, 6, pTA, pTB)));

      const body = [];
      const sexCap = Math.min(3, Math.max(2, matches.sex.length));
      for (let idx = 0; idx < sexCap; idx++) {
        const picked = pickFairestPair(matches.sex, pairCounts);
        const [first, second] = orderForFairFocus(state, picked[0], picked[1]);
        const pA = getPartner(players, first.id);
        const pB = getPartner(players, second.id);
        const sOpts = getSideOptsForPair(state, 6, pA, pB);
        const card = buildStage6SexScene(
          first, second, pA, pB,
          sexVars[idx], { allowAnal: activeKinks.anal, otherCanHands: sOpts.otherCanHands }
        );
        card.matchMeta = { stage: 6, key: 'sex', pair: [picked[0].id, picked[1].id] };
        body.push(idx === 0 ? applyKinkTwistToCard(card, 6, activeKinks, sexVars[idx]) : card);
      }

      // Multiple concrete "Ohne Kondom" scenes whenever ALL 4 consented (strict 4/4 + zero bare veto)!
      // Account for `bare_custom` chain so the same pair never gets 2 bareback cards back-to-back!
      const s6Chains = state.matchedChains?.[6] || [];
      const bareCustomChain = s6Chains.find((ch) => ch.template === 'bare_custom');
      let bareAdded = bareCustomChain ? 1 : 0;
      if (bareCustomChain) {
        const ba = players.find((p) => p.id === bareCustomChain.roles.a);
        const bb = players.find((p) => p.id === bareCustomChain.roles.b);
        if (ba && bb) pairCounts[pairKey(ba, bb)] = (pairCounts[pairKey(ba, bb)] || 0) + 1;
      }
      if (bareActive) {
        const mfSexPairs = matches.sex.filter(([a, b]) => (a.pronoun === 'm' && b.pronoun === 'f') || (a.pronoun === 'f' && b.pronoun === 'm'));
        const targetBareCount = Math.min(2, Math.max(1, mfSexPairs.length));
        for (let bIdx = bareAdded; bIdx < targetBareCount; bIdx++) {
          const bPair = pickFairestPair(mfSexPairs, pairCounts);
          if (!bPair) break;
          const pA = getPartner(players, bPair[0].id);
          const pB = getPartner(players, bPair[1].id);
          const bareCard = buildBareScene(6, bPair[0], bPair[1], pA, pB, bareVars[bIdx], getSideOptsForPair(state, 6, pA, pB));
          if (bareCard) {
            body.push(bareCard);
            bareAdded += 1;
          }
        }
      }

      // Genuine 4-way sex scene!
      const disjointSex = getDisjointPairCouple(players, matches.sex);
      const canFaceKiss = hasSymmetricMatch(state, 3, players[0].id, players[2].id, 'kiss');
      body.push(
        buildFourWayScene(6, players, {
          pairA: disjointSex?.pairA,
          pairB: disjointSex?.pairB,
          hasDisjointSwap: Boolean(disjointSex),
          canFaceKiss,
          variantIndex: Math.floor(Math.random() * 3),
        })
      );

      // Only add full-swap card using an exact disjoint swap pair where BOTH new pairs are matched!
      const swapPair = findDisjointSwapPair(players, matches.sex);
      if (swapPair && !matchedWishesNow.has('w6_live_swap')) {
        body.push(buildStage6RiskCard(swapPair[0], swapPair[1], getPartner(players, swapPair[0].id), getPartner(players, swapPair[1].id)));
      }

      const wishKeys = appendWishCards(state, 6, body, matches.sex, { maxCount: 2, pairCounts });
      if (bareAdded > 0) {
        // Real concrete bareback scenes are already in `body`, so drop the generic info-only card if present
        const infoIdx = body.findIndex((c) => c.id === 'wish_s6_w6_bare_ok');
        if (infoIdx >= 0) body.splice(infoIdx, 1);
      }
      appendChainCards(state, 6, body);
      const sortedSexPairs = [...matches.sex].sort((p1, p2) => (pairCounts[pairKey(p1[0], p1[1])] || 0) - (pairCounts[pairKey(p2[0], p2[1])] || 0));
      const kinkCards = buildKinkCards(6, players, activeKinks, sortedSexPairs, getPartner, state.seenCardIds, wishKeys, state.kinks);
      const recCard = kinkCards.find((c) => c.id === 'kink_recording_once');
      const otherKinks = shuffle(kinkCards.filter((c) => c.id !== 'kink_recording_once'));
      body.push(...(recCard ? [recCard, ...otherKinks.slice(0, 1)] : otherKinks.slice(0, 2)));
      const maxBody6 = Math.max(4, 9 - queue.length);
      queue.push(...compactShuffle(body, maxBody6));
    } else {
      if (matches.sameRoom) queue.push(buildStage6SameRoomSexCard(players));
      queue.push(buildSensualPauseCard(6, players));
      const wishKeys = appendWishCards(state, 6, queue, [], { maxCount: 2, pairCounts });
      queue.push(...buildKinkCards(6, players, activeKinks, [], getPartner, state.seenCardIds, wishKeys, state.kinks).slice(0, 2));
    }

    if (matches.sameRoom && matches.sex.length > 0 && queue.length <= 8) {
      queue.push(buildStage6SameRoomSexCard(players));
    }

    const slowPair = matches.sex.length > 0 ? pickFairestPair(matches.sex, pairCounts) : null;
    queue.push(buildStage6SlowMoCard(players, slowPair));
    return dedupeRound(unseenOnly ? preferUnseen(state, queue) : queue);
  }

  if (stage === 7) {
    const matchedMap = new Map();
    for (const [a, b] of matches.climaxTogether) {
      if (!matchedMap.has(a.id)) matchedMap.set(a.id, b);
      if (!matchedMap.has(b.id)) matchedMap.set(b.id, a);
    }

    const matchedWishes = new Set(computeMatchedWishes(state, 7).map((w) => w.key));
    const bare = hasBareConsent(state, 7) && hasMfPairInGroup(players);
    const cumPlay = matchedWishes.has('w7_cum_play') && hasMalePlayer(players);
    const commandCum = matchedWishes.has('w7_command_cum');
    const toyFinish = Boolean(activeKinks.toys || matchedWishes.has('w7_toy_finish'));
    const watched = Boolean(matches.climaxWatched || activeKinks.voyeur || matchedWishes.has('w7_watch_closeup'));
    const climaxVars = pickVariants(3);

    // If `finish_whisper_command` chain matched for a player, REPLACE their regular climax card (never double-climax after Afterglow!)
    const s7Chains = state.matchedChains?.[7] || [];
    const climaxChainByPlayer = new Map();
    const otherS7Chains = [];
    for (const ch of s7Chains) {
      if (ch.template === 'finish_whisper_command' && ch.roles?.a) {
        climaxChainByPlayer.set(ch.roles.a, ch);
      } else {
        otherS7Chains.push(ch);
      }
    }

    // Optional unseen bareback warm-up BEFORE the climax cards (never after the men already finished!)
    if (bare && matches.climaxTogether.length > 0) {
      const mfClimax = matches.climaxTogether.filter(([a, b]) => (a.pronoun === 'm' && b.pronoun === 'f') || (a.pronoun === 'f' && b.pronoun === 'm'));
      if (mfClimax.length > 0) {
        const bp = pickFairestPair(mfClimax, pairCounts);
        const pA = getPartner(players, bp[0].id);
        const pB = getPartner(players, bp[1].id);
        const sOpts = getSideOptsForPair(state, 7, pA, pB);
        const seenBareTypes = new Set(
          (state.seenCardIds || [])
            .filter((id) => id.startsWith('bare_s6_'))
            .map((id) => id.split('_')[2])
        );
        const typeOrder = ['first', 'spoon', 'ride', 'behind'];
        const freshIdx = shuffle([0, 1, 2, 3]).find((i) => !seenBareTypes.has(typeOrder[i]));
        const bareBonus = buildBareScene(7, bp[0], bp[1], pA, pB, freshIdx ?? 2, sOpts);
        if (bareBonus) queue.push(bareBonus);
      }
    }

    // Biologically natural order: non-'m' players first (shuffled), then 'm' players (shuffled)
    const climaxOrder = [
      ...shuffle(players.filter((p) => p.pronoun !== 'm')),
      ...shuffle(players.filter((p) => p.pronoun === 'm')),
    ];
    let manPositionIdx = 0;
    climaxOrder.forEach((focus, idx) => {
      const customChain = climaxChainByPlayer.get(focus.id);
      if (customChain) {
        const cCard = buildChainCard(customChain, players, getPartner);
        if (cCard) {
          cCard.climaxPlayerId = focus.id;
          queue.push(cCard);
          return;
        }
      }

      const partnerFocus = getPartner(players, focus.id);
      const crossHelper = matchedMap.get(focus.id) || null;
      const otherCouple = getCrossCouplePlayers(players, focus.id);
      const helper = crossHelper || otherCouple[0];
      const partnerHelper = getPartner(players, helper.id);

      const actor = crossHelper || partnerFocus;
      const isMf = (focus.pronoun === 'm' && actor.pronoun === 'f') || (focus.pronoun === 'f' && actor.pronoun === 'm');
      const variantIndex = bare && isMf ? 1 : climaxVars[idx % climaxVars.length];
      const posIdx = focus.pronoun === 'm' ? manPositionIdx++ : 0;

      queue.push(
        buildStage7PlayerClimaxCard(focus, helper, partnerFocus, partnerHelper, {
          allowCross: Boolean(crossHelper),
          watched,
          bare,
          cumPlay,
          commandCum,
          toyFinish,
          manPositionIdx: posIdx,
          variantIndex,
        })
      );
    });

    if (matches.climaxWatched) {
      queue.push(buildStage7WatchedCard(players));
    }

    if (matchedWishes.has('w7_watch_closeup') && !matches.climaxWatched) {
      const card = buildWishCard(7, 'w7_watch_closeup', players, matches.climaxTogether[0] || null, getPartner);
      if (card) queue.push(card);
    }
    if (matchedWishes.has('w7_sync_finish')) {
      const card = buildWishCard(7, 'w7_sync_finish', players, matches.climaxTogether[0] || null, getPartner);
      if (card) queue.push(card);
    }
    for (const ch of otherS7Chains) {
      const cCard = buildChainCard(ch, players, getPartner);
      if (cCard) queue.push(cCard);
    }
    if (matchedWishes.has('w7_afterglow')) {
      const card = buildWishCard(7, 'w7_afterglow', players, matches.climaxTogether[0] || null, getPartner);
      if (card) queue.push(card);
    }

    queue.push(buildStage7AftercareCard(players));
    return dedupeRound(unseenOnly ? preferUnseen(state, queue) : queue);
  }

  return dedupeRound(queue);
}

export function evaluateStageCheckin(state, targetStage) {
  const c = state.checkins[targetStage] || {};
  const allReady = state.players.every((p) => Boolean(c[p.id]?.ready));

  if (allReady) {
    if (state.players.every((p) => Boolean(c[p.id]?.kinks))) {
      state.kinksAsked = true;
    }
    state.stage = targetStage;
    state.queue = buildStageQueue(state, targetStage, { unseenOnly: true });
    state.cardIndex = 0;
    state.usingSofter = false;
    return { advanced: true, stage: targetStage };
  }

  // If this was a re-check of the CURRENT stage, rebuild queue cleanly so revoked matches never linger!
  if (targetStage === state.stage) {
    state.queue = buildStageQueue(state, state.stage, { unseenOnly: true });
    state.cardIndex = 0;
    state.usingSofter = false;
    return { advanced: false, stage: state.stage };
  }

  const remainingUnseen = state.queue
    .slice(state.cardIndex)
    .filter((card) => !state.seenCardIds.includes(card.id));

  if (remainingUnseen.length > 0) {
    state.queue = remainingUnseen;
    state.cardIndex = 0;
  } else {
    state.queue = buildStageQueue(state, state.stage, { unseenOnly: true });
    state.cardIndex = 0;
  }

  state.usingSofter = false;
  return { advanced: false, stage: state.stage };
}

export function getCurrentCard(state) {
  return state.queue[state.cardIndex] || null;
}

export function isCardPlayableNow(state, card) {
  if (!card) return false;
  if (card.requiresAnchor && !state.unlockedAnchors.includes(card.requiresAnchor)) {
    return false;
  }
  return true;
}

export function unlockAnchor(state, anchorId) {
  if (anchorId && !state.unlockedAnchors.includes(anchorId)) {
    state.unlockedAnchors.push(anchorId);
  }
}

export function applyClothingEffect(state, card, { tookRiskStake = false } = {}) {
  if (tookRiskStake && card?.stakeUndressPlayerId) {
    const pid = card.stakeUndressPlayerId;
    const target = card.stakeTargetLevel ?? Math.max(0, (state.clothing[pid] ?? 3) - 1);
    state.clothing[pid] = Math.min(state.clothing[pid] ?? 3, target);
    return;
  }
  if (card?.clothingEffect?.mode === 'setMax') {
    for (const pid of card.clothingEffect.playerIds) {
      state.clothing[pid] = Math.min(state.clothing[pid] ?? 3, card.clothingEffect.level);
    }
  }
}

export function advanceCard(state, { completed = true, tookRiskStake = false } = {}) {
  const current = getCurrentCard(state);
  if (current) {
    if (!state.seenCardIds.includes(current.id)) {
      state.seenCardIds.push(current.id);
    }
    // If players consciously skip a Partner-First anchor card (e.g. "already did that!"),
    // acknowledge the anchor instead of silently wiping out the rest of the round!
    if (current.isPartnerAnchor && current.anchorId) {
      unlockAnchor(state, current.anchorId);
    }
    if (completed) {
      state.completedCards += 1;
      applyClothingEffect(state, current, { tookRiskStake });
    }
  }
  state.usingSofter = false;
  state.cardIndex += 1;

  while (state.cardIndex < state.queue.length && !isCardPlayableNow(state, state.queue[state.cardIndex])) {
    state.cardIndex += 1;
  }

  return getCurrentCard(state);
}

export function stepDownStage(state) {
  if (state.stage <= 1) return state.stage;
  state.stage -= 1;
  state.queue = buildStageQueue(state, state.stage, { unseenOnly: true });
  state.cardIndex = 0;
  state.usingSofter = false;
  return state.stage;
}
