import { STAGES, STAGE_CHECKIN_CONFIG, KINKS, escapeHtml } from './cards.js';
import { ICONS, renderCardArt } from './art.js';
import {
  shuffle,
  createPlayersFromInput,
  createInitialState,
  getPartner,
  getCrossCouplePlayers,
  setBaseContact,
  setBaseKinks,
  markBaseCheckinComplete,
  markKinksAsked,
  enrichStage2AfterKinks,
  setAllClothingLevel,
  saveStageCheckin,
  evaluateStageCheckin,
  prepareWishOffersForStage,
  buildSwipeDeckForPlayer,
  recordSwipeChainAnswer,
  saveMatchedChainsForStage,
  hasMfPairInGroup,
  getCurrentCard,
  advanceCard,
  buildStageQueue,
  stepDownStage,
} from './engine.js';

const STORAGE_KEY = 'funkenflug_session_v8';

const STAGE_ART = {
  1: 'wine_toast',
  2: 'eye_gaze',
  3: 'hands_touching',
  4: 'bare_back_sheet',
  5: 'lips_collarbone',
  6: 'embrace_from_behind',
  7: 'slow_flame',
};

let state = null;
let view = 'welcome'; // welcome | tutorial | setup | shield | base_checkin | base_kinks | stage_preview | stage_checkin | checkin_result | play | stage_end | hands_free
let tutorialStep = 0;
let tutorialSeen = false;
let tutorialSwipeNote = '';
let setupDraft = [
  { name: '', pronoun: 'f' },
  { name: '', pronoun: 'm' },
  { name: '', pronoun: 'f' },
  { name: '', pronoun: 'm' },
];
let setupReunion = false;

let checkinFlow = null;
let checkinOutcome = null;
let menuOpen = false;
let riskChoice = null;
let mixingTimerId = null;
let mixingCaption = 'Eure Kärtchen werden gemischt …';
let mixingNextView = 'checkin_result';

let timerState = { cardId: null, total: 0, remaining: 0, running: false, intervalId: null };
let wakeLockSentinel = null;

const appEl = document.getElementById('app');

// ---------------------------------------------------------------------------
// Screen Wake Lock
// ---------------------------------------------------------------------------
async function syncWakeLock(shouldKeepAwake) {
  if (!('wakeLock' in navigator)) return;
  try {
    if (shouldKeepAwake && !wakeLockSentinel) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
    } else if (!shouldKeepAwake && wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {}
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && view === 'play') syncWakeLock(true);
});

// ---------------------------------------------------------------------------
// Warm Web Audio API Gong (iOS Safari safe: unlocked on user gesture & reused!)
// ---------------------------------------------------------------------------
let gongAudioCtx = null;

function ensureAudioUnlocked() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!gongAudioCtx) gongAudioCtx = new AudioCtx();
    if (gongAudioCtx.state === 'suspended') gongAudioCtx.resume().catch(() => {});
    return gongAudioCtx;
  } catch {
    return null;
  }
}

function playGong() {
  if (!state?.soundEnabled) return;
  try {
    const ctx = ensureAudioUnlocked();
    if (!ctx) return;
    const now = ctx.currentTime;
    [261.63, 392.0, 523.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09 / (i + 1), now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.4);
    });
  } catch {}
}

// ---------------------------------------------------------------------------
// Ephemeral Session Persistence
// ---------------------------------------------------------------------------
function persist() {
  try {
    if (!state) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ state, view }));
  } catch {}
}

function tryRestore() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed?.state?.players?.length === 4) {
      state = parsed.state;
      view = parsed.view === 'play' || parsed.view === 'stage_end' || parsed.view === 'hands_free'
        ? parsed.view
        : 'play';
      return true;
    }
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
  }
  return false;
}

function clearSession() {
  stopTimer();
  if (mixingTimerId) {
    clearTimeout(mixingTimerId);
    mixingTimerId = null;
  }
  syncWakeLock(false);
  state = null;
  checkinFlow = null;
  checkinOutcome = null;
  menuOpen = false;
  riskChoice = null;
  view = 'welcome';
  try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
  render();
}

// ---------------------------------------------------------------------------
// Timer Management
// ---------------------------------------------------------------------------
function stopTimer() {
  if (timerState.intervalId) {
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
  }
  timerState.running = false;
}

function syncTimerToCard(card) {
  const id = card ? card.id : null;
  if (timerState.cardId === id) return;
  stopTimer();
  riskChoice = null;
  const total = card?.durationSeconds || 0;
  timerState = { cardId: id, total, remaining: total, running: false, intervalId: null };
}

function toggleTimer() {
  if (timerState.total <= 0) return;
  ensureAudioUnlocked();
  if (timerState.running) {
    stopTimer();
    updateTimerDOM();
    return;
  }
  if (timerState.remaining <= 0) timerState.remaining = timerState.total;
  timerState.running = true;
  timerState.intervalId = setInterval(() => {
    timerState.remaining = Math.max(0, timerState.remaining - 1);
    if (timerState.remaining === 0) {
      stopTimer();
      playGong();
    }
    updateTimerDOM();
  }, 1000);
  updateTimerDOM();
}

function resetTimer() {
  stopTimer();
  timerState.remaining = timerState.total;
  updateTimerDOM();
}

function formatTime(sec) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function updateTimerDOM() {
  const readout = document.getElementById('timer-readout');
  const ring = document.getElementById('timer-ring');
  const toggleBtn = document.getElementById('timer-toggle');
  const bar = document.getElementById('timer-bar');
  const doneTag = document.getElementById('timer-done-tag');
  if (!readout || !ring) return;
  const isDone = timerState.total > 0 && timerState.remaining === 0 && !timerState.running;
  readout.textContent = formatTime(timerState.remaining);
  const circumference = 2 * Math.PI * 14;
  const ratio = timerState.total > 0 ? timerState.remaining / timerState.total : 0;
  ring.style.strokeDashoffset = String(circumference * (1 - ratio));
  if (bar) {
    bar.classList.toggle('is-running', timerState.running);
    bar.classList.toggle('is-done', isDone);
  }
  if (doneTag) doneTag.hidden = !isDone;
  if (toggleBtn) {
    toggleBtn.textContent = timerState.running ? 'Pause' : isDone ? 'Nochmal' : 'Start';
  }
}

// ---------------------------------------------------------------------------
// Check-in Flow Controllers (Shuffled Order + Swipe Cards + Secret Chains + Opt-Out Vetos!)
// ---------------------------------------------------------------------------
function getCurrentCheckinPlayer() {
  if (!checkinFlow) return null;
  const idx = checkinFlow.playerOrder[checkinFlow.stepIndex];
  return state.players[idx] || null;
}

function startBaseCheckin() {
  checkinFlow = {
    kind: 'base',
    playerOrder: [0, 1, 2, 3],
    stepIndex: 0,
    draft: null,
  };
  view = 'shield';
  render();
}

function startKinksCheckin({ advancePauseCard = false } = {}) {
  stopTimer();
  menuOpen = false;
  checkinFlow = {
    kind: 'kinks',
    playerOrder: [0, 1, 2, 3],
    stepIndex: 0,
    draft: null,
    advancePauseCard,
  };
  view = 'shield';
  render();
}

function startStageCheckin(targetStage, { forceKinks = false, skipPreview = false } = {}) {
  stopTimer();
  menuOpen = false;
  const cfg = STAGE_CHECKIN_CONFIG[targetStage];
  const offeredWishKeys = prepareWishOffersForStage(state, targetStage, {
    forceFresh: Boolean(forceKinks || targetStage === state.stage),
  });
  checkinFlow = {
    kind: 'stage',
    targetStage,
    showKinksForRound: Boolean(forceKinks || (cfg?.askKinksOnce && !state.kinksAsked)),
    offeredWishKeys,
    playerOrder: shuffle([0, 1, 2, 3]), // Fresh player order every round so Secret Chains stay unpredictable!
    stepIndex: 0,
    roundChains: [],
    swipe: null,
    draft: null,
  };
  view = skipPreview ? 'shield' : 'stage_preview';
  render();
}

