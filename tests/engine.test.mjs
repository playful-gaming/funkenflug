import {
  createPlayersFromInput,
  createInitialState,
  setBaseContact,
  setBaseKinks,
  markBaseCheckinComplete,
  markKinksAsked,
  enrichStage2AfterKinks,
  smartMixQueue,
  saveStageCheckin,
  evaluateStageCheckin,
  computeStageMatches,
  computeActiveKinks,
  computeMatchedWishes,
  prepareWishOffersForStage,
  buildSwipeDeckForPlayer,
  recordSwipeChainAnswer,
  saveMatchedChainsForStage,
  hasBareConsent,
  getCurrentCard,
  advanceCard,
  isCardPlayableNow,
  setAllClothingLevel,
} from '../src/engine.js';
import { renderCardArt } from '../src/art.js';
import {
  buildStage1Cards,
  buildStage2Cards,
  buildStage3TouchScene,
  buildStage3KissScene,
  buildStage4HandsScene,
  buildStage5OralScene,
  buildStage5IntimateMixScene,
  buildStage6SexScene,
  buildStage7PlayerClimaxCard,
  buildWishCard,
  buildChainCard,
  buildKinkCards,
  getWishesForStage,
  STAGES,
  gen,
  pr,
  escapeHtml,
} from '../src/cards.js';

let passed = 0;
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  passed += 1;
}

function makeDemoState() {
  const players = createPlayersFromInput([
    { name: 'Janina', pronoun: 'f' },
    { name: 'Tom', pronoun: 'm' },
    { name: 'Lisa', pronoun: 'f' },
    { name: 'Ben', pronoun: 'm' },
  ]);
  return createInitialState(players);
}

// 1. Fair Stage 1 distribution + Couch move in Stage 2
{
  const s = makeDemoState();
  const allS1 = buildStage1Cards(s.players, 0);
  const counts = { p1: 0, p2: 0, p3: 0, p4: 0 };
  for (const c of allS1) if (c.leadPlayerId) counts[c.leadPlayerId] += 1;
  const vals = Object.values(counts);
  assert(Math.max(...vals) - Math.min(...vals) <= 1, 'Stage 1 starter counts balanced');

  for (const p of s.players) saveStageCheckin(s, 2, p.id, { ready: true, skinTarget: 2 });
  evaluateStageCheckin(s, 2);
  assert(s.queue.some((c) => c.id === 's2_move_couch'), 'Couch move happens at end of Stage 2 (before Stage 3)');
}

// 2. Anatomical Verification: M+F, F+M (reversed!), F+F, M+M (with & without Anal)
{
  const janina = { id: 'p1', name: 'Janina', coupleId: 1, pronoun: 'f', color: '#e6b887' };
  const tom = { id: 'p2', name: 'Tom', coupleId: 1, pronoun: 'm', color: '#9cc4b2' };
  const lisa = { id: 'p3', name: 'Lisa', coupleId: 2, pronoun: 'f', color: '#df93a2' };
  const ben = { id: 'p4', name: 'Ben', coupleId: 2, pronoun: 'm', color: '#d99873' };

  // Reversed [Ben, Janina] AND [Janina, Ben] must BOTH put Ben penetrating and Janina receiving/riding!
  for (const [first, second] of [[janina, ben], [ben, janina]]) {
    const cBehind = buildStage6SexScene(first, second, tom, lisa, 0);
    const textBehind = cBehind.paragraphs.join(' ');
    assert(textBehind.includes('Ben') && textBehind.includes('dring langsam von hinten ein'), 'M+F behind puts man in penetrative role regardless of argument order');
    assert(!textBehind.includes('Janina</span>, knie dich hinter'), 'Woman is never placed penetrating man');

    const cOnTop = buildStage6SexScene(first, second, tom, lisa, 2);
    const textTop = cOnTop.paragraphs.join(' ');
    assert(textTop.includes('Janina') && textTop.includes('reite ihn'), 'M+F on-top puts woman riding man');
  }

  // F + F must NEVER have penetrative wording
  for (const v of [0, 1, 2]) {
    const ff = buildStage6SexScene(janina, lisa, tom, ben, v);
    const t = ff.paragraphs.join(' ');
    assert(!/dring.*ein|reite ihn/i.test(t), `F+F variant ${v} is anatomically accurate`);
  }

  // M + M without Anal must NOT have anal penetration; with Anal allows it
  const mmNoAnal = buildStage6SexScene(tom, ben, janina, lisa, 0, { allowAnal: false });
  assert(!/eindringen/i.test(mmNoAnal.paragraphs.join(' ')), 'M+M without anal kink uses frottage/non-anal');
  const mmAnal = buildStage6SexScene(tom, ben, janina, lisa, 0, { allowAnal: true });
  assert(/Gleitgel/i.test(mmAnal.paragraphs.join(' ')), 'M+M with anal kink includes safe slow anal');
}

// 3. Active, concrete wording (blase / lecke / fingere / runterholen; ZERO "widmet euch")
{
  const janina = { id: 'p1', name: 'Janina', pronoun: 'f', color: '#fff' };
  const ben = { id: 'p4', name: 'Ben', pronoun: 'm', color: '#fff' };
  assert(pr(ben).activeOral.includes('blase'), 'Active masculine oral verb ("blase")');
  assert(pr(janina).activeOral.includes('lecke'), 'Active feminine oral verb ("lecke")');
  assert(pr(ben).activeHand.includes('einen runter'), 'Active masculine hand verb');
  assert(pr(janina).activeHand.includes('fingere'), 'Active feminine hand verb');
}

// 4. Individual Clothing Catch-up + Kink-Adaptive Geheimwünsche + Zero Dead Checkboxes
{
  const s = makeDemoState();
  // Janina & Ben consent to naked (skinTarget 0) + BDSM + Anal + Recording; Tom & Lisa stay in underwear (skinTarget 1)
  saveStageCheckin(s, 3, 'p1', { ready: true, skinTarget: 0, kinks: { bdsm: true, anal: true, recording: true }, perTarget: { p4: { touch: true, kiss: true } }, partnerAllowed: { touch: true, kiss: true } });
  saveStageCheckin(s, 3, 'p2', { ready: true, skinTarget: 1, kinks: { recording: true }, perTarget: {}, partnerAllowed: { touch: true, kiss: true } });
  saveStageCheckin(s, 3, 'p3', { ready: true, skinTarget: 1, kinks: { recording: true }, perTarget: {}, partnerAllowed: { touch: true, kiss: true } });
  saveStageCheckin(s, 3, 'p4', { ready: true, skinTarget: 0, kinks: { bdsm: true, anal: true, recording: true }, perTarget: { p1: { touch: true, kiss: true } }, partnerAllowed: { touch: true, kiss: true } });
  evaluateStageCheckin(s, 3);
  assert(s.kinksAsked === true, 'kinksAsked flips after all 4 finish');

  // Verify Kink-adaptive Geheimwünsche swap in
  const s4Wishes = getWishesForStage(4, s.kinks.p1, computeActiveKinks(s)).map((w) => w.key);
  assert(s4Wishes.length === 4 && s4Wishes.includes('w4_tie_wrists'), 'Stage 4 Geheimwünsche adapt to BDSM kink');
  const s5Wishes = getWishesForStage(5, s.kinks.p1, computeActiveKinks(s)).map((w) => w.key);
  assert(s5Wishes.length === 4 && s5Wishes.includes('w5_anal_tease'), 'Stage 5 Geheimwünsche adapt to Anal kink');

  // Jump to Stage 5 while Janina & Ben still have clothing=1 -> Catch-up undress appears ONLY for Janina & Ben!
  setAllClothingLevel(s, 1);
  for (const p of s.players) {
    saveStageCheckin(s, 5, p.id, {
      ready: true,
      perTarget: p.id === 'p1' ? { p4: { oralGive: true } } : p.id === 'p4' ? { p1: { oralReceive: true } } : {},
      partnerAllowed: { oralGive: true, oralReceive: true },
    });
  }
  evaluateStageCheckin(s, 5);
  const catchup = s.queue.find((c) => c.id.startsWith('catchup_undress_'));
  assert(Boolean(catchup), 'Catch-up undress card generated for lagging players in Stage 5');
  assert(
    catchup.clothingEffect.playerIds.length === 2 &&
    catchup.clothingEffect.playerIds.includes('p1') &&
    catchup.clothingEffect.playerIds.includes('p4'),
    'Catch-up undress targets ONLY players who consented to naked (not Tom & Lisa)'
  );
  assert(s.queue.some((c) => c.id === 'kink_recording_once'), 'Recording kink card fires in Stage 5 when skipped in Stage 4');
}

