/**
 * LUDO MASTER — Main Game Controller.
 * Manages initialization, timer cancellation, countdown, sequential turns, and input guards.
 */
(function (root) {
  'use strict';

  const Board = root.LudoBoard;
  const Sound = root.LudoSound;
  const AI = root.LudoAI;
  const { GAME_STATES, LudoEngine } = root.LudoEngineModule;
  const LudoRenderer = root.LudoRenderer;

  const TIMING = {
    COUNTDOWN_STEP_MS: 1000,
    COUNTDOWN_GO_MS: 750,
    BOT_THINK_MS: 1650,
    DICE_FRAMES: 8,
    DICE_FRAME_MS: 85, // ~680ms dice roll animation
    BOT_POST_ROLL_MS: 380,
    STEP_HOP_MS: 160,
    STEP_GAP_MS: 30,
    BOT_MIN_MOVE_MS: 750,
    BOT_POST_TURN_MS: 450,
    NO_MOVES_PAUSE_MS: 1000,
  };

  let engine = null;
  let renderer = null;
  let matchId = 0;
  let initialized = false;
  let rollInFlight = false;
  const activeTimers = new Set();

  function clearAllTimers() {
    for (const id of activeTimers) {
      clearTimeout(id);
    }
    activeTimers.clear();
  }

  function wait(ms, expectedMatchId) {
    return new Promise((resolve) => {
      const id = setTimeout(() => {
        activeTimers.delete(id);
        resolve(expectedMatchId === matchId);
      }, ms);
      activeTimers.add(id);
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;

    try {
      engine = new LudoEngine();
      renderer = new LudoRenderer();

      renderer.renderBoardGrid();
      bindEvents();
      startFreshMatch().catch((err) => renderer.showError(err));
    } catch (err) {
      if (renderer) {
        renderer.showError(err);
      } else {
        const errEl = document.getElementById('error-banner');
        if (errEl) {
          errEl.textContent = `Startup Error: ${err?.message || err}`;
          errEl.classList.remove('hidden');
        }
      }
    }
  }

  function actorName(color) {
    return color === 'yellow' ? 'Yellow' : Board.PLAYER_META[color].shortName;
  }

  function bindEvents() {
    const btnRestart = document.getElementById('btn-restart');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnSound = document.getElementById('btn-sound');
    const diceBtn = renderer.diceBtnEl;

    if (btnRestart) {
      btnRestart.addEventListener('click', () => {
        Sound.playClick();
        startFreshMatch().catch((err) => renderer.showError(err));
      });
    }

    if (btnPlayAgain) {
      btnPlayAgain.addEventListener('click', () => {
        Sound.playClick();
        startFreshMatch().catch((err) => renderer.showError(err));
      });
    }

    if (btnSound) {
      btnSound.addEventListener('click', () => {
        const muted = Sound.toggleMute();
        if (renderer.soundIconEl) {
          renderer.soundIconEl.textContent = muted ? '🔇' : '🔊';
        }
        if (!muted) Sound.playClick();
      });
    }

    diceBtn.addEventListener('click', () => {
      if (rollInFlight || engine.state !== GAME_STATES.WAITING_FOR_DICE) return;
      const color = engine.getCurrentColor();
      if (!Board.PLAYER_META[color].isHuman) return;
      handleDiceRoll(matchId).catch((err) => renderer.showError(err));
    });
  }

  async function startFreshMatch() {
    matchId += 1;
    const currentMatch = matchId;
    rollInFlight = false;
    clearAllTimers();

    engine.reset();
    engine.setState(GAME_STATES.COUNTDOWN);

    renderer.hideVictory();
    renderer.hideToast();
    renderer.setThinkingState(null, false);
    renderer.setDiceRolling(false);
    renderer.clearDiceEffects();
    renderer.setDiceEnabled(false);
    renderer.setDiceFace(1);
    renderer.setDiceQuadrant('yellow');
    renderer.setDiceText('Get ready...', 'Starting Match');

    renderer.mountTokens(engine.tokens, (tokenId) => onTokenClick(tokenId, currentMatch));
    renderer.updateTokenPositions(engine.tokens);
    renderer.updateMovableHighlights(engine.validTokenIds);
    renderer.updateHUD(engine);

    const steps = ['3', '2', '1', 'GO!'];
    for (const label of steps) {
      if (currentMatch !== matchId) return;
      const isGo = label === 'GO!';
      renderer.showCountdownStep(label);
      Sound.playCountdownTick(isGo);

      const ok = await wait(isGo ? TIMING.COUNTDOWN_GO_MS : TIMING.COUNTDOWN_STEP_MS, currentMatch);
      if (!ok) return;
    }

    renderer.hideCountdown();
    await beginTurn(currentMatch);
  }

  async function beginTurn(activeMatchId) {
    if (activeMatchId !== matchId || engine.state === GAME_STATES.GAME_OVER) return;

    const color = engine.getCurrentColor();
    const meta = Board.PLAYER_META[color];
    const name = actorName(color);

    engine.validTokenIds.clear();
    renderer.updateMovableHighlights(engine.validTokenIds);
    renderer.updateHUD(engine);
    renderer.setDiceQuadrant(color);

    if (meta.isHuman) {
      rollInFlight = false;
      engine.setState(GAME_STATES.WAITING_FOR_DICE);
      renderer.clearDiceEffects();
      renderer.setThinkingState(null, false);
      renderer.setDiceEnabled(true);
      renderer.setDiceText(`${name} — tap the dice`, meta.turnLabel);
    } else {
      rollInFlight = false;
      engine.setState(GAME_STATES.BOT_THINKING);
      renderer.clearDiceEffects();
      renderer.setDiceEnabled(false);
      renderer.setThinkingState(color, true);
      renderer.setDiceText(`${name} — thinking...`, meta.turnLabel);

      const ok = await wait(TIMING.BOT_THINK_MS, activeMatchId);
      if (!ok || engine.state !== GAME_STATES.BOT_THINKING) return;
      if (engine.getCurrentColor() !== color) return;

      renderer.setThinkingState(color, false);
      await handleDiceRoll(activeMatchId);
    }
  }

  async function handleDiceRoll(activeMatchId) {
    if (activeMatchId !== matchId || rollInFlight) return;
    if (
      engine.state !== GAME_STATES.WAITING_FOR_DICE &&
      engine.state !== GAME_STATES.BOT_THINKING
    ) {
      return;
    }

    // Lock synchronously before any async step to prevent dice-spam cheating
    rollInFlight = true;
    engine.setState(GAME_STATES.DICE_ANIMATING);
    renderer.setDiceEnabled(false);

    // Generate fair unbiased result BEFORE animation (animation is purely visual)
    const roll = engine.generateDiceRoll();

    renderer.setDiceRolling(true);
    Sound.playDiceRoll();

    const color = engine.getCurrentColor();
    const meta = Board.PLAYER_META[color];
    const name = actorName(color);
    renderer.setDiceText(`${name} rolling...`, meta.turnLabel);

    for (let i = 0; i < TIMING.DICE_FRAMES; i++) {
      const ok = await wait(TIMING.DICE_FRAME_MS, activeMatchId);
      if (!ok) return;
    }

    renderer.setDiceRolling(false);
    renderer.setDiceFace(roll);
    renderer.triggerDiceLand(roll === 6);
    Sound.playDiceLand(roll === 6);

    const validMoves = engine.getValidMoves(color, roll);

    if (roll === 6 && meta.isHuman) {
      renderer.showToast('🎲 Yellow rolled 6 — roll again!');
    }

    if (validMoves.length === 0) {
      engine.setState(GAME_STATES.TOKEN_MOVING);
      renderer.setDiceText(`${name} rolled ${roll} — no moves`, meta.turnLabel);
      renderer.showToast(`${name} rolled ${roll} (no moves)`);

      if (!(await wait(TIMING.NO_MOVES_PAUSE_MS, activeMatchId))) return;

      if (!meta.isHuman) {
        renderer.setDiceText(`${name} finished turn`, meta.turnLabel);
        if (!(await wait(TIMING.BOT_POST_TURN_MS, activeMatchId))) return;
      }

      engine.advanceTurn(false);
      await beginTurn(activeMatchId);
      return;
    }

    engine.setState(GAME_STATES.WAITING_FOR_TOKEN);

    if (meta.isHuman) {
      engine.validTokenIds = new Set(validMoves.map((t) => t.id));
      renderer.updateMovableHighlights(engine.validTokenIds);
      renderer.setDiceText(`${name} rolled ${roll} — tap a glowing pawn`, meta.turnLabel);
    } else {
      renderer.setDiceText(
        roll === 6 ? `${name} rolled 6 — roll again` : `${name} rolled ${roll}`,
        meta.turnLabel
      );
      if (!(await wait(TIMING.BOT_POST_ROLL_MS, activeMatchId))) return;
      if (engine.state !== GAME_STATES.WAITING_FOR_TOKEN) return;

      const chosen = AI.chooseBotMove(color, roll, validMoves, engine.tokens);
      if (chosen) {
        await executeTokenMove(chosen.id, roll, activeMatchId);
      }
    }
  }

  function onTokenClick(tokenId, activeMatchId) {
    if (activeMatchId !== matchId) return;
    if (engine.state !== GAME_STATES.WAITING_FOR_TOKEN) return;

    const color = engine.getCurrentColor();
    if (!Board.PLAYER_META[color].isHuman) return;
    if (!engine.validTokenIds.has(tokenId)) return;

    executeTokenMove(tokenId, engine.diceResult, activeMatchId).catch((err) => renderer.showError(err));
  }

  async function executeTokenMove(tokenId, roll, activeMatchId) {
    if (activeMatchId !== matchId) return;

    const token = engine.getToken(tokenId);
    if (!token) return;

    engine.setState(GAME_STATES.TOKEN_MOVING);
    engine.validTokenIds.clear();
    renderer.updateMovableHighlights(engine.validTokenIds);

    const meta = Board.PLAYER_META[token.color];
    const moveStart = performance.now();

    if (!meta.isHuman) {
      renderer.setDiceText(`${meta.shortName} is moving...`, meta.turnLabel);
    }

    if (token.progress === -1) {
      engine.stepToken(tokenId);
      Sound.playStep();
      renderer.setTokenHopping(tokenId, true);
      renderer.updateTokenPositions(engine.tokens);
      if (!(await wait(260, activeMatchId))) return;
      renderer.setTokenHopping(tokenId, false);
    } else {
      for (let step = 0; step < roll; step++) {
        engine.stepToken(tokenId);
        Sound.playStep();
        renderer.setTokenHopping(tokenId, true);
        renderer.updateTokenPositions(engine.tokens);
        if (!(await wait(TIMING.STEP_HOP_MS, activeMatchId))) return;
        renderer.setTokenHopping(tokenId, false);
        if (!(await wait(TIMING.STEP_GAP_MS, activeMatchId))) return;
      }
    }

    if (!meta.isHuman) {
      const elapsed = performance.now() - moveStart;
      if (elapsed < TIMING.BOT_MIN_MOVE_MS) {
        if (!(await wait(TIMING.BOT_MIN_MOVE_MS - elapsed, activeMatchId))) return;
      }
    }

    const { reachedFinish, capturedTokens, isWin, bonusTurn } = engine.resolveLanding(tokenId, roll);

    if (reachedFinish) {
      Sound.playHomeReached();
      renderer.triggerFinishSparkle(token.color);
      renderer.showToast(`⭐ ${meta.shortName} got a token home!`);
    }

    if (capturedTokens.length > 0) {
      Sound.playCapture();
      for (const victim of capturedTokens) {
        renderer.triggerCapturePop(victim.id);
      }
      renderer.updateTokenPositions(engine.tokens);
      const victimNames = [...new Set(capturedTokens.map((v) => Board.PLAYER_META[v.color].shortName))].join(' & ');
      renderer.showToast(`⚔️ ${meta.shortName} captured ${victimNames}!`);
      if (!(await wait(350, activeMatchId))) return;
    }

    renderer.updateHUD(engine);

    if (isWin) {
      renderer.setDiceEnabled(false);
      renderer.setThinkingState(null, false);
      Sound.playVictory();
      renderer.showVictory(engine.winner, engine.getStandings());
      return;
    }

    if (!meta.isHuman) {
      renderer.setDiceText(
        bonusTurn ? `${actorName(token.color)} rolled 6 — roll again` : `${actorName(token.color)} finished turn`,
        meta.turnLabel
      );
      if (!(await wait(TIMING.BOT_POST_TURN_MS, activeMatchId))) return;
    } else {
      if (bonusTurn) {
        renderer.setDiceText('Yellow rolled 6 — roll again', meta.turnLabel);
      }
      if (!(await wait(220, activeMatchId))) return;
    }

    engine.advanceTurn(bonusTurn);
    await beginTurn(activeMatchId);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