function openCurrentCheckinPlayer() {
  const player = getCurrentCheckinPlayer();
  if (!player) return;

  if (checkinFlow.kind === 'base') {
    const others = getCrossCouplePlayers(state.players, player.id);
    const contacts = {};
    for (const o of others) {
      contacts[o.id] = state.baseContact[player.id]?.[o.id] === 'no' ? 'no' : 'yes';
    }
    checkinFlow.draft = { contacts };
    view = 'base_checkin';
  } else if (checkinFlow.kind === 'kinks') {
    const kinks = {};
    for (const k of KINKS) {
      kinks[k.key] = Boolean(state.kinks[player.id]?.[k.key]);
    }
    checkinFlow.draft = { kinks };
    view = 'kinks_checkin';
  } else {
    const targetStage = checkinFlow.targetStage;
    const cfg = STAGE_CHECKIN_CONFIG[targetStage];
    const prev = state.checkins[targetStage]?.[player.id];
    const others = getCrossCouplePlayers(state.players, player.id);

    const perTarget = {};
    for (const o of others) {
      perTarget[o.id] = { ...(prev?.perTarget?.[o.id] || {}) };
    }

    // Partner Veto is OPT-OUT: all allowed by default, player actively taps to block!
    const partnerAllowed = {};
    for (const veto of cfg?.partnerVetos || []) {
      partnerAllowed[veto.key] = prev?.partnerAllowed?.[veto.key] !== false;
    }

    const self = { ...(prev?.self || {}) };
    const wishes = { ...(state.wishes?.[targetStage]?.[player.id] || {}) };

    const showKinksNow = Boolean(checkinFlow.showKinksForRound);
    const kinks = {};
    if (showKinksNow) {
      for (const k of KINKS) {
        kinks[k.key] = Boolean(state.kinks[player.id]?.[k.key]);
      }
    }

    const remainingPlayerIds = checkinFlow.playerOrder
      .slice(checkinFlow.stepIndex + 1)
      .map((idx) => state.players[idx].id);

    const deck = buildSwipeDeckForPlayer(
      state,
      targetStage,
      player,
      checkinFlow.roundChains,
      checkinFlow.offeredWishKeys,
      remainingPlayerIds
    );

    checkinFlow.draft = {
      ready: true,
      skinTarget: undefined,
      skinLevelFloor: undefined,
      self,
      perTarget,
      partnerAllowed,
      kinks: showKinksNow ? kinks : null,
      wishes,
    };
    checkinFlow.swipe = {
      deck,
      index: 0,
      history: [],
    };
    view = 'stage_checkin';
  }
  render();
}

function answerSwipeCard(accepted) {
  if (!checkinFlow?.swipe) return;
  const player = getCurrentCheckinPlayer();
  const { swipe, draft, targetStage } = checkinFlow;
  const card = swipe.deck[swipe.index];
  if (!card || !player) return;

  // Save snapshot for clean Undo
  const prevChainsSnapshot = JSON.parse(JSON.stringify(checkinFlow.roundChains));
  const prevDraftSnapshot = JSON.parse(JSON.stringify(draft));
  swipe.history.push({ index: swipe.index, prevChainsSnapshot, prevDraftSnapshot });

  if (card.kind === 'ready') {
    draft.ready = Boolean(accepted);
    if (!accepted) {
      // Discreet 1-tap confirmation with Undo so an accidental left-swipe never ruins the round!
      view = 'stage_checkin_stay';
      render();
      return;
    }
  } else if (card.kind === 'skin') {
    draft.skinTarget = accepted ? card.skinTarget : null;
    draft.skinLevelFloor = card.skinTarget;
  } else if (card.kind === 'target') {
    if (!draft.perTarget[card.targetId]) draft.perTarget[card.targetId] = {};
    draft.perTarget[card.targetId][card.key] = Boolean(accepted);
  } else if (card.kind === 'target_multi') {
    for (const tid of card.targetIds || []) {
      if (!draft.perTarget[tid]) draft.perTarget[tid] = {};
      draft.perTarget[tid][card.key] = Boolean(accepted);
    }
  } else if (card.kind === 'self') {
    draft.self[card.key] = Boolean(accepted);
  } else if (card.kind === 'wish') {
    draft.wishes[card.wishKey] = Boolean(accepted);
  } else if (card.kind === 'chain_trigger' || card.kind === 'chain_followup') {
    recordSwipeChainAnswer(checkinFlow.roundChains, card, Boolean(accepted), player, targetStage);
  }

  swipe.index += 1;
  if (swipe.index >= swipe.deck.length) {
    const cfg = STAGE_CHECKIN_CONFIG[targetStage];
    const hasVetos = (cfg?.partnerVetos || []).length > 0;
    const hasKinks = Boolean(checkinFlow.showKinksForRound);
    if (hasVetos || hasKinks) {
      view = 'stage_checkin_veto';
      render();
    } else {
      submitCurrentCheckinPlayer();
    }
    return;
  }

  render();
}

function undoLastSwipe() {
  if (!checkinFlow?.swipe || checkinFlow.swipe.history.length === 0) return;
  const last = checkinFlow.swipe.history.pop();
  checkinFlow.roundChains = last.prevChainsSnapshot;
  checkinFlow.draft = last.prevDraftSnapshot;
  checkinFlow.swipe.index = last.index;
  view = 'stage_checkin';
  render();
}

function submitCurrentCheckinPlayer() {
  const player = getCurrentCheckinPlayer();
  if (!player) return;

  if (checkinFlow.kind === 'base') {
    setBaseContact(state, player.id, checkinFlow.draft.contacts);
  } else if (checkinFlow.kind === 'kinks') {
    setBaseKinks(state, player.id, checkinFlow.draft.kinks);
  } else {
    const payload = {
      ready: checkinFlow.draft.ready,
      self: checkinFlow.draft.self,
      perTarget: checkinFlow.draft.perTarget,
      partnerAllowed: checkinFlow.draft.partnerAllowed,
      kinks: checkinFlow.draft.kinks,
      wishes: checkinFlow.draft.wishes,
      skinTarget: checkinFlow.draft.skinTarget,
      skinLevelFloor: checkinFlow.draft.skinLevelFloor,
    };
    saveStageCheckin(state, checkinFlow.targetStage, player.id, payload);
  }

  checkinFlow.stepIndex += 1;
  checkinFlow.draft = null;
  checkinFlow.swipe = null;

  if (checkinFlow.stepIndex < state.players.length) {
    view = 'shield';
    render();
    return;
  }

  if (checkinFlow.kind === 'base') {
    markBaseCheckinComplete(state);
    checkinFlow = null;
    checkinOutcome = { advanced: true, stage: 1 };
    persist();
    showMixingTransition('Euer Abend wird vorbereitet …', 850, 'checkin_result');
    return;
  }

  if (checkinFlow.kind === 'kinks') {
    const shouldAdvance = Boolean(checkinFlow.advancePauseCard);
    markKinksAsked(state);
    if (state.stage === 2) enrichStage2AfterKinks(state);
    if (shouldAdvance && getCurrentCard(state)?.type === 'kink_pause') {
      advanceCard(state, { completed: true });
    }
    checkinFlow = null;
    persist();
    const resumeTarget = getCurrentCard(state) ? 'play' : 'stage_end';
    showMixingTransition('Eure Vorlieben werden geheim eingemischt …', 950, resumeTarget);
    return;
  }

  const targetStage = checkinFlow.targetStage;
  saveMatchedChainsForStage(state, targetStage, checkinFlow.roundChains);
  checkinOutcome = evaluateStageCheckin(state, targetStage);
  checkinFlow = null;
  persist();
  showMixingTransition('Eure Kärtchen werden gemischt …', 1100, 'checkin_result');
}

function showMixingTransition(caption, durationMs = 1050, nextView = 'checkin_result') {
  if (mixingTimerId) clearTimeout(mixingTimerId);
  mixingCaption = caption;
  mixingNextView = nextView;
  view = 'mixing';
  render();
  mixingTimerId = setTimeout(() => {
    mixingTimerId = null;
    if (view === 'mixing') {
      view = mixingNextView;
      render();
    }
  }, durationMs);
}

// ---------------------------------------------------------------------------
// UI Helpers
// ---------------------------------------------------------------------------
function ownPartnerLabel(partner) {
  if (partner?.pronoun === 'f') return 'Eigene Partnerin';
  if (partner?.pronoun === 'm') return 'Eigener Partner';
  return 'Dein Gegenüber';
}