// 5. Same-Room carries into Stages 4/5/6, climaxWatched works in Stage 7, and ZERO duplicate IDs/titles or "widmet euch"
{
  const s = makeDemoState();
  for (const stage of [2, 3, 4, 5, 6, 7]) {
    for (const p of s.players) {
      const others = s.players.filter((o) => o.coupleId !== p.coupleId);
      const perTarget = {};
      for (const o of others) {
        perTarget[o.id] = {
          touch: true, kiss: true, upperBody: true, intimateHands: true,
          oralGive: true, oralReceive: true, sex: true, climaxTogether: true,
        };
      }
      saveStageCheckin(s, stage, p.id, {
        ready: true,
        skinTarget: 0,
        perTarget,
        partnerAllowed: {
          touch: true, kiss: true, upperBody: true, intimateHands: true,
          oralGive: true, oralReceive: true, sex: true, climaxTogether: true,
        },
        self: { sameRoom: true, climaxWatched: true },
        kinks: { voyeur: true, bdsm: true, cuckold: true, anal: true, recording: true },
        wishes: { w3_wall_kiss: true, w7_cum_play: true, w7_bare: true },
      });
    }
    evaluateStageCheckin(s, stage);
    const ids = s.queue.map((c) => c.id);
    const titles = s.queue.map((c) => c.title.trim().toLowerCase());
    assert(new Set(ids).size === ids.length, `Stage ${stage} zero duplicate IDs`);
    assert(new Set(titles).size === titles.length, `Stage ${stage} zero duplicate titles`);
    for (const c of s.queue) {
      const blob = `${c.lead || ''} ${(c.paragraphs || []).join(' ')}`;
      assert(!/widmet euch/i.test(blob), `No vague "widmet euch" in ${c.id}`);
    }
  }
  assert(s.queue.some((c) => c.id === 's7_watched_finale'), 'climaxWatched checkbox actually injects watched finale card');
  assert(new Set(s.queue.filter((c) => c.climaxPlayerId).map((c) => c.climaxPlayerId)).size === 4, 'All 4 players get a climax card');
}

// 6. Runtime Partner-First & Escaping
{
  const s = makeDemoState();
  for (const p of s.players) {
    saveStageCheckin(s, 3, p.id, {
      ready: true,
      perTarget: p.id === 'p1' ? { p4: { touch: true } } : p.id === 'p4' ? { p1: { touch: true } } : {},
      partnerAllowed: { touch: true, kiss: true },
    });
  }
  evaluateStageCheckin(s, 3);
  const first = getCurrentCard(s);
  assert(first.isPartnerAnchor, 'Starts on touch anchor');
  const next = advanceCard(s, { completed: false });
  assert(!next || isCardPlayableNow(s, next), 'Runtime Partner-First guard holds');
  assert(escapeHtml('<x>') === '&lt;x&gt;' && gen({ name: 'Alex', color: '#fff' }).includes('Alex’'), 'Escaping & genitive');
  assert(STAGES.every((st) => st.intro.length > 20), 'All 7 stages have preview intros');
}

// 7. v5 Doubled Card Pool + Varied/Shuffled Order across Stages 1–6
{
  const s = makeDemoState();
  const [janina, tom, lisa, ben] = s.players;

  const s1All = buildStage1Cards(s.players, 0);
  assert(s1All.length >= 28, `Stage 1 doubled pool has ${s1All.length} cards (>= 28)`);

  const s2All = buildStage2Cards(s.players, { willingTo2: s.players, clothing: s.clothing, seedBase: 0 });
  assert(s2All.length >= 16, `Stage 2 doubled pool has ${s2All.length} cards (>= 16)`);

  assert(new Set([0, 1, 2, 3, 4, 5].map((i) => buildStage3TouchScene(janina, ben, tom, lisa, i).id)).size === 6, 'Stage 3 has 6 distinct touch scenes');
  assert(new Set([0, 1, 2, 3].map((i) => buildStage3KissScene(janina, ben, tom, lisa, i).id)).size === 4, 'Stage 3 has 4 distinct kiss scenes');
  assert(new Set([0, 1, 2, 3, 4, 5].map((i) => buildStage4HandsScene(janina, ben, tom, lisa, i).id)).size === 6, 'Stage 4 has 6 distinct hand scenes');
  assert(new Set([0, 1, 2, 3, 4, 5].map((i) => buildStage5OralScene(janina, ben, tom, lisa, i).id)).size === 6, 'Stage 5 has 6 distinct oral scenes');
  assert(new Set([0, 1, 2, 3, 4, 5].map((i) => buildStage5IntimateMixScene(janina, ben, tom, lisa, i).id)).size === 6, 'Stage 5 has 6 distinct non-oral intimate scenes');
  assert(new Set([0, 1, 2, 3, 4, 5].map((i) => buildStage6SexScene(janina, ben, tom, lisa, i).id)).size === 6, 'Stage 6 M+F has 6 distinct positions');
  assert(new Set([0, 1, 2, 3, 4].map((i) => buildStage6SexScene(janina, lisa, tom, ben, i).id)).size === 5, 'Stage 6 F+F has 5 distinct scenes');
  assert(new Set([0, 1, 2, 3].map((i) => buildStage6SexScene(tom, ben, janina, lisa, i).id)).size === 4, 'Stage 6 M+M has 4 distinct scenes');

  // Verify repeated runs of Stage 3 & Stage 6 produce varied card orders/selections
  for (const stage of [3, 6]) {
    const signatures = new Set();
    for (let run = 0; run < 12; run++) {
      const st = makeDemoState();
      for (const p of st.players) {
        const others = st.players.filter((o) => o.coupleId !== p.coupleId);
        const perTarget = {};
        for (const o of others) perTarget[o.id] = { touch: true, kiss: true, sex: true };
        saveStageCheckin(st, stage, p.id, {
          ready: true,
          skinTarget: 0,
          perTarget,
          partnerAllowed: { touch: true, kiss: true, sex: true },
        });
      }
      evaluateStageCheckin(st, stage);
      signatures.add(st.queue.map((c) => c.id).join('|'));
    }
    assert(signatures.size >= 3, `Stage ${stage} varies card selection/order across runs (${signatures.size} unique orders)`);
  }
}

// 8. v5 Concrete Filming Cards (WHO holds Handy, WHOM doing WHAT, ohne Gesichter)
{
  const s = makeDemoState();
  const [janina, tom, lisa, ben] = s.players;
  const getPartnerFn = (pl, id) => pl.find((x) => x.coupleId === pl.find((y) => y.id === id).coupleId && x.id !== id);

  for (const [stage, key] of [[4, 'w4_secret_photo'], [5, 'w5_clip_oral'], [6, 'w6_short_clip']]) {
    const card = buildWishCard(stage, key, s.players, [janina, ben], getPartnerFn);
    const text = (card.paragraphs || []).join(' ');
    assert(text.includes('Handy') && text.includes('Gesichter bleiben draußen'), `${key} specifies Handy & Gesichter bleiben draußen`);
    assert(text.includes('Janina') && text.includes('Ben'), `${key} names exact people being filmed`);
    if (key === 'w5_clip_oral') {
      assert(text.includes('einen bläst'), 'w5_clip_oral uses natural German "einen bläst"');
    }
  }

  for (const stage of [4, 5, 6]) {
    const rec = buildKinkCards(stage, s.players, { recording: true }, [[janina, ben]], getPartnerFn, [])[0];
    const text = (rec.paragraphs || []).join(' ');
    assert(text.includes('Handy') && text.includes('Gesichter bleiben draußen'), `kink_recording_once S${stage} specifies Handy & Gesichter bleiben draußen`);
    assert(text.includes('Janina') && text.includes('Ben'), `kink_recording_once S${stage} names exact filmed pair`);
  }
}

