/**
 * Classic 15x15 Ludo board geometry and coordinate mapping.
 * Works both in browser (window.LudoBoard) and Node.js (module.exports).
 */
(function (root) {
  'use strict';

  const PLAYER_ORDER = ['yellow', 'red', 'green', 'blue'];

  const PLAYER_META = {
    yellow: {
      name: 'You (Yellow)',
      shortName: 'You',
      turnLabel: 'Your Turn – Yellow',
      isHuman: true,
      startIndex: 39,
      baseOffset: [9, 0],
    },
    red: {
      name: 'Ruby (Red)',
      shortName: 'Ruby',
      turnLabel: "Ruby's Turn",
      isHuman: false,
      startIndex: 0,
      baseOffset: [0, 0],
    },
    green: {
      name: 'Clover (Green)',
      shortName: 'Clover',
      turnLabel: "Clover's Turn",
      isHuman: false,
      startIndex: 13,
      baseOffset: [0, 9],
    },
    blue: {
      name: 'Azure (Blue)',
      shortName: 'Azure',
      turnLabel: "Azure's Turn",
      isHuman: false,
      startIndex: 26,
      baseOffset: [9, 9],
    },
  };

  // 52-cell outer track in clockwise order starting at Red's start (6, 1)
  const MAIN_TRACK = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],              // 0..4 (Red arm top)
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],      // 5..10 (Top arm left)
    [0, 7],                                              // 11 (Top middle)
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],      // 12..17 (13 = Green start)
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 18..23 (Right arm top)
    [7, 14],                                             // 24 (Right middle)
    [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], // 25..30 (26 = Blue start)
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 31..36 (Bottom arm right)
    [14, 7],                                             // 37 (Bottom middle)
    [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], // 38..43 (39 = Yellow start)
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],      // 44..49 (Left arm bottom)
    [7, 0],                                              // 50 (Left middle)
    [6, 0],                                              // 51 (Before Red start)
  ];

  const STAR_INDICES = new Set([8, 21, 34, 47]);
  const START_INDICES = new Set([0, 13, 26, 39]);
  const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

  const HOME_STRETCH = {
    red:    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    green:  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    blue:   [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  };

  const FINISH_CENTERS = {
    red:    [7.5, 6.55],
    green:  [6.55, 7.5],
    blue:   [7.5, 8.45],
    yellow: [8.45, 7.5],
  };

  const YARD_OFFSETS = [
    [1.838, 1.838],
    [1.838, 4.162],
    [4.162, 1.838],
    [4.162, 4.162],
  ];

  const STACK_OFFSETS = {
    1: [[0, 0]],
    2: [[-1.1, -0.5], [1.1, 0.5]],
    3: [[-1.1, -0.8], [1.1, -0.8], [0, 1.0]],
    4: [[-1.1, -1.0], [1.1, -1.0], [-1.1, 1.0], [1.1, 1.0]],
  };

  function getTrackIndex(color, progress) {
    if (progress < 0 || progress > 50) return -1;
    return (PLAYER_META[color].startIndex + progress) % 52;
  }

  function isCellSafe(trackIndex) {
    return SAFE_TRACK_INDICES.has(trackIndex);
  }

  function getTokenCellKey(token) {
    if (token.progress === -1) return `base-${token.color}-${token.index}`;
    if (token.progress === 56) return `finish-${token.color}`;
    if (token.progress >= 51) return `stretch-${token.color}-${token.progress}`;
    return `track-${getTrackIndex(token.color, token.progress)}`;
  }

  function getTokenScreenPosition(token, stackIndex = 0, stackCount = 1) {
    let gridR, gridC;

    if (token.progress === -1) {
      const [baseR, baseC] = PLAYER_META[token.color].baseOffset;
      const [offR, offC] = YARD_OFFSETS[token.index];
      gridR = baseR + offR;
      gridC = baseC + offC;
    } else if (token.progress === 56) {
      [gridR, gridC] = FINISH_CENTERS[token.color];
    } else if (token.progress >= 51) {
      const [r, c] = HOME_STRETCH[token.color][token.progress - 51];
      gridR = r + 0.5;
      gridC = c + 0.5;
    } else {
      const idx = getTrackIndex(token.color, token.progress);
      const [r, c] = MAIN_TRACK[idx];
      gridR = r + 0.5;
      gridC = c + 0.5;
    }

    let leftPct = (gridC / 15) * 100;
    let topPct = (gridR / 15) * 100;
    let scale = 1;

    if (stackCount > 1 && token.progress !== -1) {
      const clampedCount = Math.min(stackCount, 4);
      const offsets = STACK_OFFSETS[clampedCount];
      const [dx, dy] = offsets[stackIndex % clampedCount];
      leftPct += dx;
      topPct += dy;
      scale = stackCount === 2 ? 0.84 : 0.74;
    }

    return { leftPct, topPct, scale };
  }

  const api = {
    PLAYER_ORDER,
    PLAYER_META,
    MAIN_TRACK,
    STAR_INDICES,
    START_INDICES,
    SAFE_TRACK_INDICES,
    HOME_STRETCH,
    FINISH_CENTERS,
    getTrackIndex,
    isCellSafe,
    getTokenCellKey,
    getTokenScreenPosition,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LudoBoard = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
