/**
 * Single-source-of-truth Ludo Game Engine.
 * Pure state and rules logic, completely decoupled from DOM rendering.
 */
(function (root) {
  'use strict';

  const Board = typeof require !== 'undefined' ? require('./board.js') : root.LudoBoard;

  const GAME_STATES = {
    INITIALIZING: 'INITIALIZING',
    COUNTDOWN: 'COUNTDOWN',
    WAITING_FOR_DICE: 'WAITING_FOR_DICE',
    DICE_ANIMATING: 'DICE_ANIMATING',
    WAITING_FOR_TOKEN: 'WAITING_FOR_TOKEN',
    TOKEN_MOVING: 'TOKEN_MOVING',
    BOT_THINKING: 'BOT_THINKING',
    GAME_OVER: 'GAME_OVER',
  };

  class LudoEngine {
    constructor() {
      this.state = GAME_STATES.INITIALIZING;
      this.tokens = [];
      this.currentPlayerIndex = 0;
      this.diceResult = null;
      this.validTokenIds = new Set();
      this.winner = null;
      this.turnCount = 0;
      this.reset();
    }

    reset() {
      this.state = GAME_STATES.INITIALIZING;
      this.tokens = [];
      for (const color of Board.PLAYER_ORDER) {
        for (let i = 0; i < 4; i++) {
          this.tokens.push({
            id: `${color}-${i}`,
            color,
            index: i,
            progress: -1, // -1 = home base, 0..50 = main track, 51..55 = home stretch, 56 = finish
          });
        }
      }
      this.currentPlayerIndex = 0; // Yellow (Human) always starts
      this.diceResult = null;
      this.validTokenIds = new Set();
      this.winner = null;
      this.turnCount = 0;
    }

    setState(nextState) {
      this.state = nextState;
    }

    getCurrentColor() {
      return Board.PLAYER_ORDER[this.currentPlayerIndex];
    }

    getToken(tokenId) {
      return this.tokens.find((t) => t.id === tokenId) || null;
    }

    getFinishedCount(color) {
      return this.tokens.filter((t) => t.color === color && t.progress === 56).length;
    }

    getValidMoves(color, roll) {
      if (roll < 1 || roll > 6) return [];
      return this.tokens.filter((t) => {
        if (t.color !== color) return false;
        if (t.progress === 56) return false;
        if (t.progress === -1) return roll === 6;
        return t.progress + roll <= 56;
      });
    }

    /**
     * Generates an unbiased random integer from 1 to 6 using crypto.getRandomValues
     * with rejection sampling (exact 1/6 probability for every face, identical for all players).
     */
    generateDiceRoll() {
      const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
      if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
        const buf = new Uint32Array(1);
        const maxValid = 4294967292; // Math.floor(0x100000000 / 6) * 6
        let rand;
        do {
          cryptoObj.getRandomValues(buf);
          rand = buf[0];
        } while (rand >= maxValid);
        this.diceResult = (rand % 6) + 1;
        return this.diceResult;
      }

      this.diceResult = Math.floor(Math.random() * 6) + 1;
      return this.diceResult;
    }

    stepToken(tokenId) {
      const token = this.getToken(tokenId);
      if (!token) return -1;
      if (token.progress === -1) {
        token.progress = 0;
      } else if (token.progress < 56) {
        token.progress += 1;
      }
      return token.progress;
    }

    resolveLanding(tokenId, roll) {
      const token = this.getToken(tokenId);
      if (!token) {
        return { reachedFinish: false, capturedTokens: [], isWin: false, bonusTurn: false };
      }

      const reachedFinish = token.progress === 56;
      const capturedTokens = [];

      if (token.progress >= 0 && token.progress <= 50) {
        const trackIdx = Board.getTrackIndex(token.color, token.progress);
        if (!Board.isCellSafe(trackIdx)) {
          for (const other of this.tokens) {
            if (
              other.color !== token.color &&
              other.progress >= 0 &&
              other.progress <= 50 &&
              Board.getTrackIndex(other.color, other.progress) === trackIdx
            ) {
              other.progress = -1;
              capturedTokens.push(other);
            }
          }
        }
      }

      const finishedCount = this.getFinishedCount(token.color);
      const isWin = finishedCount === 4;
      if (isWin) {
        this.winner = token.color;
        this.state = GAME_STATES.GAME_OVER;
      }

      const bonusTurn = !isWin && roll === 6;
      return { reachedFinish, capturedTokens, isWin, bonusTurn };
    }

    advanceTurn(bonusTurn) {
      if (this.state === GAME_STATES.GAME_OVER) return;
      this.turnCount += 1;
      this.validTokenIds.clear();
      this.diceResult = null;
      if (!bonusTurn) {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % Board.PLAYER_ORDER.length;
      }
    }

    getStandings() {
      return Board.PLAYER_ORDER.map((color) => {
        const pTokens = this.tokens.filter((t) => t.color === color);
        const finished = pTokens.filter((t) => t.progress === 56).length;
        const totalProg = pTokens.reduce((sum, t) => sum + (t.progress === -1 ? 0 : t.progress), 0);
        return { color, finished, totalProg };
      }).sort((a, b) => b.finished - a.finished || b.totalProg - a.totalProg);
    }
  }

  const api = { GAME_STATES, LudoEngine };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LudoEngineModule = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