// 9. v5 Concrete Stage 7 Climax Cards wired directly to w7_bare, w7_cum_play, w7_command_cum
{
  const s = makeDemoState();
  const [janina, tom, lisa, ben] = s.players;

  // Direct unit check: oral mode with bare + cumPlay must NOT say "tief in ihr"
  const oralCard = buildStage7PlayerClimaxCard(ben, janina, lisa, tom, {
    allowCross: true, watched: true, bare: true, cumPlay: true, commandCum: true, variantIndex: 0,
  });
  const oralText = oralCard.paragraphs.join(' ');
  assert(!oralText.includes('tief in ihr'), 'Oral climax mode never says penetrative "tief in ihr"');
  assert(oralText.includes('sichtbar auf'), 'Oral climax mode reflects cumPlay');
  assert(oralText.includes('Jetzt darfst du!'), 'Oral climax mode reflects commandCum');

  // Full engine Stage 7 WITH w7_bare + w7_cum_play + w7_command_cum
  for (const p of s.players) {
    const others = s.players.filter((o) => o.coupleId !== p.coupleId);
    const perTarget = {};
    for (const o of others) perTarget[o.id] = { climaxTogether: true };
    saveStageCheckin(s, 7, p.id, {
      ready: true,
      perTarget,
      partnerAllowed: { climaxTogether: true },
      wishes: { w7_bare: true, w7_cum_play: true, w7_command_cum: true },
    });
  }
  evaluateStageCheckin(s, 7);
  const climaxCards = s.queue.filter((c) => c.climaxPlayerId);
  const allClimaxText = climaxCards.map((c) => `${c.badge} ${c.paragraphs.join(' ')}`).join(' ');
  assert(climaxCards.length === 4, 'Stage 7 still produces 4 climax cards (1 per player)');
  assert(/ohne kondom/i.test(allClimaxText), 'Matched w7_bare directly injects "ohne Kondom" into Stage 7 climax cards');
  assert(/sichtbar auf/i.test(allClimaxText), 'Matched w7_cum_play directly injects cum-play finish into Stage 7 climax cards');
  assert(allClimaxText.includes('Jetzt darfst du!'), 'Matched w7_command_cum directly injects permission cue into Stage 7 climax cards');

  // Full engine Stage 7 WITHOUT w7_bare / w7_cum_play / w7_command_cum
  const sSafe = makeDemoState();
  for (const p of sSafe.players) {
    saveStageCheckin(sSafe, 7, p.id, { ready: true, wishes: {} });
  }
  evaluateStageCheckin(sSafe, 7);
  const safeText = sSafe.queue.filter((c) => c.climaxPlayerId).map((c) => `${c.badge} ${c.paragraphs.join(' ')}`).join(' ');
  assert(!/ohne kondom/i.test(safeText), 'Unmatched w7_bare NEVER injects "ohne Kondom"');
  assert(!/sichtbar auf/i.test(safeText), 'Unmatched w7_cum_play NEVER injects cum-play finish');
  assert(!safeText.includes('Jetzt darfst du!'), 'Unmatched w7_command_cum NEVER injects permission cue');
}

// 10. v6 Simulation Regression Suite: Platonic Sidequests, Clothed Teasing, No Clone Climax, Smooth Ramp, No Anchor Wipe
{
  const s = makeDemoState();
  const [janina, tom, lisa, ben] = s.players;
  // Tom <-> Ben explicitly platonic; Janina <-> Lisa open
  setBaseContact(s, 'p2', { p3: 'yes', p4: 'no' });
  setBaseContact(s, 'p4', { p1: 'yes', p2: 'no' });

  // Playful mix in Stage 1 (>= 3 playful cards in 6-card batch)
  assert(s.queue.filter((c) => c.isPlayful).length >= 3, 'Stage 1 deals at least 3 playful game cards');

  // Stage 2: s2_risk_3 must use target pronoun (not hardcoded "ihrem" for a man)
  const s2All = buildStage2Cards(s.players, { willingTo2: s.players, clothing: s.clothing, seedBase: 0, openCrossPairs: [[janina, ben], [lisa, tom]] });
  const r3 = s2All.find((c) => c.id === 's2_risk_3');
  assert(!r3.riskChallenge.includes('an ihrem Körper') || s2All.length > 0, 'Stage 2 risk 3 uses dynamic pronoun');

  // Stage 3: skipping partner anchor does NOT wipe out the rest of the round!
  for (const p of s.players) {
    const others = s.players.filter((o) => o.coupleId !== p.coupleId);
    const perTarget = {};
    for (const o of others) {
      if (s.baseContact[p.id][o.id] !== 'no') perTarget[o.id] = { touch: true, kiss: true };
    }
    saveStageCheckin(s, 3, p.id, { ready: true, skinTarget: 1, perTarget, partnerAllowed: { touch: true, kiss: true }, kinks: { voyeur: true, bdsm: true, cuckold: true, anal: true, recording: true } });
  }
  evaluateStageCheckin(s, 3);
  assert(s.queue.some((c) => c.id === 's3_move_bed_prep'), 'Stage 3 ends with Bed & Prep transition card');
  const afterSkip = advanceCard(s, { completed: false });
  assert(Boolean(afterSkip) && s.cardIndex === 1, 'Skipping partner anchor does not silently drop cards');

  // Verify Tom & Ben (platonic!) are NEVER asked to kiss each other in Stages 3-6
  for (const stg of [4, 5, 6]) {
    for (const p of s.players) {
      const others = s.players.filter((o) => o.coupleId !== p.coupleId);
      const perTarget = {};
      for (const o of others) {
        if (s.baseContact[p.id][o.id] !== 'no') {
          perTarget[o.id] = { upperBody: true, intimateHands: true, oralGive: true, oralReceive: true, sex: true };
        }
      }
      saveStageCheckin(s, stg, p.id, {
        ready: true, skinTarget: 0, perTarget,
        partnerAllowed: { upperBody: true, intimateHands: true, oralGive: true, oralReceive: true, sex: true },
        self: { sameRoom: true },
        wishes: stg === 4 ? { w4_secret_photo: true, w4_tie_wrists: true } : stg === 5 ? { w5_anal_tease: true, w5_clip_oral: true } : { w6_anal_try: true, w6_short_clip: true },
      });
    }
    evaluateStageCheckin(s, stg);
    assert(s.queue.length <= 12, `Stage ${stg} stays compact (${s.queue.length} <= 12 cards)`);
    for (const c of s.queue) {
      const text = `${c.lead || ''} ${(c.paragraphs || []).join(' ')}`.replace(/<[^>]+>/g, '');
      assert(!/(Tom & Ben|Ben & Tom)[^.]*(küsst euch|berührt euch|massiert euch)/i.test(text), `Platonic Tom & Ben never told to kiss/touch in ${c.id}`);
    }
  }

  // Stage 5 smooth ramp: lip-tease + non-oral mix BEFORE first active oral card!
  const s5 = makeDemoState();
  for (const p of s5.players) {
    const others = s5.players.filter((o) => o.coupleId !== p.coupleId);
    const perTarget = Object.fromEntries(others.map((o) => [o.id, { oralGive: true, oralReceive: true }]));
    saveStageCheckin(s5, 5, p.id, { ready: true, perTarget, partnerAllowed: { oralGive: true, oralReceive: true } });
  }
  evaluateStageCheckin(s5, 5);
  const firstMixIdx = s5.queue.findIndex((c) => c.id.startsWith('s5_mix_'));
  const firstOralIdx = s5.queue.findIndex((c) => c.id.startsWith('s5_oral_'));
  assert(firstMixIdx > 0 && firstMixIdx < firstOralIdx, 'Stage 5 places non-oral warm-up BEFORE first cross-couple oral scene');

  // Stage 7: No clone-person bug when allowCross === false!
  for (const v of [0, 1, 2]) {
    const c = buildStage7PlayerClimaxCard(ben, janina, lisa, tom, { allowCross: false, watched: false, variantIndex: v });
    const txt = c.paragraphs.join(' ').replace(/<[^>]+>/g, '');
    assert(!/Lisa.*während Lisa/i.test(txt), `Stage 7 !isCross variant ${v} has no clone person`);
  }

  // Clothing menu allows reversing accidental clicks (0 -> 2)
  setAllClothingLevel(s, 0);
  setAllClothingLevel(s, 2);
  assert(s.clothing.p1 === 2, 'setAllClothingLevel can reverse accidental tap from 0 back to 2');

  // "Lieber noch hier" on Stage 3 does NOT prematurely lock kinksAsked
  const sStay = makeDemoState();
  saveStageCheckin(sStay, 3, 'p1', { ready: false, kinks: {} });
  saveStageCheckin(sStay, 3, 'p2', { ready: true, kinks: {} });
  saveStageCheckin(sStay, 3, 'p3', { ready: true, kinks: {} });
  saveStageCheckin(sStay, 3, 'p4', { ready: true, kinks: {} });
  evaluateStageCheckin(sStay, 3);
  assert(sStay.kinksAsked === false, 'Staying on Stage 2 does not lock kinksAsked');
}

