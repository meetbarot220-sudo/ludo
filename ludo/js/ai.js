/**
 * Intelligent AI Bot decision engine for Ludo Master.
 * Evaluates captures, exact finish, home stretch entry, deployment on 6, safe cells, and threats.
 */
(function (root) {
  'use strict';

  const Board = typeof require !== 'undefined' ? require('./board.js') : root.LudoBoard;

  function trackDistance(fromIdx, toIdx) {
    return (toIdx - fromIdx + 52) % 52;
  }

  function countThreatsAt(trackIdx, botColor, allTokens) {
    if (trackIdx < 0 || Board.isCellSafe(trackIdx)) return 0;

    let threats = 0;
    for (const t of allTokens) {
      if (t.color === botColor) continue;
      if (t.progress < 0 || t.progress > 50) continue;

      const oppIdx = Board.getTrackIndex(t.color, t.progress);
      const dist = trackDistance(oppIdx, trackIdx);
      if (dist >= 1 && dist <= 6 && t.progress + dist <= 50) {
        threats++;
      }
    }
    return threats;
  }

  function chooseBotMove(botColor, diceValue, validTokens, allTokens) {
    if (!validTokens || validTokens.length === 0) return null;
    if (validTokens.length === 1) return validTokens[0];

    const myActiveCount = allTokens.filter(
      (t) => t.color === botColor && t.progress >= 0 && t.progress < 56
    ).length;

    let bestToken = validTokens[0];
    let bestScore = -Infinity;

    for (const token of validTokens) {
      let score = 0;
      const curProgress = token.progress;
      const newProgress = curProgress === -1 ? 0 : curProgress + diceValue;

      if (curProgress === -1) {
        score += myActiveCount === 0 ? 140 : myActiveCount === 1 ? 95 : 65;
      }

      if (newProgress === 56) {
        score += 180;
      }

      if (curProgress <= 50 && newProgress >= 51 && newProgress < 56) {
        score += 110;
      } else if (newProgress >= 51 && newProgress < 56) {
        score += 40 + newProgress * 0.6;
      }

      if (newProgress >= 0 && newProgress <= 50) {
        const destTrackIdx = Board.getTrackIndex(botColor, newProgress);
        const destSafe = Board.isCellSafe(destTrackIdx);

        if (!destSafe) {
          const victims = allTokens.filter(
            (t) =>
              t.color !== botColor &&
              t.progress >= 0 &&
              t.progress <= 50 &&
              Board.getTrackIndex(t.color, t.progress) === destTrackIdx
          );
          if (victims.length > 0) {
            const maxVictimProgress = Math.max(...victims.map((v) => v.progress));
            score += 160 + maxVictimProgress * 1.2 + (victims.length - 1) * 40;
          }
        }

        if (destSafe) {
          score += 55;
        } else {
          score -= countThreatsAt(destTrackIdx, botColor, allTokens) * 48;
        }

        if (curProgress >= 0 && curProgress <= 50) {
          const curTrackIdx = Board.getTrackIndex(botColor, curProgress);
          if (Board.isCellSafe(curTrackIdx) && !destSafe) {
            score -= 18;
          }
          const curThreats = countThreatsAt(curTrackIdx, botColor, allTokens);
          if (curThreats > 0) {
            score += curThreats * 35;
          }
        }

        score += newProgress * 0.85;
      }

      score += Math.random() * 2;

      if (score > bestScore) {
        bestScore = score;
        bestToken = token;
      }
    }

    return bestToken;
  }

  const api = { chooseBotMove };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LudoAI = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
