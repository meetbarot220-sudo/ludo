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
      this.diceBtnEl = document.getElementById('dice-btn');
      this.diceCubeEl = document.getElementById('dice-cube');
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
                <polygon points="0,0 50,50 0,100" fill="#e53935" stroke="#fff" stroke-width="1.2"/>
                <polygon points="0,0 100,0 50,50" fill="#2e9e4b" stroke="#fff" stroke-width="1.2"/>
                <polygon points="100,0 100,100 50,50" fill="#1e88e5" stroke="#fff" stroke-width="1.2"/>
                <polygon points="0,100 50,50 100,100" fill="#f4b400" stroke="#fff" stroke-width="1.2"/>
                <circle cx="50" cy="50" r="14" fill="#fffdf8" stroke="#d5cab7" stroke-width="1.5"/>
                <text x="50" y="54.5" text-anchor="middle" font-size="14" fill="#6d4123">★</text>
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
        el.innerHTML = '<div class="token-body"></div>';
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
            el.style.transform = `translate(-50%, -50%) scale(${scale})`;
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
      this.diceCubeEl.classList.remove('face-1', 'face-2', 'face-3', 'face-4', 'face-5', 'face-6');
      this.diceCubeEl.classList.add(`face-${val}`);
    }

    setDiceRolling(rolling) {
      this.diceCubeEl.classList.toggle('rolling', rolling);
      if (rolling) {
        this.diceCubeEl.classList.remove('dice-land', 'dice-six-glow');
      }
    }

    triggerDiceLand(isSix) {
      this.diceCubeEl.classList.remove('dice-land');
      void this.diceCubeEl.offsetWidth;
      this.diceCubeEl.classList.add('dice-land');
      this.diceCubeEl.classList.toggle('dice-six-glow', Boolean(isSix));
    }

    clearDiceEffects() {
      this.diceCubeEl.classList.remove('rolling', 'dice-land', 'dice-six-glow');
    }

    setDiceEnabled(enabled) {
      this.diceBtnEl.disabled = !enabled;
    }

    setDiceText(status, hint) {
      if (status !== undefined) this.diceStatusEl.textContent = status;
      if (hint !== undefined) this.diceHintEl.textContent = hint;
    }

    setThinkingState(activeColor, isThinking) {
      this.dicePanelEl.classList.toggle('thinking', Boolean(isThinking));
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
