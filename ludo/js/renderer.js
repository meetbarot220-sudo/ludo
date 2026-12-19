/**
 * DOM/SVG Board & HUD Renderer for Ludo Master.
 * Reads state from LudoEngine and updates the visual board, tokens, dice, and HUD.
 */
(function (root) {
  'use strict';

  const Board = root.LudoBoard;

  class LudoRenderer {
    constructor() {
      this.boardEl = document.getElementById('ludo-board');
      this.errorBannerEl = document.getElementById('error-banner');
      this.countdownOverlayEl = document.getElementById('countdown-overlay');
      this.countdownValueEl = document.getElementById('countdown-value');

      this.turnBannerEl = document.getElementById('turn-banner');
      this.turnTextEl = document.getElementById('turn-text');
      this.dicePanelEl = document.getElementById('dice-panel');
      this.diceBtnEl = null;
      this.diceCubeEl = null;
      this.diceStatusEl = document.getElementById('dice-status');
      this.diceHintEl = document.getElementById('dice-hint');
      this.toastEl = document.getElementById('game-toast');

      this.soundIconEl = document.getElementById('sound-icon');
      this.victoryModalEl = document.getElementById('victory-modal');
      this.winnerBadgeEl = document.getElementById('winner-badge');
      this.winnerTitleEl = document.getElementById('winner-title');
      this.winnerSubtitleEl = document.getElementById('winner-subtitle');
      this.victoryStandingsEl = document.getElementById('victory-standings');
      this.confettiCanvas = document.getElementById('confetti-canvas');

      this.tokensLayerEl = null;
      this.tokenElements = new Map();
      this.toastTimer = null;
      this.confettiAnimId = null;
    }

    renderBoardGrid() {
      if (!this.boardEl) {
        throw new Error('Board container #ludo-board not found.');
      }
      this.boardEl.innerHTML = '';

      const trackIndexByCoord = new Map();
      Board.MAIN_TRACK.forEach(([r, c], idx) => {
        trackIndexByCoord.set(`${r},${c}`, idx);
      });

      const homeStretchCoordColor = new Map();
      for (const [color, coords] of Object.entries(Board.HOME_STRETCH)) {
        coords.forEach(([r, c]) => homeStretchCoordColor.set(`${r},${c}`, color));
      }

      const isBaseStart = (r, c) =>
        (r === 0 && c === 0) ||
        (r === 0 && c === 9) ||
        (r === 9 && c === 0) ||
        (r === 9 && c === 9);

      const isInsideBase = (r, c) =>
        (r < 6 && c < 6) ||
        (r < 6 && c >= 9) ||
        (r >= 9 && c < 6) ||
        (r >= 9 && c >= 9);

      const isInsideCenter = (r, c) => r >= 6 && r <= 8 && c >= 6 && c <= 8;

      for (let r = 0; r < 15; r++) {
        for (let c = 0; c < 15; c++) {
          if (isBaseStart(r, c)) {
            const color =
              r === 0 && c === 0 ? 'red' :
              r === 0 && c === 9 ? 'green' :
              r === 9 && c === 0 ? 'yellow' : 'blue';

            const base = document.createElement('div');
            base.className = `home-base ${color}`;
            base.style.gridRow = `${r + 1} / span 6`;
            base.style.gridColumn = `${c + 1} / span 6`;

            const yard = document.createElement('div');
            yard.className = 'home-yard';
            const centerHub = document.createElement('div');
            centerHub.className = 'yard-center-hub';
            yard.appendChild(centerHub);
            for (let i = 0; i < 4; i++) {
              const slot = document.createElement('div');
              slot.className = 'yard-slot';
              yard.appendChild(slot);
            }
            base.appendChild(yard);
            this.boardEl.appendChild(base);
            continue;
          }

          if (r === 6 && c === 6) {
            const center = document.createElement('div');
            center.className = 'center-finish';
            center.style.gridRow = '7 / span 3';
            center.style.gridColumn = '7 / span 3';
            center.innerHTML = `
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="goldGem" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#fff0a8"/>
                    <stop offset="45%" stop-color="#e5b342"/>
                    <stop offset="100%" stop-color="#9e6d18"/>
                  </linearGradient>
                </defs>
                <polygon points="0,0 50,50 0,100" fill="#b8322f" stroke="#1b2b21" stroke-width="1.5"/>
                <polygon points="0,0 100,0 50,50" fill="#238849" stroke="#1b2b21" stroke-width="1.5"/>
                <polygon points="100,0 100,100 50,50" fill="#2567b5" stroke="#1b2b21" stroke-width="1.5"/>
                <polygon points="0,100 50,50 100,100" fill="#c9951c" stroke="#1b2b21" stroke-width="1.5"/>
                <polygon points="50,24 76,50 50,76 24,50" fill="url(#goldGem)" stroke="#fff4c4" stroke-width="1.8"/>
              </svg>
            `;
            this.boardEl.appendChild(center);
            continue;
          }

          if (isInsideBase(r, c) || isInsideCenter(r, c)) {
            continue;
          }

          const cell = document.createElement('div');
          cell.className = 'cell';
          cell.style.gridRow = String(r + 1);
          cell.style.gridColumn = String(c + 1);

          const key = `${r},${c}`;
          const trackIdx = trackIndexByCoord.get(key);

          if (trackIdx !== undefined) {
            if (trackIdx === 0) {
              cell.classList.add('start-red');
              cell.innerHTML = '<span class="cell-icon">➜</span>';
            } else if (trackIdx === 13) {
              cell.classList.add('start-green');
              cell.innerHTML = '<span class="cell-icon" style="transform:rotate(90deg)">➜</span>';
            } else if (trackIdx === 26) {
              cell.classList.add('start-blue');
              cell.innerHTML = '<span class="cell-icon" style="transform:rotate(180deg)">➜</span>';
            } else if (trackIdx === 39) {
              cell.classList.add('start-yellow');
              cell.innerHTML = '<span class="cell-icon" style="transform:rotate(-90deg)">➜</span>';
            } else if (Board.STAR_INDICES.has(trackIdx)) {
              cell.classList.add('safe-star');
              cell.innerHTML = '<span class="cell-icon">★</span>';
            }
          } else if (homeStretchCoordColor.has(key)) {
            cell.classList.add(`home-${homeStretchCoordColor.get(key)}`);
          }

          this.boardEl.appendChild(cell);
        }
      }

      this.tokensLayerEl = document.createElement('div');
      this.tokensLayerEl.className = 'tokens-layer';
      this.tokensLayerEl.id = 'tokens-layer';
      this.boardEl.appendChild(this.tokensLayerEl);

      this._mountBoardDice();
    }

    _mountBoardDice() {
      const pipLayouts = {
        1: [5],
        2: [1, 9],
        3: [1, 5, 9],
        4: [1, 3, 7, 9],
        5: [1, 3, 5, 7, 9],
        6: [1, 3, 4, 6, 7, 9],
      };

      const layer = document.createElement('div');
      layer.className = 'board-dice-layer';

      const btn = document.createElement('button');
      btn.id = 'dice-btn';
      btn.className = 'board-dice-btn';
      btn.setAttribute('aria-label', 'Roll Dice');
      btn.disabled = true;

      const shadow = document.createElement('div');
      shadow.className = 'dice-3d-shadow';

      const scene = document.createElement('div');
      scene.className = 'dice-3d-scene';

      const cube = document.createElement('div');
      cube.id = 'dice-cube';
      cube.className = 'dice-3d-cube show-1';

      for (let face = 1; face <= 6; face++) {
        const faceEl = document.createElement('div');
        faceEl.className = `dice-face face-${face}`;
        const activePips = new Set(pipLayouts[face]);
        for (let pos = 1; pos <= 9; pos++) {
          const cell = document.createElement('span');
          if (activePips.has(pos)) {
            cell.className = 'dice-pip';
          }
          faceEl.appendChild(cell);
        }
        cube.appendChild(faceEl);
      }

      scene.appendChild(cube);
      btn.appendChild(shadow);
      btn.appendChild(scene);
      layer.appendChild(btn);
      this.boardEl.appendChild(layer);

      this.diceBtnEl = btn;
      this.diceCubeEl = cube;
    }

    setDiceQuadrant(color) {
      if (!this.diceBtnEl) return;
      const coords = {
        red:    { left: '20%', top: '20%' },
        green:  { left: '80%', top: '20%' },
        yellow: { left: '20%', top: '80%' },
        blue:   { left: '80%', top: '80%' },
      };
      const pos = coords[color] || coords.yellow;
      this.diceBtnEl.style.left = pos.left;
      this.diceBtnEl.style.top = pos.top;
    }

    mountTokens(tokens, onTokenClick) {
      if (!this.tokensLayerEl) {
        this.renderBoardGrid();
      }
      this.tokenElements.clear();
      this.tokensLayerEl.innerHTML = '';

      for (const token of tokens) {
        const el = document.createElement('div');
        el.className = `token ${token.color}`;
        el.dataset.tokenId = token.id;
        el.innerHTML = `
          <div class="pawn-shadow"></div>
          <svg class="pawn-svg" viewBox="0 0 64 80" aria-hidden="true">
            <defs>
              <radialGradient id="pawnHead-${token.id}" cx="35%" cy="30%" r="65%">
                <stop offset="0%" class="pawn-hi"/>
                <stop offset="55%" class="pawn-mid"/>
                <stop offset="100%" class="pawn-dark"/>
              </radialGradient>
              <linearGradient id="pawnBody-${token.id}" x1="15%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" class="pawn-hi"/>
                <stop offset="45%" class="pawn-mid"/>
                <stop offset="100%" class="pawn-dark"/>
              </linearGradient>
            </defs>
            <ellipse cx="32" cy="67" rx="22" ry="9" class="pawn-base-dark"/>
            <ellipse cx="32" cy="64" rx="21" ry="8" fill="url(#pawnBody-${token.id})" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
            <path d="M18,62 C21,46 24,36 25,28 L39,28 C40,36 43,46 46,62 Z" fill="url(#pawnBody-${token.id})" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
            <ellipse cx="32" cy="29" rx="9" ry="3.2" fill="url(#pawnBody-${token.id})" stroke="rgba(255,255,255,0.4)" stroke-width="1"/>
            <circle cx="32" cy="18" r="12.5" fill="url(#pawnHead-${token.id})" stroke="rgba(255,255,255,0.5)" stroke-width="1.4"/>
            <ellipse cx="27" cy="13" rx="4.2" ry="2.6" transform="rotate(-25 27 13)" fill="rgba(255,255,255,0.72)"/>
          </svg>
        `;
        el.addEventListener('click', () => onTokenClick(token.id));
        this.tokensLayerEl.appendChild(el);
        this.tokenElements.set(token.id, el);
      }
    }

    updateTokenPositions(tokens) {
      const groups = new Map();
      for (const token of tokens) {
        const key = Board.getTokenCellKey(token);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(token);
      }

      for (const group of groups.values()) {
        const count = group.length;
        group.forEach((token, idx) => {
          const { leftPct, topPct, scale } = Board.getTokenScreenPosition(token, idx, count);
          const el = this.tokenElements.get(token.id);
          if (!el) return;
          el.style.left = `${leftPct}%`;
          el.style.top = `${topPct}%`;
          if (!el.classList.contains('hopping')) {
            el.style.transform = `translate(-50%, -58%) scale(${scale})`;
          }
        });
      }
    }

    setTokenHopping(tokenId, hopping) {
      const el = this.tokenElements.get(tokenId);
      if (el) el.classList.toggle('hopping', hopping);
    }

    triggerCapturePop(tokenId) {
      const el = this.tokenElements.get(tokenId);
      if (!el) return;
      el.classList.add('captured');
      setTimeout(() => el.classList.remove('captured'), 360);
    }

    updateMovableHighlights(validTokenIds) {
      for (const [id, el] of this.tokenElements.entries()) {
        el.classList.toggle('movable', validTokenIds.has(id));
      }
    }

    setDiceFace(val) {
      if (!this.diceCubeEl) return;
      this.diceCubeEl.classList.remove('show-1', 'show-2', 'show-3', 'show-4', 'show-5', 'show-6');
      this.diceCubeEl.classList.add(`show-${val}`);
    }

    setDiceRolling(rolling) {
      if (!this.diceCubeEl) return;
      this.diceCubeEl.classList.toggle('rolling', rolling);
      if (rolling) {
        this.diceCubeEl.classList.remove('dice-land', 'dice-six-glow');
      }
    }

    triggerDiceLand(isSix) {
      if (!this.diceCubeEl) return;
      this.diceCubeEl.classList.remove('dice-land');
      void this.diceCubeEl.offsetWidth;
      this.diceCubeEl.classList.add('dice-land');
      this.diceCubeEl.classList.toggle('dice-six-glow', Boolean(isSix));
    }

    clearDiceEffects() {
      if (!this.diceCubeEl) return;
      this.diceCubeEl.classList.remove('rolling', 'dice-land', 'dice-six-glow');
    }

    setDiceEnabled(enabled) {
      if (!this.diceBtnEl) return;
      this.diceBtnEl.disabled = !enabled;
      this.diceBtnEl.classList.toggle('pulse-ready', Boolean(enabled));
    }

    setDiceText(status, hint) {
      if (this.diceStatusEl && status !== undefined) this.diceStatusEl.textContent = status;
      if (this.diceHintEl && hint !== undefined) this.diceHintEl.textContent = hint;
    }

    setThinkingState(activeColor, isThinking) {
      if (this.dicePanelEl) {
        this.dicePanelEl.classList.toggle('thinking', Boolean(isThinking));
      }
      for (const color of Board.PLAYER_ORDER) {
        const card = document.getElementById(`card-${color}`);
        if (card) {
          card.classList.toggle('thinking', Boolean(isThinking && color === activeColor));
        }
      }
    }

    updateHUD(engine) {
      const currentColor = engine.getCurrentColor();
      const meta = Board.PLAYER_META[currentColor];
      const isGameOver = engine.state === 'GAME_OVER';

      this.turnBannerEl.className = `turn-banner ${currentColor}`;
      this.turnTextEl.textContent = meta.turnLabel;

      for (const color of Board.PLAYER_ORDER) {
        const card = document.getElementById(`card-${color}`);
        const progEl = document.getElementById(`progress-${color}`);
        const pipsEl = document.getElementById(`pips-${color}`);

        if (card) {
          card.classList.toggle('active-turn', color === currentColor && !isGameOver);
        }

        const finished = engine.getFinishedCount(color);
        if (progEl) progEl.textContent = `${finished}/4`;
        if (pipsEl) {
          pipsEl.innerHTML = Array.from({ length: 4 }, (_, i) =>
            `<span class="token-pip ${i < finished ? 'done' : ''}"></span>`
          ).join('');
        }
      }
    }

    showCountdownStep(label) {
      const isGo = label === 'GO!';
      this.countdownOverlayEl.classList.remove('hidden');
      this.countdownValueEl.textContent = label;
      this.countdownValueEl.classList.toggle('go', isGo);
      this.countdownValueEl.classList.remove('pop');
      void this.countdownValueEl.offsetWidth;
      this.countdownValueEl.classList.add('pop');
    }

    hideCountdown() {
      this.countdownOverlayEl.classList.add('hidden');
    }

    showToast(message) {
      this.toastEl.textContent = message;
      this.toastEl.classList.add('visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove('visible');
      }, 2100);
    }

    hideToast() {
      clearTimeout(this.toastTimer);
      this.toastEl.classList.remove('visible');
    }

    showError(err) {
      console.error('Ludo Master error:', err);
      if (this.errorBannerEl) {
        this.errorBannerEl.textContent = `Game Error: ${err?.message || err}`;
        this.errorBannerEl.classList.remove('hidden');
      }
    }

    showVictory(winnerColor, standings) {
      const meta = Board.PLAYER_META[winnerColor];
      this.winnerBadgeEl.className = `winner-badge ${winnerColor}`;
      this.winnerBadgeEl.textContent = `${meta.name.toUpperCase()} WINS!`;
      this.winnerTitleEl.textContent = meta.isHuman ? 'Victory! You are Ludo Master!' : `${meta.name} Wins!`;
      this.winnerSubtitleEl.textContent = meta.isHuman
        ? 'You guided all 4 Yellow tokens safely home.'
        : 'Better luck next match — try another round!';

      const colorHex = {
        yellow: '#f4b400',
        red: '#e53935',
        green: '#2e9e4b',
        blue: '#1e88e5',
      };

      this.victoryStandingsEl.innerHTML = standings
        .map(
          (s, idx) => `
          <div class="standing-row">
            <div class="standing-left">
              <span>#${idx + 1}</span>
              <span class="standing-dot" style="background:${colorHex[s.color]}"></span>
              <span>${Board.PLAYER_META[s.color].name}</span>
            </div>
            <span>${s.finished}/4 Home</span>
          </div>
        `
        )
        .join('');

      this.victoryModalEl.classList.remove('hidden');
      this.launchConfetti();
    }

    hideVictory() {
      this.victoryModalEl.classList.add('hidden');
      this.stopConfetti();
    }

    launchConfetti() {
      this.stopConfetti();
      const ctx = this.confettiCanvas.getContext('2d');
      if (!ctx) return;
      this.confettiCanvas.width = window.innerWidth;
      this.confettiCanvas.height = window.innerHeight;

      const colors = ['#f4b400', '#e53935', '#2e9e4b', '#1e88e5', '#ffffff', '#ff9800'];
      const pieces = Array.from({ length: 130 }, () => ({
        x: Math.random() * this.confettiCanvas.width,
        y: Math.random() * -this.confettiCanvas.height,
        w: 7 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 3,
        vy: 2.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        color: colors[Math.floor(Math.random() * colors.length)],
      }));

      const frame = () => {
        ctx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
        for (const p of pieces) {
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.y > this.confettiCanvas.height + 20) {
            p.y = -20;
            p.x = Math.random() * this.confettiCanvas.width;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        this.confettiAnimId = requestAnimationFrame(frame);
      };
      frame();
    }

    stopConfetti() {
      if (this.confettiAnimId) {
        cancelAnimationFrame(this.confettiAnimId);
        this.confettiAnimId = null;
      }
      const ctx = this.confettiCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
      }
    }
  }

  root.LudoRenderer = LudoRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