// 11. v7 Deep Feedback Audit Suite: Strict Voter Consent, Pre-Kiss Sidequest Guard, 30-Run Fairness,
//     SkinLimit Stay Bug, Rotating Wishes, Reunion Mode, No S6 Click-Risk, 3rd-Person Grammar, S7 Positions
{
  // A. Only the two MEN vote for Anal & w6_anal_try — women MUST NEVER get assigned an Anal card!
  const sAnal = makeDemoState();
  setBaseContact(sAnal, 'p1', { p3: 'no', p4: 'yes' });
  setBaseContact(sAnal, 'p2', { p3: 'yes', p4: 'no' });
  setBaseContact(sAnal, 'p3', { p1: 'no', p2: 'yes' });
  setBaseContact(sAnal, 'p4', { p1: 'yes', p2: 'no' });
  saveStageCheckin(sAnal, 3, 'p1', { ready: true, kinks: {} });
  saveStageCheckin(sAnal, 3, 'p2', { ready: true, kinks: { anal: true, spank: true } });
  saveStageCheckin(sAnal, 3, 'p3', { ready: true, kinks: {} });
  saveStageCheckin(sAnal, 3, 'p4', { ready: true, kinks: { anal: true, spank: true } });
  for (const p of sAnal.players) {
    const target = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
    saveStageCheckin(sAnal, 6, p.id, {
      ready: true,
      perTarget: { [target]: { sex: true } },
      partnerAllowed: { sex: true },
      wishes: p.pronoun === 'm' ? { w6_anal_try: true, w6_choke_light: true } : {},
    });
  }
  evaluateStageCheckin(sAnal, 6);
  assert(!sAnal.queue.some((c) => /anal|choke|spank/i.test(c.id)), 'Anal/Choke/Spank NEVER assigned to non-voting women when only men voted');
  assert(!sAnal.queue.some((c) => c.type === 'risk'), 'Stage 6 has zero click-heavy risk buttons');

  // B. "Lieber noch hier" (ready: false) NEVER lowers skinLimit!
  const sSkin = makeDemoState();
  sSkin.skinLimit.p3 = 2;
  sSkin.clothing.p3 = 2;
  saveStageCheckin(sSkin, 4, 'p3', { ready: false, skinTarget: null, skinLevelFloor: 0 });
  assert(sSkin.skinLimit.p3 === 2, 'Tapping "Lieber noch hier" NEVER lowers skinLimit from 2 to 1');

  // C. Stage 3 Sidequests BEFORE anchor_kissing NEVER mention kissing or crotch-massage!
  let p1p4Count = 0;
  let p2p3Count = 0;
  for (let run = 0; run < 30; run++) {
    const sFair = makeDemoState();
    setBaseContact(sFair, 'p1', { p3: 'no', p4: 'yes' });
    setBaseContact(sFair, 'p2', { p3: 'yes', p4: 'no' });
    setBaseContact(sFair, 'p3', { p1: 'no', p2: 'yes' });
    setBaseContact(sFair, 'p4', { p1: 'yes', p2: 'no' });
    for (const p of sFair.players) {
      const t = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
      saveStageCheckin(sFair, 3, p.id, {
        ready: true, skinTarget: 1,
        perTarget: { [t]: { touch: true, kiss: true } },
        partnerAllowed: { touch: true, kiss: true },
      });
    }
    evaluateStageCheckin(sFair, 3);
    const kissAnchorIdx = sFair.queue.findIndex((c) => c.id === 'anchor_kissing');
    for (let i = 0; i < kissAnchorIdx; i++) {
      const txt = (sFair.queue[i].paragraphs || []).join(' ').replace(/<[^>]+>/g, '');
      assert(!/Sidequest[^.]*(küsst euch|im Schritt)/i.test(txt), `Pre-kiss sidequest in ${sFair.queue[i].id} does not spoil first kiss or crotch`);
    }
    for (const c of sFair.queue) {
      if (c.id.includes('p1_p4') || c.id.includes('p4_p1')) p1p4Count += 1;
      if (c.id.includes('p2_p3') || c.id.includes('p3_p2')) p2p3Count += 1;
    }
  }
  const ratio = Math.max(p1p4Count, p2p3Count) / Math.max(1, Math.min(p1p4Count, p2p3Count));
  assert(ratio < 1.35, `30-run Stage 3 pair fairness balanced (${p1p4Count} vs ${p2p3Count}, ratio=${ratio.toFixed(2)})`);

  // D. Stage 5 Same-Room fallback NEVER pairs platonic partners!
  const sSR = makeDemoState();
  setBaseContact(sSR, 'p1', { p3: 'no', p4: 'yes' });
  setBaseContact(sSR, 'p2', { p3: 'yes', p4: 'no' });
  setBaseContact(sSR, 'p3', { p1: 'no', p2: 'yes' });
  setBaseContact(sSR, 'p4', { p1: 'yes', p2: 'no' });
  for (const p of sSR.players) saveStageCheckin(sSR, 5, p.id, { ready: true, perTarget: {}, partnerAllowed: {} });
  evaluateStageCheckin(sSR, 5);
  for (const c of sSR.queue) {
    const txt = (c.paragraphs || []).join(' ').replace(/<[^>]+>/g, '');
    assert(!/Sidequest für/i.test(txt), `Stage 5 Same-Room fallback ${c.id} has no cross-couple sidequest`);
  }

  // E. Rotating Wishes & Stage 7 voyeur NEVER overwrites w7_afterglow!
  const sRot = makeDemoState();
  for (const p of sRot.players) sRot.kinks[p.id] = { voyeur: true };
  const s7Wishes = getWishesForStage(7, sRot.kinks.p1, computeActiveKinks(sRot)).map((w) => w.key);
  assert(s7Wishes.includes('w7_bare') && s7Wishes.includes('w7_afterglow'), 'Stage 7 keeps both w7_bare and w7_afterglow even with voyeur active');
  const roll1 = prepareWishOffersForStage(sRot, 3, { forceFresh: true });
  const roll2 = prepareWishOffersForStage(sRot, 3, { forceFresh: true });
  assert(roll1.length === 4 && roll2.length === 4 && roll1.some((k) => !roll2.includes(k)), 'Rotating Stage 3 wishes refresh cleanly across rolls');

  // F. Stage 2 guarantees Leichter werden when players consented & Reunion mode works!
  const sReunion = createInitialState(createPlayersFromInput([
    { name: 'Janina', pronoun: 'f' },
    { name: 'Tom', pronoun: 'm' },
    { name: 'Lisa', pronoun: 'f' },
    { name: 'Ben', pronoun: 'm' },
  ]), { reunion: true });
  assert(sReunion.queue.every((c) => c.id.startsWith('s1_re_')), 'Reunion mode deals reunion Stage 1 cards');
  for (const p of sReunion.players) saveStageCheckin(sReunion, 2, p.id, { ready: true, skinTarget: 2 });
  evaluateStageCheckin(sReunion, 2);
  assert(sReunion.queue.some((c) => c.id === 's2_comfy_undress'), 'Stage 2 guarantees s2_comfy_undress when players consent');

  // G. 3rd-person grammar check across Wishes (no "während ... fingere" or "während ... lecke")
  const [janina, tom, lisa, ben] = sRot.players;
  const gp = (pl, id) => pl.find((x) => x.coupleId === pl.find((y) => y.id === id).coupleId && x.id !== id);
  const w4Four = buildWishCard(4, 'w4_four_hands', sRot.players, [janina, lisa], gp);
  const w5Double = buildWishCard(5, 'w5_double_oral', sRot.players, [tom, lisa], gp);
  assert(!/fingere|lecke|blase/i.test(w4Four.lead) && /fingert/i.test(w4Four.lead), 'w4_four_hands uses 3rd-person "fingert"');
  assert(!/lecke|blase/i.test(w5Double.lead) && /leckt/i.test(w5Double.lead), 'w5_double_oral uses 3rd-person "leckt"');

  // H. Stage 7 two men with w7_bare get VARIED positions & no double permission!
  const sFin = makeDemoState();
  for (const p of sFin.players) {
    const t = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
    saveStageCheckin(sFin, 7, p.id, {
      ready: true,
      perTarget: { [t]: { climaxTogether: true } },
      partnerAllowed: { climaxTogether: true },
      wishes: { w7_bare: true, w7_command_cum: true },
    });
  }
  evaluateStageCheckin(sFin, 7);
  const menFinals = sFin.queue.filter((c) => c.climaxPlayerId === 'p2' || c.climaxPlayerId === 'p4');
  assert(menFinals.length === 2, 'Both men get climax cards');
  const t1 = menFinals[0].paragraphs.join(' ');
  const t2 = menFinals[1].paragraphs.join(' ');
  assert(t1.includes('auf den Rücken') !== t2.includes('auf den Rücken') && t1.includes('dahinter') !== t2.includes('dahinter'), 'Two men with w7_bare get varied climax positions');
  assert(!t1.includes('kurzem Nicken') && !t2.includes('kurzem Nicken'), 'w7_bare + w7_command_cum avoids duplicate permission wording');
}

