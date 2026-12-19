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
    [1.1, 1.15],
    [1.1, 4.85],
    [4.85, 1.15],
    [4.85, 4.85],
  ];

  const STACK_OFFSETS = {
    1: [[0, 0]],
    2: [[-1.0, -0.4], [1.0, 0.4]],
    3: [[-1.0, -0.6], [1.0, -0.6], [0, 0.75]],
    4: [[-1.0, -0.75], [1.0, -0.75], [-1.0, 0.75], [1.0, 0.75]],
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

  // Distortion-free isometric X-cross projection (rotated 32° so Red=TL, Green=TR, Yellow=BL, Blue=BR)
  const ISO_RAD = (32 * Math.PI) / 180;
  const ISO = {
    cx: 50,
    cy: 52,
    scaleX: 5.35,
    aspect: 1.45, // matches .ludo-board width / height so pixels stay isotropic
    tiltY: 0.58,
    cos: Math.cos(ISO_RAD),
    sin: Math.sin(ISO_RAD),
  };

  function projectIso(gridC, gridR, z = 0) {
    const u = gridC - 7.5;
    const v = gridR - 7.5;
    const rx = u * ISO.cos - v * ISO.sin;
    const ry = u * ISO.sin + v * ISO.cos;
    const leftPct = ISO.cx + rx * ISO.scaleX;
    const topPct = ISO.cy + (ry * ISO.tiltY - z) * ISO.scaleX * ISO.aspect;
    return { leftPct, topPct };
  }

  function getTokenScreenPosition(token, stackIndex = 0, stackCount = 1) {
    let gridR, gridC;
    let elevation = 0.36;

    if (token.progress === -1) {
      const [baseR, baseC] = PLAYER_META[token.color].baseOffset;
      const [offR, offC] = YARD_OFFSETS[token.index];
      gridR = baseR + offR;
      gridC = baseC + offC;
      elevation = 0.14;
    } else if (token.progress === 56) {
      [gridR, gridC] = FINISH_CENTERS[token.color];
      elevation = 0.58;
    } else if (token.progress >= 51) {
      const [r, c] = HOME_STRETCH[token.color][token.progress - 51];
      gridR = r + 0.5;
      gridC = c + 0.5;
      elevation = 0.4;
    } else {
      const idx = getTrackIndex(token.color, token.progress);
      const [r, c] = MAIN_TRACK[idx];
      gridR = r + 0.5;
      gridC = c + 0.5;
      elevation = 0.36;
    }

    let { leftPct, topPct } = projectIso(gridC, gridR, elevation);
    let scale = 1;

    if (stackCount > 1 && token.progress !== -1) {
      const clampedCount = Math.min(stackCount, 4);
      const offsets = STACK_OFFSETS[clampedCount];
      const [dx, dy] = offsets[stackIndex % clampedCount];
      leftPct += dx;
      topPct += dy * 0.7;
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
    projectIso,
    ISO,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LudoBoard = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