function extractParagraphAccent(html) {
  const match = String(html || '').match(/--pcolor:([^;"']+)/);
  return match ? match[1] : 'var(--ink)';
}

// ---------------------------------------------------------------------------
// Screen Renderers
// ---------------------------------------------------------------------------
function renderWelcome() {
  return `
    <section class="flow-screen">
      <div class="row-between">
        <span class="brand-kicker">${ICONS.spark} Funkenflug</span>
        <button class="icon-btn" data-action="open-tutorial">Wie es läuft</button>
      </div>

      <div class="flow-center">
        <div class="welcome-art" aria-hidden="true">
          ${renderCardArt('eye_gaze')}
        </div>

        <div class="stack-sm">
          <h1 class="hero-title">Vier Menschen.<br /><em>Ein Abend.</em></h1>
          <p class="subtitle" style="max-width:320px;">
            Ein Handy in der Mitte, vier geheime Kärtchen – und ihr schaut gemeinsam, wie nah ihr euch heute kommt.
          </p>
        </div>
      </div>

      <div class="welcome-actions">
        <button class="btn btn-primary" data-action="start-abend">Abend beginnen</button>
        <button class="demo-link" data-action="quick-demo">Demo mit Janina, Tom, Lisa &amp; Ben</button>
      </div>
    </section>
  `;
}

function getCardModeCue(card) {
  if (!card) return '';
  if (card.type === 'kink_pause') return 'Handy reihum · Geheim';
  if (card.isPartnerAnchor) return 'Im eigenen Paar · beide gleichzeitig';
  if (card.type === 'risk') return 'Entscheidung';
  if (card.type === 'free_flow') return 'Euer Tempo · ohne Handy';
  if (card.type === 'guess' || (card.lead && /gleichzeitig|auf drei/i.test(card.lead))) return 'Alle vier · Gleichzeitig';
  if (card.lead && /Reihum/i.test(card.lead)) return 'Alle vier · Reihum';
  if ((card.paragraphs || []).length >= 3) return 'Beide Paare aktiv';
  return '';
}

function renderTutorial() {
  const dots = [0, 1, 2, 3].map((i) => `<span class="swipe-dot ${i < tutorialStep ? 'done' : i === tutorialStep ? 'current' : 'pending'}"></span>`).join('');

  if (tutorialStep === 0) {
    return `
      <section class="flow-screen">
        <div class="row-between">
          <span class="eyebrow">Der Ablauf · 1 / 4</span>
          <button class="icon-btn" data-action="skip-tutorial">Überspringen</button>
        </div>

        <div class="swipe-progress">${dots}</div>

        <div class="flow-center">
          <div class="stack-xs" style="align-items:center;">
            <h2 class="screen-title">So spielt ihr<br />Funkenflug</h2>
            <p class="subtitle" style="max-width:310px;">
              Ein Handy für alle vier – die App führt euch Schritt für Schritt durch den Abend.
            </p>
          </div>

          <div class="tutorial-flow">
            <div class="tutorial-flow-item">
              <span class="tutorial-step-num">1</span>
              <div class="stack-xs">
                <strong style="font-size:0.9rem;">Handy in die Mitte</strong>
                <span class="micro">Eine Person liest die Karte laut vor – ihr spielt direkt zusammen.</span>
              </div>
            </div>
            <div class="tutorial-flow-item">
              <span class="tutorial-step-num">2</span>
              <div class="stack-xs">
                <strong style="font-size:0.9rem;">Zwischen den Stufen kurz geheim</strong>
                <span class="micro">Das Handy wandert einmal reihum. Jede Person stimmt allein ab.</span>
              </div>
            </div>
            <div class="tutorial-flow-item">
              <span class="tutorial-step-num">3</span>
              <div class="stack-xs">
                <strong style="font-size:0.9rem;">Nur echte Matches spielen mit</strong>
                <span class="micro">Niemand erfährt je ein Nein – es kommen nur Karten, die alle Beteiligten wollen.</span>
              </div>
            </div>
          </div>
        </div>

        <div class="action-bar">
          <button class="btn btn-primary" data-action="tutorial-next">Weiter</button>
        </div>
      </section>
    `;
  }

  if (tutorialStep === 1) {
    return `
      <section class="flow-screen">
        <div class="row-between">
          <span class="eyebrow">Sieben Stufen · 2 / 4</span>
          <button class="icon-btn" data-action="skip-tutorial">Überspringen</button>
        </div>

        <div class="swipe-progress">${dots}</div>

        <div class="flow-center">
          <div class="stack-xs" style="align-items:center;">
            <h2 class="screen-title">Euer Tempo,<br />kein Druck</h2>
            <p class="subtitle" style="max-width:310px;">
              Es startet entspannt und wird erst heißer, wenn alle vier einverstanden sind.
            </p>
          </div>

          <div class="tutorial-ladder" aria-hidden="true">
            <div class="ladder-row"><span class="ladder-dot" style="background:#dfb081"></span><span><strong>1 – 2</strong> Ankommen, Flirt &amp; freche Fragen</span></div>
            <div class="ladder-row"><span class="ladder-dot" style="background:#dc777a"></span><span><strong>3 – 4</strong> Hautnah, Küsse &amp; Hände</span></div>
            <div class="ladder-row"><span class="ladder-dot" style="background:#cb485c"></span><span><strong>5 – 6</strong> Atemlos, Oral &amp; echte 4er-Szenen</span></div>
            <div class="ladder-row"><span class="ladder-dot" style="background:#e0655d"></span><span><strong>7</strong> Fallen lassen – euer Finale</span></div>
          </div>

          <p class="trust-note">${ICONS.lock} Bremst auch nur eine Person, bleibt ihr anonym noch etwas länger auf der aktuellen Stufe.</p>
        </div>

        <div class="action-bar">
          <button class="btn btn-primary" data-action="tutorial-next">Weiter</button>
        </div>
      </section>
    `;
  }

  if (tutorialStep === 2) {
    return `
      <section class="swipe-screen">
        <div class="row-between">
          <span class="eyebrow">Probier’s aus · 3 / 4</span>
          <button class="icon-btn" data-action="skip-tutorial">Überspringen</button>
        </div>

        <div class="swipe-progress">${dots}</div>

        <div class="swipe-stage">
          <div class="swipe-deck" data-swipe-deck>
            <div class="swipe-card-ghost" aria-hidden="true"></div>
            <div class="swipe-card" data-swipe-card>
              <div class="swipe-stamp yes" data-stamp-yes>Ja</div>
              <div class="swipe-stamp no" data-stamp-no>Nein</div>
              <div class="row-between">
                <span class="eyebrow">Test-Kärtchen</span>
                <span class="eyebrow-muted">Wischen oder tippen</span>
              </div>
              ${renderCardArt('first_kiss_embrace')}
              <div class="swipe-lead-in">Kannst du dir gleich vorstellen …</div>
              <h2 class="swipe-question">… einen richtig guten Kuss zu probieren?</h2>
              <p class="swipe-hint">Zieh nach links oder rechts – niemand erfährt je deine Antwort.</p>
            </div>
          </div>
        </div>

        <div class="swipe-actions">
          <button type="button" class="swipe-btn no" data-action="tutorial-swipe-no">
            <span class="swipe-btn-icon">✕</span>
            <span>Nein</span>
          </button>
          <div class="swipe-undo-spacer"></div>
          <button type="button" class="swipe-btn yes" data-action="tutorial-swipe-yes">
            <span class="swipe-btn-icon">✓</span>
            <span>Ja</span>
          </button>
        </div>
      </section>
    `;
  }

  return `
    <section class="flow-screen">
      <div class="row-between">
        <span class="eyebrow">Sicherheit &amp; Funken · 4 / 4</span>
        <button class="icon-btn" data-action="skip-tutorial">Überspringen</button>
      </div>

      <div class="swipe-progress">${dots}</div>

      <div class="flow-center">
        ${tutorialSwipeNote ? `<p class="tutorial-feedback">${tutorialSwipeNote}</p>` : ''}

        <div class="tutorial-spark-card">
          <div class="row-between">
            <span class="eyebrow wild-label">Geheimfunke</span>
            <span class="eyebrow-muted">Nur vielleicht</span>
          </div>
          <p style="font-size:0.9rem; color:var(--text); line-height:1.42;">
            Manchmal blitzt ein Moment auf, der einen Tick heißer ist als die Runde – er kommt nur, wenn alle Beteiligten heimlich Ja sagen.
          </p>
        </div>

        <div class="tutorial-veto-card">
          <div class="row-between">
            <span class="eyebrow" style="color:#ebb0ba;">Partner-Tabu</span>
            <span class="eyebrow-muted">Jederzeit</span>
          </div>
          <p style="font-size:0.88rem; color:var(--text-muted); line-height:1.42;">
            Du kannst vor jeder Runde geheim sperren, was dein Partner mit dem anderen Paar auslassen soll.
          </p>
        </div>

        <p class="trust-note">${ICONS.lock} Im Spiel verrät keine Karte, wer was gewählt hat.</p>
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" data-action="finish-tutorial">Los, Namen eintragen</button>
      </div>
    </section>
  `;
}

function renderSetup() {
  const pronounBtns = (idx, val, label) => `
    <button type="button" class="${setupDraft[idx].pronoun === val ? 'selected' : ''}" data-action="set-pronoun" data-idx="${idx}" data-val="${val}">${label}</button>
  `;

  const coupleBox = (title, indices, placeholders) => `
    <div class="tonal-group">
      <span class="eyebrow">${title}</span>
      ${indices.map((idx, i) => `
        <div class="field-grid">
          <input class="text-input" type="text" maxlength="24" placeholder="${placeholders[i]}"
                 value="${escapeHtml(setupDraft[idx].name)}" data-input-player="${idx}" />
          <div class="segmented" role="group" aria-label="Pronomen">
            ${pronounBtns(idx, 'f', 'sie')}
            ${pronounBtns(idx, 'm', 'er')}
            ${pronounBtns(idx, 'n', 'neutral')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  const allValid = setupDraft.every((p) => p.name.trim().length > 0);

  return `
    <section class="flow-screen">
      <div class="row-between">
        <button class="icon-btn" data-action="go-welcome">${ICONS.back} Zurück</button>
        <span class="eyebrow-muted">Euer Tisch</span>
      </div>

      <div class="stack-xs">
        <h2 class="screen-title">Eure Namen</h2>
        <p class="subtitle">Jede Karte spricht euch direkt an.</p>
      </div>

      ${coupleBox('Paar Eins', [0, 1], ['z. B. Janina', 'z. B. Tom'])}
      ${coupleBox('Paar Zwei', [2, 3], ['z. B. Lisa', 'z. B. Ben'])}

      <div class="tonal-row">
        <div class="row-between">
          <span class="micro" style="color:var(--text-muted); font-weight:500;">Euer Abend</span>
          <div class="segmented" role="group" aria-label="Abend-Modus">
            <button type="button" class="${!setupReunion ? 'selected' : ''}" data-action="set-reunion" data-val="false">Erstes Mal</button>
            <button type="button" class="${setupReunion ? 'selected' : ''}" data-action="set-reunion" data-val="true">Wiedersehen</button>
          </div>
        </div>
        ${setupReunion ? '<p class="micro">Startet locker – danach direkter Sprung zu Runde 2 möglich.</p>' : ''}
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" data-action="finish-setup" ${allValid ? '' : 'disabled'}>Weiter</button>
      </div>
    </section>
  `;
}

// Shared Stage Intro shown BEFORE players swipe their private preferences!
function renderStagePreview() {
  const targetStage = checkinFlow.targetStage;
  const stageMeta = STAGES[targetStage - 1];
  return `
    ${renderMinimalHeader(targetStage)}
    <section class="flow-screen">
      <div class="flow-center">
        ${renderCardArt(STAGE_ART[targetStage])}
        <span class="eyebrow">Runde ${targetStage} von 7 · Vorschau</span>
        <h2 class="hero-title" style="font-size:2.1rem;">${stageMeta.title}</h2>
        <p class="subtitle" style="max-width:330px;">${stageMeta.intro}</p>
        <p class="trust-note">${ICONS.lock} Geheim für jeden – wer warten will, bremst anonym.</p>
      </div>
      <div class="action-bar">
        <button class="btn btn-primary" data-action="begin-private-cards">Geheime Kärtchen starten</button>
        <button class="btn btn-ghost" data-action="cancel-preview">Noch hier bleiben</button>
      </div>
    </section>
  `;
}

function renderShield() {
  const player = getCurrentCheckinPlayer();
  const kind = checkinFlow.kind;
  const stepNum = checkinFlow.stepIndex + 1;
  const kicker = kind === 'base'
    ? `Start-Check · ${stepNum} von 4`
    : kind === 'kinks'
      ? `Kurze Pause · Vorlieben · ${stepNum} von 4`
      : `Abstimmung Runde ${checkinFlow.targetStage} · ${stepNum} von 4`;
  const note = kind === 'base'
    ? 'Kurz geheim wählen, wer heute platonisch bleibt.'
    : kind === 'kinks'
      ? 'Verrate kurz allein, worauf du heute noch Lust hast.'
      : `Geheime Kärtchen für „${STAGES[checkinFlow.targetStage - 1].title}“ – tippe erst, wenn nur ${escapeHtml(player.name)} schaut.`;

  return `
    <section class="flow-screen">
      <div class="flow-center">
        <span class="eyebrow-muted">${kicker}</span>
        <span class="shield-rule" style="background:${player.color}" aria-hidden="true"></span>
        <div class="stack-xs" style="align-items:center;">
          <span class="handoff-cue">Handy weitergeben an</span>
          <h2 class="shield-name">${escapeHtml(player.name)}</h2>
          <p class="subtitle" style="max-width:300px; margin-top:6px;">${note}</p>
        </div>
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" data-action="open-checkin">Ich bin ${escapeHtml(player.name)}</button>
        <p class="trust-note" style="padding:4px 0;">${ICONS.lock} Nur für deine Augen</p>
      </div>
    </section>
  `;
}

function renderBaseCheckin() {
  const player = getCurrentCheckinPlayer();
  const partner = getPartner(state.players, player.id);
  const others = getCrossCouplePlayers(state.players, player.id);

  const optionBtn = (targetId, val, label) => `
    <button type="button" class="chip ${checkinFlow.draft.contacts[targetId] === val ? 'selected' : ''}"
            data-action="base-pick" data-target="${targetId}" data-val="${val}">${label}</button>
  `;

  return `
    <section class="flow-screen">
      <div class="row-between">
        <span class="eyebrow" style="color:${player.color}">${escapeHtml(player.name)}</span>
        <span class="eyebrow-muted">${checkinFlow.stepIndex + 1} / 4</span>
      </div>

      <div class="stack-xs">
        <h2 class="screen-title">Wen magst du spüren?</h2>
        <p class="subtitle">Nur grob für heute – jede spätere Stufe fragt nochmal einzeln und geheim.</p>
      </div>

      <div class="play-stage">
        <div class="stack">
          <div class="partner-strip">
            <div class="row">
              <span class="dot" style="background:${partner.color}"></span>
              <span style="color:var(--text-muted); font-weight:600;">${escapeHtml(partner.name)}</span>
            </div>
            <span class="micro">${ownPartnerLabel(partner)}</span>
          </div>

          ${others.map((o) => `
            <div class="tonal-group">
              <div class="row">
                <span class="dot" style="background:${o.color}"></span>
                <strong>${escapeHtml(o.name)}</strong>
              </div>
              <div class="choice-grid-2">
                ${optionBtn(o.id, 'yes', 'Offen für Nähe')}
                ${optionBtn(o.id, 'no', 'Nur platonisch')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" data-action="submit-checkin">Speichern &amp; weitergeben</button>
      </div>
    </section>
  `;
}

function renderKinksCheckin() {
  const player = getCurrentCheckinPlayer();
  const { kinks } = checkinFlow.draft;

  return `
    <section class="flow-screen">
      <div class="row-between">
        <span class="eyebrow" style="color:${player.color}">${escapeHtml(player.name)}</span>
        <span class="eyebrow-muted">${checkinFlow.stepIndex + 1} / 4</span>
      </div>

      <div class="stack-xs">
        <h2 class="screen-title">Worauf hast du heute Lust?</h2>
        <p class="subtitle">Verrate geheim deine Vorlieben – nur was zusammenpasst, fließt später unauffällig ins Spiel ein.</p>
      </div>

      <div class="play-stage">
        <div class="wish-zone">
          <span class="micro">Optional · alles bleibt verdeckt</span>
          <div class="chip-group">
            ${KINKS.map((k) => `
              <button type="button" class="chip ${kinks[k.key] ? 'selected' : ''}"
                      data-action="toggle-kink" data-key="${k.key}">${k.label}</button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" data-action="submit-checkin">Speichern &amp; weitergeben</button>
      </div>
    </section>
  `;
}

function renderStageCheckin() {
  const player = getCurrentCheckinPlayer();
  const { swipe } = checkinFlow;
  const card = swipe.deck[swipe.index];
  const nextCard = swipe.deck[swipe.index + 1];
  const total = swipe.deck.length;
  const phase = card.phase || (card.kind === 'ready' ? 'ready' : (card.kind === 'chain_trigger' || card.kind === 'chain_followup' ? 'hot' : 'imagine'));
  const isWildcard = phase === 'hot';
  const phaseLeadIn =
    phase === 'imagine'
      ? 'Kannst du dir gleich vorstellen …'
      : phase === 'hot'
        ? 'Dieser Moment wäre jetzt heiß …'
        : '';
  const noLabel = card.noLabel || (card.kind === 'ready' ? 'Noch hier' : 'Nein');
  const yesLabel = card.yesLabel || (card.kind === 'ready' ? 'Ja, heißer' : 'Ja');
  const stampNo = card.kind === 'ready' ? 'Bleiben' : 'Nein';
  const stampYes = card.kind === 'ready' ? 'Heißer' : 'Ja';

  const progressSegments = swipe.deck.map((c, idx) => {
    const cPhase = c.phase || (c.kind === 'ready' ? 'ready' : (c.kind === 'chain_trigger' || c.kind === 'chain_followup' ? 'hot' : 'imagine'));
    const prev = swipe.deck[idx - 1];
    const prevPhase = prev
      ? (prev.phase || (prev.kind === 'ready' ? 'ready' : (prev.kind === 'chain_trigger' || prev.kind === 'chain_followup' ? 'hot' : 'imagine')))
      : null;
    const gap = prevPhase && prevPhase !== cPhase ? '<span class="swipe-progress-gap" aria-hidden="true"></span>' : '';
    const st = idx < swipe.index ? 'done' : idx === swipe.index ? 'current' : 'pending';
    const isW = cPhase === 'hot' ? 'wild' : '';
    return `${gap}<span class="swipe-dot ${st} ${isW}"></span>`;
  }).join('');

  return `
    <section class="swipe-screen">
      <div class="row-between">
        <span class="eyebrow" style="color:${player.color}">${escapeHtml(player.name)}</span>
        <span class="eyebrow-muted">${swipe.index + 1} / ${total}</span>
      </div>

      <div class="swipe-progress" role="progressbar" aria-valuenow="${swipe.index + 1}" aria-valuemin="1" aria-valuemax="${total}">
        ${progressSegments}
      </div>

      <div class="swipe-stage">
        <div class="swipe-deck" data-swipe-deck>
          ${nextCard ? '<div class="swipe-card-ghost" aria-hidden="true"></div>' : ''}

          <div class="swipe-card ${isWildcard ? 'is-wildcard' : ''}" data-swipe-card>
            <div class="swipe-stamp yes" data-stamp-yes>${stampYes}</div>
            <div class="swipe-stamp no" data-stamp-no>${stampNo}</div>

            <div class="row-between">
              <span class="eyebrow ${isWildcard ? 'wild-label' : ''}">${escapeHtml(card.badge || 'Frage')}</span>
              <span class="eyebrow-muted">${phase === 'ready' ? 'Tempo-Check' : phase === 'imagine' ? 'Deine Grenze' : 'Nur vielleicht'}</span>
            </div>

            ${card.art ? renderCardArt(card.art) : ''}

            ${phaseLeadIn ? `<div class="swipe-lead-in">${phaseLeadIn}</div>` : ''}
            <h2 class="swipe-question">${escapeHtml(card.question)}</h2>
            ${card.hint ? `<p class="swipe-hint">${escapeHtml(card.hint)}</p>` : ''}

            ${phase === 'ready' ? '<div class="swipe-card-foot micro">„Noch hier“ bremst anonym für alle vier.</div>' : ''}
            ${isWildcard ? '<div class="swipe-card-foot micro">Ein Schritt heißer – kommt nur, wenn alle Beteiligten heimlich Ja sagen.</div>' : ''}
          </div>
        </div>
      </div>

      <div class="swipe-actions">
        <button type="button" class="swipe-btn no" data-action="swipe-no" aria-label="${escapeHtml(noLabel)}">
          <span class="swipe-btn-icon">✕</span>
          <span>${escapeHtml(noLabel)}</span>
        </button>
        ${swipe.history.length > 0 ? `
          <button type="button" class="swipe-undo-btn" data-action="swipe-undo" aria-label="Letzte Karte zurück">
            ${ICONS.back}
          </button>
        ` : '<div class="swipe-undo-spacer"></div>'}
        <button type="button" class="swipe-btn yes" data-action="swipe-yes" aria-label="${escapeHtml(yesLabel)}">
          <span class="swipe-btn-icon">✓</span>
          <span>${escapeHtml(yesLabel)}</span>
        </button>
      </div>
    </section>
  `;
}

function renderMixing() {
  return `
    <section class="flow-screen">
      <div class="flow-center mixing-screen" aria-live="polite">
        <div class="mixing-orb" aria-hidden="true">
          <svg class="mixing-svg" viewBox="0 0 120 120">
            <circle class="mixing-track" cx="60" cy="60" r="46" />
            <circle class="mixing-arc" cx="60" cy="60" r="46" />
            <circle class="mixing-arc-inner" cx="60" cy="60" r="32" />
          </svg>
          <div class="mixing-spark">${ICONS.spark}</div>
        </div>
        <div class="stack-xs">
          <span class="eyebrow">Funkenflug</span>
          <h2 class="screen-title">${escapeHtml(mixingCaption)}</h2>
          <p class="micro">Alles bleibt verdeckt. Nur Matches landen im Deck.</p>
        </div>
      </div>
    </section>
  `;
}

function renderStageCheckinStay() {
  const player = getCurrentCheckinPlayer();
  return `
    <section class="flow-screen">
      <div class="flow-center">
        <span class="eyebrow" style="color:${player.color}">${escapeHtml(player.name)} · Anonym</span>
        <h2 class="screen-title">Noch hier bleiben?</h2>
        <p class="subtitle" style="max-width:310px;">
          Niemand erfährt, wer noch warten möchte. Ihr bekommt einfach frische Karten in der aktuellen Runde.
        </p>
      </div>
      <div class="action-bar">
        <button class="btn btn-primary" data-action="submit-checkin">Ja, speichern &amp; weitergeben</button>
        <button class="btn btn-ghost" data-action="swipe-undo">${ICONS.back} Verklickt – zurück zur Karte</button>
      </div>
    </section>
  `;
}

function renderStageCheckinVeto() {
  const player = getCurrentCheckinPlayer();
  const partner = getPartner(state.players, player.id);
  const cfg = STAGE_CHECKIN_CONFIG[checkinFlow.targetStage];
  const { partnerAllowed, kinks } = checkinFlow.draft;
  const hasMf = hasMfPairInGroup(state.players);
  const vetos = (cfg?.partnerVetos || []).filter((v) => v.key !== 'bare' || hasMf);
  const activeVetoCount = vetos.filter((v) => partnerAllowed[v.key] === false).length;
  const onlyOneZone = !(vetos.length > 0 && kinks);

  return `
    <section class="flow-screen">
      <div class="row-between">
        <span class="eyebrow" style="color:${player.color}">${escapeHtml(player.name)} · Abschluss</span>
        <button type="button" class="icon-btn" data-action="swipe-undo">${ICONS.back} Zurück</button>
      </div>

      <div class="${onlyOneZone ? 'play-stage' : ''}">
        <div class="stack">
          ${onlyOneZone && vetos.length > 0 ? `
            <div class="stack-xs">
              <h2 class="screen-title">Tabus für ${escapeHtml(partner.name)}</h2>
              <p class="subtitle">Gilt für ${escapeHtml(partner.name)} mit dem anderen Paar. Standard ist alles frei.</p>
            </div>
          ` : ''}

          ${vetos.length > 0 ? `
            <div class="veto-zone">
              <div class="stack-xs">
                <div class="row">
                  <span class="dot" style="background:${partner.color}"></span>
                  <strong>${onlyOneZone ? 'Nur antippen, um zu sperren' : `Tabus für ${escapeHtml(partner.name)} mit anderen`}</strong>
                </div>
                <span class="veto-status ${activeVetoCount > 0 ? 'has-veto' : ''}">
                  ${activeVetoCount === 0
                    ? 'Aktuell alles frei · nur antippen zum Sperren.'
                    : `${activeVetoCount} gesperrt für diese Runde.`}
                </span>
              </div>
              <div class="chip-group">
                ${vetos.map((v) => {
                  const isVetoed = partnerAllowed[v.key] === false;
                  return `
                    <button type="button" class="chip veto-chip ${isVetoed ? 'vetoed' : ''}"
                            data-action="toggle-partner-veto" data-key="${v.key}">
                      ${escapeHtml(v.label)}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          ${kinks ? `
            <div class="wish-zone">
              <div class="stack-xs">
                <strong>Worauf hast du heute noch Lust?</strong>
                <span class="micro">Optional · einmalige Auswahl für den Abend.</span>
              </div>
              <div class="chip-group">
                ${KINKS.map((k) => `
                  <button type="button" class="chip ${kinks[k.key] ? 'selected' : ''}"
                          data-action="toggle-kink" data-key="${k.key}">${k.label}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" data-action="submit-checkin">Speichern &amp; weitergeben</button>
      </div>
    </section>
  `;
}

function renderCheckinResult() {
  const { advanced, stage } = checkinOutcome;
  const stageMeta = STAGES[stage - 1];

  if (advanced) {
    return `
      ${renderMinimalHeader(stage)}
      <section class="flow-screen">
        <div class="flow-center">
          ${renderCardArt(STAGE_ART[stage])}
          <span class="eyebrow">${stage === 1 ? 'Runde 1 von 7' : 'Alle vier sind bereit'}</span>
          <h2 class="hero-title" style="font-size:2.15rem;">${stageMeta.title}</h2>
          <p class="subtitle" style="max-width:330px;">${stage === 1 ? stageMeta.intro : 'Alle vier sind bereit. Eure nächste Runde steht.'}</p>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" data-action="enter-play">Los geht’s</button>
          ${stage === 1 && state.reunion ? `
            <button class="btn btn-ghost" data-action="start-next-checkin" data-stage="2">Wiedersehen: Direkt zu Runde 2</button>
          ` : ''}
        </div>
      </section>
    `;
  }

  return `
    ${renderMinimalHeader(stage)}
    <section class="flow-screen">
      <div class="flow-center">
        <span class="eyebrow-muted">Kein Zeitdruck</span>
        <h2 class="screen-title">Noch ein Moment hier</h2>
        <p class="subtitle">Es warten frische Karten bei <strong>${stageMeta.title}</strong>.</p>
      </div>
      <div class="action-bar">
        <button class="btn btn-primary" data-action="enter-play">Frische Karte ziehen</button>
      </div>
    </section>
  `;
}

function renderMinimalHeader(displayStage = state?.stage || 1) {
  const stageMeta = STAGES[displayStage - 1];
  return `
    <header class="stack-xs">
      <div class="stage-track" aria-label="Stufenfortschritt">
        ${STAGES.map((s) => `
          <div class="stage-seg ${s.id < displayStage ? 'done' : s.id === displayStage ? 'current' : ''}"></div>
        `).join('')}
      </div>
      <div class="minimal-bar">
        <span class="eyebrow-muted">${stageMeta.title}</span>
        <button class="dots-btn" data-action="open-menu" aria-label="Zwischenstopp und Menü">•••</button>
      </div>
    </header>
  `;
}

function renderPlay() {
  const card = getCurrentCard(state);
  if (!card) {
    view = 'stage_end';
    return renderStageEnd();
  }

  syncTimerToCard(card);

  const activeLead = state.usingSofter && card.softer ? card.softer.lead : card.lead;
  const activeParagraphs = state.usingSofter && card.softer && card.softer.paragraphs !== undefined
    ? card.softer.paragraphs
    : card.paragraphs || [];

  const circumference = 2 * Math.PI * 14;
  const ratio = timerState.total > 0 ? timerState.remaining / timerState.total : 0;
  const dashOffset = circumference * (1 - ratio);

  const isDense = (activeParagraphs.length >= 3 && Boolean(card.durationSeconds)) || activeParagraphs.length >= 4;
  const modeCue = getCardModeCue(card);
  const timerDone = timerState.total > 0 && timerState.remaining === 0 && !timerState.running;
  const cardClasses = [
    'play-card',
    activeParagraphs.length >= 3 || card.type === 'risk' ? 'compact-art' : '',
    isDense ? 'is-dense' : '',
    activeParagraphs.length === 0 && card.type !== 'risk' ? 'no-roles' : '',
  ].filter(Boolean).join(' ');

  return `
    ${renderMinimalHeader()}

    <div class="play-stage">
      <article class="${cardClasses}">
        <div class="row-between">
          <span class="eyebrow">${card.badge}</span>
          <span class="eyebrow-muted">${state.cardIndex + 1} / ${state.queue.length}</span>
        </div>

        ${modeCue ? `<div class="card-mode-cue">${modeCue}</div>` : ''}

        ${card.art ? renderCardArt(card.art) : ''}

        <h2 class="card-title">${escapeHtml(card.title)}</h2>
        ${activeLead ? `<p class="card-lead">${activeLead}</p>` : ''}
        ${card.type === 'kink_pause' ? `<p class="trust-note" style="margin-top:4px;">${ICONS.lock} Nur was zusammenpasst, fließt später unauffällig ein.</p>` : ''}

        ${activeParagraphs.length > 0 ? `
          <div class="scene-paragraphs">
            ${activeParagraphs.map((p) => `<p class="scene-p" style="--line-accent:${extractParagraphAccent(p)}">${p}</p>`).join('')}
          </div>
        ` : ''}

        ${card.type === 'risk' ? (
          !riskChoice ? `
            <div class="risk-grid">
              <button type="button" class="risk-card-btn challenge" data-action="pick-risk" data-choice="challenge">
                <span class="risk-card-title">${escapeHtml(card.riskLabelA || 'Wagnis')}</span>
                <span class="risk-hint">${escapeHtml(card.riskChallengeHint || 'Ein Schritt mutiger')}</span>
                <span class="micro">${card.riskLabelA ? 'Tippen zum Wählen' : 'Tippen zum Aufdecken'}</span>
              </button>
              <button type="button" class="risk-card-btn stake" data-action="pick-risk" data-choice="stake">
                <span class="risk-card-title">${escapeHtml(card.riskLabelB || 'Einsatz')}</span>
                <span class="risk-hint">${escapeHtml(card.riskStakeHint || 'Spielerischer Einsatz')}</span>
                <span class="micro">${card.riskLabelB ? 'Tippen zum Wählen' : 'Lieber Einsatz zahlen'}</span>
              </button>
            </div>
          ` : `
            <div class="risk-revealed ${riskChoice === 'stake' ? 'stake' : ''}">
              <div class="eyebrow" style="margin-bottom:6px;">
                ${riskChoice === 'challenge'
                  ? escapeHtml(card.riskLabelA || 'Dein Wagnis')
                  : escapeHtml(card.riskLabelB || 'Dein Einsatz')}
              </div>
              <div>${riskChoice === 'challenge' ? card.riskChallenge : card.riskStake}</div>
            </div>
          `
        ) : ''}

        ${card.durationSeconds ? `
          <div id="timer-bar" class="timer-bar ${timerState.running ? 'is-running' : ''} ${timerDone ? 'is-done' : ''}">
            <div class="timer-left">
              <svg class="timer-svg" viewBox="0 0 34 34">
                <circle class="timer-bg" cx="17" cy="17" r="14" />
                <circle id="timer-ring" class="timer-fg" cx="17" cy="17" r="14"
                        stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" />
              </svg>
              <div class="stack-xs" style="gap:0;">
                <div id="timer-readout" class="timer-readout">${formatTime(timerState.remaining)}</div>
                <span id="timer-done-tag" class="timer-done-tag" ${timerDone ? '' : 'hidden'}>Zeit um</span>
              </div>
            </div>
            <div class="row">
              <button id="timer-toggle" class="btn btn-secondary btn-sm" data-action="timer-toggle">
                ${timerState.running ? 'Pause' : timerState.remaining === 0 ? 'Nochmal' : 'Start'}
              </button>
              <button class="icon-btn icon-only" data-action="timer-reset" aria-label="Zurücksetzen">${ICONS.refresh}</button>
            </div>
          </div>
        ` : ''}

        ${state.usingSofter ? `<div class="softer-note">Etwas leiser aktiv</div>` : ''}
      </article>
    </div>

    <div class="action-bar">
      ${card.type === 'kink_pause' ? `
        <button class="btn btn-primary" data-action="start-kinks-pause">Kurze Pause starten</button>
        <button class="btn btn-ghost" data-action="skip-card">Erstmal überspringen</button>
      ` : card.type === 'risk' ? (
        riskChoice ? `
          <button class="btn btn-primary" data-action="${riskChoice === 'stake' ? 'take-risk-stake' : 'next-card'}">
            Erledigt · weiter
          </button>
          <button class="btn btn-ghost" data-action="skip-card">Überspringen</button>
        ` : `
          <button class="btn btn-ghost" data-action="skip-card">Überspringen</button>
        `
      ) : card.type === 'free_flow' ? `
        <button class="btn btn-primary" data-action="open-hands-free">${ICONS.moon} Handy weglegen</button>
        <button class="btn btn-secondary" data-action="replay-stage">Noch eine Karte</button>
      ` : `
        <button class="btn btn-primary" data-action="next-card">Weiter</button>
        <div class="action-row-2">
          ${card.softer
            ? `<button class="btn btn-secondary" data-action="toggle-softer">${state.usingSofter ? 'Original' : 'Etwas leiser'}</button>`
            : `<button class="btn btn-ghost" data-action="open-menu">Zwischenstopp</button>`}
          <button class="btn btn-ghost" data-action="skip-card">Überspringen</button>
        </div>
      `}
    </div>

    ${menuOpen ? renderMenuModal() : ''}
  `;
}

function renderStageEnd() {
  stopTimer();
  const nextStage = state.stage < 7 ? state.stage + 1 : null;
  const nextMeta = nextStage ? STAGES[nextStage - 1] : null;

  return `
    ${renderMinimalHeader()}
    <section class="flow-screen">
      <div class="flow-center">
        ${renderCardArt(nextStage ? STAGE_ART[nextStage] : 'slow_flame')}
        <span class="eyebrow">${nextMeta ? `Runde ${state.stage} geschafft` : 'Euer Abend'}</span>
        <h2 class="screen-title">${nextMeta ? `Bereit für ${nextMeta.title}?` : 'Ihr seid angekommen'}</h2>
        <p class="subtitle" style="max-width:330px;">
          ${nextMeta ? nextMeta.intro : 'Legt das Handy jetzt weg – oder zieht noch eine frische Karte.'}
        </p>
      </div>
      <div class="action-bar">
        ${nextMeta ? `
          <button class="btn btn-primary" data-action="start-next-checkin-direct" data-stage="${nextStage}">
            Geheime Kärtchen · Runde ${nextStage}
          </button>
        ` : `
          <button class="btn btn-primary" data-action="open-hands-free">${ICONS.moon} Handy weglegen</button>
        `}
        <button class="btn btn-ghost" data-action="replay-stage">Noch ein paar Karten hier bleiben</button>
      </div>
    </section>
    ${menuOpen ? renderMenuModal() : ''}
  `;
}

function renderHandsFree() {
  stopTimer();
  return `
    <section class="flow-screen">
      <div class="flow-center">
        ${renderCardArt('night_candle_flow')}
        <span class="eyebrow-muted">Handy weg</span>
        <h2 class="hero-title" style="font-size:2rem;">Ihr seid dran.</h2>
      </div>
      <div class="action-bar">
        <button class="btn btn-primary" data-action="replay-stage">Neue Karte ziehen</button>
        <button class="btn btn-ghost" data-action="open-menu">Zwischenstopp</button>
      </div>
      ${menuOpen ? renderMenuModal() : ''}
    </section>
  `;
}

function renderMenuModal() {
  const nextStage = state.stage < 7 ? state.stage + 1 : null;
  const recheckStage = state.stage >= 2 ? state.stage : 2;
  const levels = state.players.map((p) => state.clothing[p.id] ?? 3);
  const allSameClothing = levels.every((l) => l === levels[0]);
  const avgClothing = allSameClothing ? levels[0] : -1;

  return `
    <div class="modal-backdrop" data-action="close-menu-backdrop">
      <div class="modal-sheet stack">
        <div class="row-between">
          <span class="eyebrow">Zwischenstopp</span>
          <div class="row">
            <button class="icon-btn ${state.soundEnabled ? 'active' : ''}" data-action="toggle-sound" aria-label="Timer-Gong umschalten">
              ${state.soundEnabled ? `${ICONS.bell} Gong` : `${ICONS.bellOff} Stumm`}
            </button>
            <button class="icon-btn icon-only" data-action="close-menu" aria-label="Schließen">${ICONS.close}</button>
          </div>
        </div>

        <div class="stack-sm">
          ${nextStage ? `
            <button class="btn btn-primary" data-action="start-next-checkin" data-stage="${nextStage}">
              ${ICONS.spark} Weiter zu: ${STAGES[nextStage - 1].title}
            </button>
          ` : ''}
          <button class="btn btn-secondary" data-action="open-kinks-only">
            ${ICONS.lock} Vorlieben geheim anpassen
          </button>
          ${state.stage > 1 ? `
            <button class="btn btn-ghost" data-action="step-down">
              ${ICONS.back} Zurück zu ${STAGES[state.stage - 2].short}
            </button>
          ` : ''}
          ${state.stage >= 4 ? `
            <button class="btn btn-ghost" data-action="open-hands-free">${ICONS.moon} Handy weglegen</button>
          ` : ''}
        </div>

        <div class="tonal-group">
          <div class="row-between">
            <span class="micro" style="color:var(--text-muted); font-weight:500;">Wie viel liegt noch an?</span>
            ${!allSameClothing ? '<span class="eyebrow-muted">Gemischt</span>' : ''}
          </div>
          <div class="chip-group">
            <button class="chip ${avgClothing === 3 ? 'selected' : ''}" data-action="set-clothing" data-level="3">Angezogen</button>
            <button class="chip ${avgClothing === 2 ? 'selected' : ''}" data-action="set-clothing" data-level="2">Locker</button>
            <button class="chip ${avgClothing === 1 ? 'selected' : ''}" data-action="set-clothing" data-level="1">Unterwäsche</button>
            <button class="chip ${avgClothing === 0 ? 'selected' : ''}" data-action="set-clothing" data-level="0">Nackt</button>
          </div>
        </div>

        <div class="modal-divider"></div>

        <button class="btn btn-danger-ghost" data-action="reset-game">Abend beenden &amp; alles löschen</button>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Swipe Gesture Controller (native touch/pointer drag + tap fly-out)
// ---------------------------------------------------------------------------
let swipeAnimLock = false;

function triggerAnimatedSwipe(accepted) {
  const isTutorialSwipe = view === 'tutorial' && tutorialStep === 2;
  if (swipeAnimLock || (view !== 'stage_checkin' && !isTutorialSwipe)) return;
  const cardEl = appEl.querySelector('[data-swipe-card]');
  const deckEl = appEl.querySelector('[data-swipe-deck]');
  if (!cardEl) {
    if (isTutorialSwipe) {
      tutorialSwipeNote = accepted
        ? 'Genau so – ein Ja zählt nur, wenn die anderen auch mitziehen.'
        : 'Genau so – ein Nein bleibt immer geheim, ohne jede Erklärung.';
      tutorialStep = 3;
      render();
    } else {
      answerSwipeCard(accepted);
    }
    return;
  }
  swipeAnimLock = true;
  if (deckEl) deckEl.classList.add('is-exiting');
  const stamp = cardEl.querySelector(accepted ? '[data-stamp-yes]' : '[data-stamp-no]');
  if (stamp) stamp.style.opacity = '1';
  cardEl.style.transition = 'transform 0.19s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.19s ease';
  cardEl.style.transform = `translate3d(${accepted ? 340 : -340}px, 16px, 0) rotate(${accepted ? 12 : -12}deg)`;
  cardEl.style.opacity = '0';
  setTimeout(() => {
    swipeAnimLock = false;
    if (isTutorialSwipe) {
      tutorialSwipeNote = accepted
        ? 'Genau so – ein Ja zählt nur, wenn die anderen auch mitziehen.'
        : 'Genau so – ein Nein bleibt immer geheim, ohne jede Erklärung.';
      tutorialStep = 3;
      render();
    } else {
      answerSwipeCard(accepted);
    }
  }, 185);
}

let activeDrag = null;

appEl.addEventListener('pointerdown', (e) => {
  if (swipeAnimLock || (view !== 'stage_checkin' && !(view === 'tutorial' && tutorialStep === 2))) return;
  const cardEl = e.target.closest('[data-swipe-card]');
  if (!cardEl) return;
  activeDrag = {
    cardEl,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    dx: 0,
    dy: 0,
    axis: null, // 'x' | 'y' locked after 8px deadzone so vertical scrolling never fights swiping!
    yesStamp: cardEl.querySelector('[data-stamp-yes]'),
    noStamp: cardEl.querySelector('[data-stamp-no]'),
  };
  cardEl.style.transition = 'none';
  try { cardEl.setPointerCapture(e.pointerId); } catch {}
});

window.addEventListener('pointermove', (e) => {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  const dx = e.clientX - activeDrag.startX;
  const dy = e.clientY - activeDrag.startY;
  if (!activeDrag.axis) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    activeDrag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  }
  if (activeDrag.axis === 'y') return;
  activeDrag.dx = dx;
  activeDrag.dy = dy;
  activeDrag.cardEl.style.transform = `translate3d(${dx}px, ${dy * 0.16}px, 0) rotate(${dx * 0.045}deg)`;
  const ratio = Math.min(1, Math.abs(dx) / 84);
  if (activeDrag.yesStamp) activeDrag.yesStamp.style.opacity = dx > 14 ? String(ratio) : '0';
  if (activeDrag.noStamp) activeDrag.noStamp.style.opacity = dx < -14 ? String(ratio) : '0';
});

function snapBackDrag(drag) {
  drag.cardEl.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
  drag.cardEl.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
  if (drag.yesStamp) drag.yesStamp.style.opacity = '0';
  if (drag.noStamp) drag.noStamp.style.opacity = '0';
}

function endSwipeDrag(e) {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  const drag = activeDrag;
  activeDrag = null;
  if (drag.axis === 'x' && Math.abs(drag.dx) >= 78) {
    triggerAnimatedSwipe(drag.dx > 0);
  } else {
    snapBackDrag(drag);
  }
}

function cancelSwipeDrag(e) {
  if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
  const drag = activeDrag;
  activeDrag = null;
  snapBackDrag(drag);
}

window.addEventListener('pointerup', endSwipeDrag);
window.addEventListener('pointercancel', cancelSwipeDrag);

// ---------------------------------------------------------------------------
// Main Render & Event Delegation
// ---------------------------------------------------------------------------
function render() {
  const activeStage = (view === 'stage_preview' || view === 'stage_checkin' || view === 'stage_checkin_stay' || view === 'stage_checkin_veto') && checkinFlow
    ? checkinFlow.targetStage
    : state?.stage || 1;
  document.body.dataset.stage = String(activeStage);
  syncWakeLock(view === 'play');

  let html = '';
  switch (view) {
    case 'welcome': html = renderWelcome(); break;
    case 'tutorial': html = renderTutorial(); break;
    case 'setup': html = renderSetup(); break;
    case 'stage_preview': html = renderStagePreview(); break;
    case 'shield': html = renderShield(); break;
    case 'base_checkin': html = renderBaseCheckin(); break;
    case 'kinks_checkin': html = renderKinksCheckin(); break;
    case 'stage_checkin': html = renderStageCheckin(); break;
    case 'stage_checkin_stay': html = renderStageCheckinStay(); break;
    case 'stage_checkin_veto': html = renderStageCheckinVeto(); break;
    case 'mixing': html = renderMixing(); break;
    case 'checkin_result': html = renderCheckinResult(); break;
    case 'play': html = renderPlay(); break;
    case 'stage_end': html = renderStageEnd(); break;
    case 'hands_free': html = renderHandsFree(); break;
    default: html = renderWelcome();
  }
  appEl.innerHTML = html;
}

appEl.addEventListener('input', (e) => {
  const input = e.target.closest('[data-input-player]');
  if (!input) return;
  setupDraft[Number(input.dataset.inputPlayer)].name = input.value;
  const btn = appEl.querySelector('[data-action="finish-setup"]');
  if (btn) btn.disabled = !setupDraft.every((p) => p.name.trim().length > 0);
});

appEl.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  if (action === 'close-menu-backdrop' && e.target !== el) return;

  switch (action) {
    case 'start-abend':
      if (!tutorialSeen) {
        tutorialStep = 0;
        tutorialSwipeNote = '';
        view = 'tutorial';
      } else {
        view = 'setup';
      }
      render();
      break;
    case 'open-tutorial':
      tutorialStep = 0;
      tutorialSwipeNote = '';
      view = 'tutorial';
      render();
      break;
    case 'tutorial-next':
      tutorialStep = Math.min(3, tutorialStep + 1);
      render();
      break;
    case 'tutorial-swipe-yes':
      triggerAnimatedSwipe(true);
      break;
    case 'tutorial-swipe-no':
      triggerAnimatedSwipe(false);
      break;
    case 'skip-tutorial':
    case 'finish-tutorial':
      tutorialSeen = true;
      view = 'setup';
      render();
      break;
    case 'go-setup': view = 'setup'; render(); break;
    case 'go-welcome': view = 'welcome'; render(); break;

    case 'quick-demo': {
      state = createInitialState(createPlayersFromInput([
        { name: 'Janina', pronoun: 'f' },
        { name: 'Tom', pronoun: 'm' },
        { name: 'Lisa', pronoun: 'f' },
        { name: 'Ben', pronoun: 'm' },
      ]));
      startBaseCheckin();
      break;
    }

    case 'set-pronoun':
      setupDraft[Number(el.dataset.idx)].pronoun = el.dataset.val;
      render();
      break;

    case 'set-reunion':
      setupReunion = el.dataset.val === 'true';
      render();
      break;

    case 'finish-setup':
      if (!setupDraft.every((p) => p.name.trim().length > 0)) return;
      state = createInitialState(createPlayersFromInput(setupDraft), { reunion: setupReunion });
      startBaseCheckin();
      break;

    case 'begin-private-cards':
      view = 'shield';
      render();
      break;

    case 'cancel-preview':
      checkinFlow = null;
      view = getCurrentCard(state) ? 'play' : 'stage_end';
      render();
      break;

    case 'open-checkin': openCurrentCheckinPlayer(); break;

    case 'base-pick':
      checkinFlow.draft.contacts[el.dataset.target] = el.dataset.val;
      render();
      break;

    case 'start-kinks-pause':
      startKinksCheckin({ advancePauseCard: true });
      break;

    case 'open-kinks-only':
      startKinksCheckin({ advancePauseCard: false });
      break;

    case 'swipe-yes':
      triggerAnimatedSwipe(true);
      break;

    case 'swipe-no':
      triggerAnimatedSwipe(false);
      break;

    case 'swipe-undo':
      undoLastSwipe();
      break;

    case 'toggle-partner-veto':
      if (checkinFlow?.draft?.partnerAllowed) {
        const key = el.dataset.key;
        checkinFlow.draft.partnerAllowed[key] = checkinFlow.draft.partnerAllowed[key] === false;
        render();
      }
      break;

    case 'toggle-kink':
      if (checkinFlow?.draft?.kinks) {
        checkinFlow.draft.kinks[el.dataset.key] = !checkinFlow.draft.kinks[el.dataset.key];
        render();
      }
      break;

    case 'submit-checkin': submitCurrentCheckinPlayer(); break;

    case 'enter-play':
      view = getCurrentCard(state) ? 'play' : 'stage_end';
      persist();
      render();
      break;

    case 'pick-risk':
      riskChoice = el.dataset.choice;
      render();
      break;

    case 'next-card': {
      stopTimer();
      riskChoice = null;
      const next = advanceCard(state, { completed: true });
      view = next ? 'play' : 'stage_end';
      persist();
      render();
      break;
    }

    case 'take-risk-stake': {
      stopTimer();
      riskChoice = null;
      const next = advanceCard(state, { completed: true, tookRiskStake: true });
      view = next ? 'play' : 'stage_end';
      persist();
      render();
      break;
    }

    case 'skip-card': {
      stopTimer();
      riskChoice = null;
      const next = advanceCard(state, { completed: false });
      view = next ? 'play' : 'stage_end';
      persist();
      render();
      break;
    }

    case 'toggle-softer':
      state.usingSofter = !state.usingSofter;
      render();
      break;

    case 'timer-toggle': toggleTimer(); break;
    case 'timer-reset': resetTimer(); break;

    case 'toggle-sound':
      state.soundEnabled = !state.soundEnabled;
      persist();
      render();
      break;

    case 'open-menu': menuOpen = true; render(); break;
    case 'close-menu':
    case 'close-menu-backdrop': menuOpen = false; render(); break;

    case 'set-clothing':
      setAllClothingLevel(state, Number(el.dataset.level));
      persist();
      render();
      break;

    case 'start-next-checkin':
      startStageCheckin(Number(el.dataset.stage), { skipPreview: false });
      break;

    case 'start-next-checkin-direct':
      // Stage End screen already displayed the full stageMeta.intro preview!
      startStageCheckin(Number(el.dataset.stage), { skipPreview: true });
      break;

    case 'recheck-kinks':
      startStageCheckin(Number(el.dataset.stage), { forceKinks: true, skipPreview: true });
      break;

    case 'replay-stage':
      menuOpen = false;
      riskChoice = null;
      state.queue = buildStageQueue(state, state.stage, { unseenOnly: true });
      state.cardIndex = 0;
      state.usingSofter = false;
      view = 'play';
      persist();
      render();
      break;

    case 'step-down':
      menuOpen = false;
      riskChoice = null;
      stepDownStage(state);
      view = 'play';
      persist();
      render();
      break;

    case 'open-hands-free':
      menuOpen = false;
      view = 'hands_free';
      persist();
      render();
      break;

    case 'reset-game': clearSession(); break;
  }
});

tryRestore();
render();