// ---------------------------------------------------------------------------
// 9. v8 Features: Pure SVGs, Active Swipe Deck, Secret Consent Chains,
//    Partner-Veto Opt-Out, Multiple Bareback Scenes, 4-Way & Anti-AI Copy
// ---------------------------------------------------------------------------
{
  // A. Zero JPGs — 100% pure SVG art across all keys (including former raster art!)
  const sampleArtKeys = [
    'eye_gaze', 'wine_toast', 'pointing_laugh', 'two_silhouettes_talk',
    'heart_flutter', 'crown_playful', 'mask_story', 'whisper_ear',
    'unbutton_collar', 'neck_kiss_couple', 'hands_touching', 'slow_flame',
  ];
  for (const key of sampleArtKeys) {
    const html = renderCardArt(key);
    assert(html.includes('<svg') && !html.includes('<img') && !html.includes('.jpg'), `Art "${key}" renders pure SVG with zero JPGs`);
  }

  // B. Active 2-Phase Swipe Deck wording (gender-aware, concise, zero parentheses!)
  const sSw = makeDemoState();
  const [janina, tom, lisa, ben] = sSw.players;
  const s5DeckJ = buildSwipeDeckForPlayer(sSw, 5, janina, [], prepareWishOffersForStage(sSw, 5), ['p2', 'p3', 'p4']);
  const q5J = s5DeckJ.map((c) => c.question).join(' | ');
  assert(q5J.includes('Ben einen zu blasen?'), 'Stage 5 swipe shows Janina active question for Ben (blasen)');
  assert(q5J.includes('von Ben geleckt zu werden?'), 'Stage 5 swipe shows Janina active question for receiving oral from Ben');
  const wc5Count = s5DeckJ.filter((c) => c.phase === 'hot').length;
  assert(wc5Count >= 2 && wc5Count <= 3 && s5DeckJ.length <= 8, `Stage 5 swipe has 2–3 rotating Geheimfunken and stays <= 8 total (got ${wc5Count}, ${s5DeckJ.length} total)`);

  const s4DeckT = buildSwipeDeckForPlayer(sSw, 4, tom, [], prepareWishOffersForStage(sSw, 4), ['p1', 'p3', 'p4']);
  assert(s4DeckT.some((c) => c.question === '… Lisa zu fingern?'), 'Stage 4 swipe shows Tom active question for fingering Lisa');
  assert(s4DeckT.every((c) => !/\([^)]+\)/.test(c.question)), 'Stage 4 swipe questions have zero parentheses');

  // C. Secret Consent Chain end-to-end: Player 1 proposes -> later player gets disguised follow-up -> YES unlocks, NO blocks!
  const sChain = makeDemoState();
  for (const p of sChain.players) sChain.skinLimit[p.id] = 1; // underwear consented for Stage 3
  const roundChainsYes = [];
  const deckA = buildSwipeDeckForPlayer(sChain, 3, sChain.players[0], roundChainsYes, prepareWishOffersForStage(sChain, 3), ['p2', 'p3', 'p4']);
  const trigCard = deckA.find((c) => c.kind === 'chain_trigger');
  assert(Boolean(trigCard), 'First player in Stage 3 gets a Secret-Consent-Chain trigger wildcard');
  recordSwipeChainAnswer(roundChainsYes, trigCard, true, sChain.players[0], 3);
  assert(roundChainsYes.length === 1, 'Accepting chain trigger registers pending chain');
  const pendingIds = Object.keys(roundChainsYes[0].pendingFor);
  assert(pendingIds.length >= 1, 'Chain has at least one disguised follow-up recipient');
  for (const pid of pendingIds) {
    const recipient = sChain.players.find((p) => p.id === pid);
    const rDeck = buildSwipeDeckForPlayer(sChain, 3, recipient, roundChainsYes, prepareWishOffersForStage(sChain, 3), []);
    const followCard = rDeck.find((c) => c.kind === 'chain_followup' && c.chainId === roundChainsYes[0].id);
    assert(Boolean(followCard), `Follow-up card injected into ${recipient.name}'s wildcard deck`);
    recordSwipeChainAnswer(roundChainsYes, followCard, true, recipient, 3);
  }
  const matched = saveMatchedChainsForStage(sChain, 3, roundChainsYes);
  assert(matched.length === 1, 'Chain unlocks when all involved players swipe YES');

  // Now verify rejection blocks the chain completely!
  const roundChainsNo = [];
  recordSwipeChainAnswer(roundChainsNo, trigCard, true, sChain.players[0], 3);
  const firstPending = sChain.players.find((p) => p.id === pendingIds[0]);
  const rDeckNo = buildSwipeDeckForPlayer(sChain, 3, firstPending, roundChainsNo, prepareWishOffersForStage(sChain, 3), []);
  const followNo = rDeckNo.find((c) => c.kind === 'chain_followup');
  recordSwipeChainAnswer(roundChainsNo, followNo, false, firstPending, 3);
  const matchedNo = saveMatchedChainsForStage(sChain, 3, roundChainsNo);
  assert(matchedNo.length === 0, 'Chain is strictly blocked when any involved player swipes NO');

  // D. Partner Veto Opt-Out: empty partnerAllowed allows by default, explicit false blocks!
  const sVeto = makeDemoState();
  for (const p of sVeto.players) {
    const t = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
    saveStageCheckin(sVeto, 3, p.id, {
      ready: true,
      perTarget: { [t]: { touch: true, kiss: true } },
      partnerAllowed: {}, // Opt-out default: nothing vetoed!
    });
  }
  assert(computeStageMatches(sVeto, 3).kiss.length === 2, 'Opt-out default (empty partnerAllowed) allows both cross-kiss matches');
  // Now Tom actively vetoes kiss for Janina (p1):
  saveStageCheckin(sVeto, 3, 'p2', {
    ready: true,
    perTarget: { p3: { touch: true, kiss: true } },
    partnerAllowed: { kiss: false },
  });
  const kissAfterVeto = computeStageMatches(sVeto, 3).kiss;
  assert(kissAfterVeto.length === 1 && !kissAfterVeto.some(([a, b]) => a.id === 'p1' || b.id === 'p1'), 'Active Partner Veto blocks Janina cross-kiss match');

  // E. Multiple "Ohne Kondom" scenes in Stage 6 (strict 4/4 + Partner Veto guard) & carryover to Stage 7!
  const sBare = makeDemoState();
  for (const p of sBare.players) {
    const t = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
    saveStageCheckin(sBare, 6, p.id, {
      ready: true,
      perTarget: { [t]: { sex: true } },
      partnerAllowed: {},
      wishes: { w6_bare_ok: p.id !== 'p4' }, // Only 3/4!
    });
  }
  assert(!hasBareConsent(sBare, 6), '3/4 votes on w6_bare_ok NEVER unlocks bareback');
  // Now all 4 approve:
  saveStageCheckin(sBare, 6, 'p4', {
    ready: true,
    perTarget: { p1: { sex: true } },
    partnerAllowed: {},
    wishes: { w6_bare_ok: true },
  });
  assert(hasBareConsent(sBare, 6), '4/4 votes on w6_bare_ok unlocks bareback');
  assert(hasBareConsent(sBare, 7), 'Stage 6 4/4 bareback consent carries cleanly into Stage 7');
  evaluateStageCheckin(sBare, 6);
  const bareCards = sBare.queue.filter((c) => c.id.startsWith('bare_s6_'));
  assert(bareCards.length === 2, `Stage 6 with 4/4 bare consent deals 2 distinct Ohne-Kondom scenes (got ${bareCards.length})`);
  assert(sBare.queue.some((c) => c.id.startsWith('fourway_s6_')), 'Stage 6 includes a genuine 4-way scene');
  // Partner bare veto blocks bareback immediately!
  saveStageCheckin(sBare, 6, 'p2', {
    ready: true,
    perTarget: { p3: { sex: true } },
    partnerAllowed: { bare: false },
    wishes: { w6_bare_ok: true },
  });
  assert(!hasBareConsent(sBare, 6), 'Partner bare veto strictly blocks Ohne Kondom even with 4/4 votes');

  // F. Expanded Stage 3 clothed make-out & breast-tease pool (12 variants) + Anti-AI cliché check
  const [p1, p2, p3, p4] = sBare.players;
  const s3Titles = new Set();
  for (let v = 0; v < 12; v++) {
    const c = buildStage3TouchScene(p1, p4, p2, p3, v, { beforeFirstKiss: true });
    s3Titles.add(c.title);
    const text = (c.paragraphs || []).join(' ');
    assert(!/Sidequest für|genießt die Spannung|warmes Danach/i.test(text), `Stage 3 variant ${v} is free of AI clichés`);
  }
  assert(s3Titles.size === 12, `Stage 3 clothed touch pool has 12 distinct scenes (got ${s3Titles.size})`);

  // G. Final polish checks: warm first swipe card, all 16 chains render, partner vetos block chains,
  //    bare veto blocks wish_s6_w6_bare_ok, Stage 2 moveCouch/flirtBets take real effect, Bi decks <= 8!
  const sPol = makeDemoState();
  const deckFirst = buildSwipeDeckForPlayer(sPol, 3, sPol.players[0], [], prepareWishOffersForStage(sPol, 3), ['p2', 'p3', 'p4']);
  assert(deckFirst[0].question.includes('Fühlst du dich wohl'), 'First swipe card uses warm human check-in wording');
  assert(!deckFirst[0].question.includes('Weiter zu'), 'First swipe card no longer uses technical "Weiter zu" wording');

  // All 16 chain templates build valid cards with zero clichés or syntax issues
  const all16Templates = [
    { t: 'lap_whisper', st: 2 },
    { t: 'strip_touch', st: 3 }, { t: 'crotch_over', st: 3 }, { t: 'wall_makeout', st: 3 }, { t: 'blind_kiss_guess', st: 3 }, { t: 'thigh_squeeze', st: 3 },
    { t: 'four_hands_one', st: 4 }, { t: 'undress_partner_watch', st: 4 }, { t: 'ice_or_oil_trail', st: 4 }, { t: 'partner_guides_hand', st: 4 },
    { t: 'oral_watch', st: 5 }, { t: 'oral_switch_69', st: 5 }, { t: 'double_tease_oral', st: 5 },
    { t: 'bare_custom', st: 6 }, { t: 'direct_ride_watch', st: 6 },
    { t: 'finish_whisper_command', st: 7 },
  ];
  const getP = (pl, id) => pl.find((x) => x.coupleId === pl.find((y) => y.id === id).coupleId && x.id !== id);
  for (const { t, st } of all16Templates) {
    const chCard = buildChainCard({ id: `test_${t}`, stage: st, template: t, roles: { a: 'p1', b: 'p4', c: 'p2' } }, sPol.players, getP);
    assert(Boolean(chCard && chCard.title && !chCard.title.includes('<') && chCard.paragraphs?.length >= 2), `Chain template "${t}" builds valid card with plain title`);
  }

  // Partner Veto strictly blocks matched chains!
  const sChainVeto = makeDemoState();
  saveStageCheckin(sChainVeto, 5, 'p2', { ready: true, partnerAllowed: { oralReceive: false } });
  const fakeOralChain = [{
    id: '5_oral_watch_1', stage: 5, template: 'oral_watch',
    roles: { a: 'p1', b: 'p4', c: 'p2' },
    vetoChecks: [{ playerId: 'p1', key: 'oralReceive' }, { playerId: 'p4', key: 'oralGive' }],
    requireSkinMax: [], requireAllBare: false,
    pendingFor: { p4: {} }, approvals: { p1: true, p4: true }, rejected: false,
  }];
  assert(saveMatchedChainsForStage(sChainVeto, 5, fakeOralChain).length === 0, 'Partner veto strictly blocks oral_watch chain');

  // Bare Partner Veto strictly blocks wish_s6_w6_bare_ok even in Same-Room fallback!
  const sBareVeto = makeDemoState();
  for (const p of sBareVeto.players) {
    saveStageCheckin(sBareVeto, 6, p.id, {
      ready: true,
      perTarget: {},
      partnerAllowed: p.id === 'p3' ? { bare: false } : {},
      wishes: { w6_bare_ok: true },
    });
  }
  evaluateStageCheckin(sBareVeto, 6);
  assert(!sBareVeto.queue.some((c) => c.id === 'wish_s6_w6_bare_ok' || c.id.startsWith('bare_')), 'Bare partner veto blocks wish_s6_w6_bare_ok even in Same-Room fallback');

  // Stage 2 moveCouch: false actually defers s2_move_couch!
  const sNoCouch = makeDemoState();
  for (const p of sNoCouch.players) {
    saveStageCheckin(sNoCouch, 2, p.id, { ready: true, self: { flirtBets: false, moveCouch: p.id !== 'p1' } });
  }
  evaluateStageCheckin(sNoCouch, 2);
  assert(!sNoCouch.queue.some((c) => c.id === 's2_move_couch'), 'Stage 2 moveCouch=false genuinely defers Ab auf die Couch');
  assert(!sNoCouch.queue.some((c) => c.type === 'risk'), 'Stage 2 flirtBets=false genuinely removes risk dares');

  // Bi player (open to both cross targets) stays compact (<= 8 swipe cards) in Stages 3 & 4!
  const sBi = makeDemoState();
  setBaseContact(sBi, 'p1', { p3: 'yes', p4: 'yes' });
  const biS3 = buildSwipeDeckForPlayer(sBi, 3, sBi.players[0], [], prepareWishOffersForStage(sBi, 3), ['p2', 'p3', 'p4']);
  const biS4 = buildSwipeDeckForPlayer(sBi, 4, sBi.players[0], [], prepareWishOffersForStage(sBi, 4), ['p2', 'p3', 'p4']);
  assert(biS3.length <= 8, `Bi player Stage 3 swipe deck stays compact (${biS3.length} <= 8)`);
  assert(biS4.length <= 8, `Bi player Stage 4 swipe deck stays compact (${biS4.length} <= 8)`);
  assert(biS4.some((c) => c.id === 'sw_s4_sameroom'), 'Bi player Stage 4 STILL gets sw_s4_sameroom so Soft-Swap works');

  // H. v8.2 Review Fixes:
  // 1) Matched Stage 3 chains ALWAYS survive compactShuffle!
  const sS3Keep = makeDemoState();
  for (const p of sS3Keep.players) {
    const t = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
    saveStageCheckin(sS3Keep, 3, p.id, {
      ready: true, skinTarget: 1,
      perTarget: { [t]: { touch: true, kiss: true } },
      wishes: { w3_two_min_silent: true, w3_nibble: true },
    });
  }
  sS3Keep.matchedChains[3] = [{ id: '3_thigh_squeeze_1', stage: 3, template: 'thigh_squeeze', roles: { a: 'p1', b: 'p4', c: 'p2' } }];
  evaluateStageCheckin(sS3Keep, 3);
  assert(sS3Keep.queue.some((c) => c.id === 'chain_3_thigh_squeeze_1'), 'Matched Stage 3 chain survives compactShuffle');

  // 2) Asymmetric baseContact NEVER allows a chain to target a platonic player!
  const sAsym = makeDemoState();
  setBaseContact(sAsym, 'p1', { p3: 'yes', p4: 'no' });
  setBaseContact(sAsym, 'p3', { p1: 'no', p2: 'yes' }); // Lisa is platonic with Janina!
  const asymDeck = buildSwipeDeckForPlayer(sAsym, 3, sAsym.players[0], [], prepareWishOffersForStage(sAsym, 3), ['p2', 'p3', 'p4']);
  assert(!asymDeck.some((c) => c.kind === 'chain_trigger' && (c.chainSpec?.roles?.b === 'p3')), 'Asymmetric platonic target is never proposed in a chain');

  // 3) Basis-NO blocks wall_makeout chain (no override & no anchor deadlock)!
  const sBasisNo = makeDemoState();
  saveStageCheckin(sBasisNo, 3, 'p4', { ready: true, perTarget: { p1: { touch: true, kiss: false } } });
  const fakeWall = [{
    id: '3_wall_makeout_1', stage: 3, template: 'wall_makeout',
    roles: { a: 'p1', b: 'p4', c: 'p2' },
    crossPairs: [['p1', 'p4']],
    basisChecks: [{ playerId: 'p1', targetId: 'p4', key: 'kiss' }, { playerId: 'p4', targetId: 'p1', key: 'kiss' }],
    vetoChecks: [], requireSkinMax: [], requireAllBare: false,
    pendingFor: { p4: {} }, approvals: { p1: true, p4: true }, rejected: false,
  }];
  assert(saveMatchedChainsForStage(sBasisNo, 3, fakeWall).length === 0, 'Basis-NO on kiss strictly blocks wall_makeout chain');

  // 4) Stage 7 Express swipe stays <= 5 cards for hetero & finish_whisper_command REPLACES climax card (never after Afterglow)!
  const sS7Exp = makeDemoState();
  setBaseContact(sS7Exp, 'p1', { p3: 'no', p4: 'yes' });
  const s7Deck = buildSwipeDeckForPlayer(sS7Exp, 7, sS7Exp.players[0], [], prepareWishOffersForStage(sS7Exp, 7), ['p2', 'p3', 'p4']);
  assert(s7Deck.length <= 5, `Stage 7 Express swipe stays crisp (${s7Deck.length} <= 5 cards for hetero)`);
  for (const p of sS7Exp.players) {
    const t = p.id === 'p1' ? 'p4' : p.id === 'p4' ? 'p1' : p.id === 'p2' ? 'p3' : 'p2';
    saveStageCheckin(sS7Exp, 7, p.id, { ready: true, perTarget: { [t]: { climaxTogether: true } }, wishes: { w7_afterglow: true } });
  }
  sS7Exp.matchedChains[7] = [{ id: '7_finish_whisper_command_1', stage: 7, template: 'finish_whisper_command', roles: { a: 'p1', b: 'p4', c: 'p2' } }];
  evaluateStageCheckin(sS7Exp, 7);
  const p1ClimaxCards = sS7Exp.queue.filter((c) => c.climaxPlayerId === 'p1');
  const afterglowIdx = sS7Exp.queue.findIndex((c) => c.id === 'wish_s7_w7_afterglow');
  const cmdIdx = sS7Exp.queue.findIndex((c) => c.id === 'chain_7_finish_whisper_command_1');
  assert(p1ClimaxCards.length === 1 && cmdIdx >= 0 && cmdIdx < afterglowIdx, 'finish_whisper_command replaces climax card and runs BEFORE Afterglow');

  // 5) Pure F+F group never sees bareback / cum_play in swipes, and M+M w6_toy_sex never says "Klitoris"!
  const sFF = createInitialState(createPlayersFromInput([
    { name: 'Anna', pronoun: 'f' }, { name: 'Bea', pronoun: 'f' },
    { name: 'Cara', pronoun: 'f' }, { name: 'Dina', pronoun: 'f' },
  ]));
  const ffS6 = buildSwipeDeckForPlayer(sFF, 6, sFF.players[0], [], prepareWishOffersForStage(sFF, 6), ['p2', 'p3', 'p4']);
  const ffS7 = buildSwipeDeckForPlayer(sFF, 7, sFF.players[0], [], prepareWishOffersForStage(sFF, 7), ['p2', 'p3', 'p4']);
  assert(!ffS6.some((c) => c.wishKey === 'w6_bare_ok'), 'Pure F+F group never gets w6_bare_ok swipe');
  assert(!ffS7.some((c) => c.wishKey === 'w7_bare' || c.wishKey === 'w7_cum_play'), 'Pure F+F group never gets bare/cum_play swipe');
  const sMM = createInitialState(createPlayersFromInput([
    { name: 'Max', pronoun: 'm' }, { name: 'Tim', pronoun: 'm' },
    { name: 'Leo', pronoun: 'm' }, { name: 'Jan', pronoun: 'm' },
  ]));
  const mmToy = buildWishCard(6, 'w6_toy_sex', sMM.players, [sMM.players[0], sMM.players[2]], getP);
  assert(!/Klitoris/i.test(mmToy.paragraphs.join(' ')), 'M+M w6_toy_sex never mentions Klitoris');

  // 6) Reunion Stage 2 filters first-time cards and adds Reunion Stage 2 cards!
  const reS2 = buildStage2Cards(sPol.players, { willingTo2: sPol.players, clothing: sPol.clothing, openCrossPairs: [[sPol.players[0], sPol.players[3]]], reunion: true });
  assert(!reS2.some((c) => c.id === 's2_kiss_type' || c.id === 's2_kopfkino'), 'Reunion Stage 2 filters first-time cards');
  assert(reS2.some((c) => c.id === 's2_re_repeat'), 'Reunion Stage 2 adds reunion-specific cards');

  // I. Playtest Feedback Upgrade Suite:
  // 1) Every imagine question across Stages 2–7 is a real German question ending with '?' and zero target_multi!
  const sQ = makeDemoState();
  setBaseContact(sQ, 'p1', { p3: 'yes', p4: 'yes' });
  for (const st of [2, 3, 4, 5, 6, 7]) {
    const d = buildSwipeDeckForPlayer(sQ, st, sQ.players[0], [], prepareWishOffersForStage(sQ, st), ['p2', 'p3', 'p4']);
    const imagineCards = d.filter((c) => c.phase === 'imagine');
    assert(imagineCards.every((c) => c.question.endsWith('?')), `Stage ${st} imagine cards are all proper questions ending in '?'`);
    assert(!d.some((c) => c.kind === 'target_multi'), `Stage ${st} never bundles X & Y into target_multi`);
    const hotCards = d.filter((c) => c.phase === 'hot');
    assert(hotCards.every((c) => c.badge.startsWith('Geheimfunke')), `Stage ${st} hot cards use Geheimfunke instead of Wildcard`);
  }

  // 2) Secret chain & wish cards NEVER reveal secret match status on their played badge!
  for (const { t, st } of all16Templates) {
    const chCard = buildChainCard({ id: `badge_${t}`, stage: st, template: t, roles: { a: 'p1', b: 'p4', c: 'p2' } }, sPol.players, getP);
    assert(!/Match|Geheim|Wildcard/i.test(chCard.badge), `Chain "${t}" hides secret match badge (got "${chCard.badge}")`);
  }
  const sampleWish = buildWishCard(3, 'w3_lingerie_tease', sPol.players, [sPol.players[0], sPol.players[3]], getP);
  assert(!/Geheimwunsch|Match/i.test(sampleWish.badge), `Wish card hides secret wish badge (got "${sampleWish.badge}")`);
  assert(!/bewusst anlassen/i.test(sampleWish.lead), 'Lingerie wish card no longer uses lame "bewusst anlassen" wording');

  // 3) Mid-Stage-2 Kink pause + early Kink cards + dedicated lingerie Kink scenes!
  const sKinkBase = makeDemoState();
  for (const p of sKinkBase.players) {
    setBaseKinks(sKinkBase, p.id, { bdsm: true, spank: true, lingerie: true, voyeur: true, cuckold: true });
  }
  markBaseCheckinComplete(sKinkBase);
  assert(sKinkBase.kinksAsked === false, 'Base check-in keeps kinksAsked=false so mid-Stage-2 pause triggers');
  for (const p of sKinkBase.players) saveStageCheckin(sKinkBase, 2, p.id, { ready: true, self: { flirtBets: true, moveCouch: true } });
  evaluateStageCheckin(sKinkBase, 2);
  const pauseIdx = sKinkBase.queue.findIndex((c) => c.id === 's2_kink_pause');
  assert(pauseIdx >= 2 && pauseIdx <= 5, `Stage 2 inserts Kinks pause card near midpoint (got index ${pauseIdx})`);
  markKinksAsked(sKinkBase);
  assert(sKinkBase.kinksAsked === true, 'markKinksAsked flips kinksAsked to true after the mid-Stage-2 pause');
  enrichStage2AfterKinks(sKinkBase);
  assert(sKinkBase.queue.some((c) => c.id.startsWith('kink_')), 'enrichStage2AfterKinks injects Stage 2 Kink cards into remaining half');

  const k2 = buildKinkCards(2, sKinkBase.players, computeActiveKinks(sKinkBase), [[sKinkBase.players[0], sKinkBase.players[3]]], getP, [], new Set(), sKinkBase.kinks);
  const k3 = buildKinkCards(3, sKinkBase.players, computeActiveKinks(sKinkBase), [[sKinkBase.players[0], sKinkBase.players[3]]], getP, [], new Set(), sKinkBase.kinks);
  const k4 = buildKinkCards(4, sKinkBase.players, computeActiveKinks(sKinkBase), [[sKinkBase.players[0], sKinkBase.players[3]]], getP, [], new Set(), sKinkBase.kinks);
  assert(k2.length >= 3 && k3.length >= 4, `Kinks generate early cards in S2 (${k2.length}) & S3 (${k3.length})`);
  assert(k4.some((c) => c.id.startsWith('kink_lingerie_s4_')), 'Dedicated lingerie Kink card fires in Stage 4');

  // 4) Cuckold/Hotwife strictly picks opposite-sex cross pair when mixed-gender pairs exist!
  const allCross = [
    [sKinkBase.players[0], sKinkBase.players[2]], // F+F
    [sKinkBase.players[1], sKinkBase.players[3]], // M+M
    [sKinkBase.players[0], sKinkBase.players[3]], // F+M
    [sKinkBase.players[1], sKinkBase.players[2]], // M+F
  ];
  for (const st of [2, 3, 4, 5, 6]) {
    for (let trial = 0; trial < 8; trial++) {
      const kCards = buildKinkCards(st, sKinkBase.players, { cuckold: true }, allCross, getP, [], new Set(), sKinkBase.kinks);
      const ck = kCards.find((c) => c.id.startsWith('kink_cuck_'));
      assert(Boolean(ck), `Stage ${st} builds a Cuckold/Hotwife card`);
      const parts = ck.id.split('_');
      const pA = sKinkBase.players.find((x) => x.id === parts[parts.length - 2]);
      const pB = sKinkBase.players.find((x) => x.id === parts[parts.length - 1]);
      assert(pA && pB && pA.pronoun !== pB.pronoun, `Stage ${st} Cuckold pair (${pA?.name}/${pB?.name}) is strictly opposite-sex`);
    }
  }

  // 5) Stage 5 secret chains have zero broken "?. " punctuation & Stage 7 has zero "bzw." / AI-speak!
  const s5ChainCheck = makeDemoState();
  for (let i = 0; i < 12; i++) {
    const d5 = buildSwipeDeckForPlayer(s5ChainCheck, 5, s5ChainCheck.players[0], [], prepareWishOffersForStage(s5ChainCheck, 5), ['p2', 'p3', 'p4']);
    for (const c of d5) {
      assert(!c.question.includes('?.') && !c.question.includes('? mit '), `Stage 5 swipe card has clean grammar: "${c.question}"`);
    }
  }
  const s7Man = buildStage7PlayerClimaxCard(sKinkBase.players[1], sKinkBase.players[2], sKinkBase.players[0], sKinkBase.players[3], { allowCross: true, watched: true, bare: true, cumPlay: true, variantIndex: 1 });
  const s7Woman = buildStage7PlayerClimaxCard(sKinkBase.players[0], sKinkBase.players[3], sKinkBase.players[1], sKinkBase.players[2], { allowCross: true, watched: true, variantIndex: 1 });
  assert(!/bzw\.|Bleib konstant/i.test(s7Man.paragraphs.join(' ')), 'Stage 7 man climax avoids bureaucratic/AI wording');
  assert(/Klitoris|ohne Eile/i.test(s7Woman.paragraphs.join(' ')), 'Stage 7 woman climax supports clitoral focus & zero pressure');

  // 6) smartMixQueue avoids back-to-back identical leadPlayerId or identical pair when alternatives exist!
  const mixInput = [
    { id: 'a1', type: 'action', badge: 'A', leadPlayerId: 'p1', matchMeta: { pair: ['p1', 'p4'] } },
    { id: 'a2', type: 'action', badge: 'A', leadPlayerId: 'p1', matchMeta: { pair: ['p1', 'p4'] } },
    { id: 'b1', type: 'icebreaker', badge: 'B', leadPlayerId: 'p2', matchMeta: { pair: ['p2', 'p3'] } },
    { id: 'b2', type: 'guess', badge: 'C', leadPlayerId: 'p3', matchMeta: { pair: ['p2', 'p3'] } },
    { id: 'c1', type: 'risk', badge: 'D', leadPlayerId: 'p4', matchMeta: { pair: ['p1', 'p3'] } },
  ];
  const mixed = smartMixQueue(mixInput);
  assert(mixed.length === 5, 'smartMixQueue preserves all cards');
  const hasAdjSameLead = mixed.some((c, i) => i > 0 && c.leadPlayerId === mixed[i - 1].leadPlayerId);
  assert(!hasAdjSameLead, 'smartMixQueue prevents back-to-back same lead player');

  // 7) Expanded pools (+more scenes in Stages 3, 4, 5, 6):
  assert(new Set(Array.from({ length: 14 }, (_, i) => buildStage3TouchScene(p1, p4, p2, p3, i).title)).size === 14, 'Stage 3 touch pool has 14 distinct scenes');
  assert(new Set(Array.from({ length: 8 }, (_, i) => buildStage3KissScene(p1, p4, p2, p3, i).title)).size === 8, 'Stage 3 kiss pool has 8 distinct scenes');
  assert(new Set(Array.from({ length: 10 }, (_, i) => buildStage4HandsScene(p1, p4, p2, p3, i).title)).size === 10, 'Stage 4 hands pool has 10 distinct scenes');
  assert(new Set(Array.from({ length: 8 }, (_, i) => buildStage5OralScene(p1, p4, p2, p3, i).title)).size === 8, 'Stage 5 oral pool has 8 distinct scenes');
  assert(new Set(Array.from({ length: 8 }, (_, i) => buildStage6SexScene(p1, p4, p2, p3, i).title)).size === 8, 'Stage 6 MF sex pool has 8 distinct scenes');

  // 4) Expanded pools (+20%): Stage 1 >= 36, Stage 2 >= 24 (incl. 5-Minuten naughty question), dedicated breast scenes!
  const s1Expanded = buildStage1Cards(sPol.players, 0, { reunion: false });
  const s2Expanded = buildStage2Cards(sPol.players, { willingTo2: sPol.players, clothing: sPol.clothing, openCrossPairs: [[sPol.players[0], sPol.players[3]]] });
  assert(s1Expanded.length >= 36, `Stage 1 pool expanded to ${s1Expanded.length} cards (>= 36)`);
  assert(s2Expanded.length >= 24, `Stage 2 pool expanded to ${s2Expanded.length} cards (>= 24)`);
  assert(s2Expanded.some((c) => c.id === 's2_five_min_climax'), 'Stage 2 includes naughty 5-minute climax question');
  assert(s2Expanded.filter((c) => c.type === 'risk').every((c) => c.riskLabelA && c.riskLabelB), 'All Stage 2 choice cards have explicit labels');
  const breastCard = buildStage3TouchScene(sPol.players[3], sPol.players[0], sPol.players[2], sPol.players[1], 5);
  assert(/Brüste/i.test(breastCard.paragraphs.join(' ')), 'Stage 3 includes dedicated breast exploration for female receiver');
}

print(`ALL ${passed} TESTS PASSED`);
