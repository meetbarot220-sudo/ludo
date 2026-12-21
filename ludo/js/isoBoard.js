/**
 * Exact Reference-Matched 2.5D Isometric Fantasy Island Ludo Board (High-DPI Canvas).
 * Crisp dark-ink outlines, cel-shaded turquoise raised tiles, rope-post lanes,
 * 4 sandy dock islands with miniature wooden houses & barrels, palm islet,
 * white ocean foam, and central raised golden treasure chest.
 */
(function (root) {
  'use strict';

  const Board = root.LudoBoard;
  const INK = '#0c1d24';

  const THEMES = {
    red: {
      tileTop: '#c73a34',
      tileHi: '#e65b55',
      tileSideR: '#8a211d',
      tileSideF: '#691714',
      roofTop: '#b83229',
      roofEdge: '#801f19',
      roofHi: '#de4d43',
      rope: '#992a24',
      accent: '#ffafa8',
    },
    green: {
      tileTop: '#7cb52a',
      tileHi: '#a4d94c',
      tileSideR: '#568018',
      tileSideF: '#3d5c0f',
      roofTop: '#7ab528',
      roofEdge: '#4f7a15',
      roofHi: '#a7de4b',
      rope: '#4f8c28',
      accent: '#d9ff9c',
    },
    yellow: {
      tileTop: '#f0b829',
      tileHi: '#ffd866',
      tileSideR: '#bd8a12',
      tileSideF: '#8f670a',
      roofTop: '#f2a418',
      roofEdge: '#b57208',
      roofHi: '#ffd052',
      rope: '#c48d1d',
      accent: '#fff2b3',
    },
    blue: {
      tileTop: '#249cf0',
      tileHi: '#62c0ff',
      tileSideR: '#166dad',
      tileSideF: '#0f4d7d',
      roofTop: '#1f88e5',
      roofEdge: '#125699',
      roofHi: '#59b2ff',
      rope: '#1f649e',
      accent: '#b8e3ff',
    },
  };

  class IsoBoardCanvas {
    constructor(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.animId = null;
      this.time = 0;
      this.sparkles = [];
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    }

    pt(c, r, z = 0) {
      const { leftPct, topPct } = Board.projectIso(c, r, z);
      return {
        x: (leftPct / 100) * this.width,
        y: (topPct / 100) * this.height,
      };
    }

    depth(c, r) {
      return (c - 7.5) * Board.ISO.sin + (r - 7.5) * Board.ISO.cos;
    }

    addFinishSparkle(color) {
      const [r, c] = Board.FINISH_CENTERS[color];
      const center = this.pt(c, r, 0.9);
      for (let i = 0; i < 18; i++) {
        const angle = (Math.PI * 2 * i) / 18;
        const speed = 1.0 + Math.random() * 2.2;
        this.sparkles.push({
          x: center.x,
          y: center.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.0,
          life: 1,
          size: 2.5 + Math.random() * 3.5,
        });
      }
    }

    startLoop() {
      if (this.animId) return;
      const tick = () => {
        this.time += 0.028;
        if (this.width === 0) this.resize();
        if (this.width > 0) this.draw();
        this.animId = requestAnimationFrame(tick);
      };
      tick();
    }

    stopLoop() {
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
    }

    poly(points, fill, stroke = INK, lineWidth = 1.4) {
      const ctx = this.ctx;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    box(c0, r0, c1, r1, z0, z1, opts) {
      const tlT = this.pt(c0, r0, z1);
      const trT = this.pt(c1, r0, z1);
      const brT = this.pt(c1, r1, z1);
      const blT = this.pt(c0, r1, z1);

      const tlB = this.pt(c0, r0, z0);
      const trB = this.pt(c1, r0, z0);
      const brB = this.pt(c1, r1, z0);
      const blB = this.pt(c0, r1, z0);

      const lw = opts.lw !== undefined ? opts.lw : 1.35;
      const stroke = opts.stroke !== undefined ? opts.stroke : INK;

      // Determine which vertical sides face the camera based on projected X/Y normals
      // With deg=32° (cos>0, sin>0), front(+r) and right(+c) always face camera; left(-c) faces away or edge-on
      const faceRight = this.depth(c1, (r0 + r1) / 2) > this.depth(c0, (r0 + r1) / 2);
      const faceFront = this.depth((c0 + c1) / 2, r1) > this.depth((c0 + c1) / 2, r0);

      if (!faceFront) {
        this.poly([tlT, trT, trB, tlB], opts.sideF, stroke, lw);
      }
      if (!faceRight) {
        this.poly([tlT, blT, blB, tlB], opts.sideR, stroke, lw);
      }
      if (faceRight) {
        this.poly([trT, brT, brB, trB], opts.sideR, stroke, lw);
      }
      if (faceFront) {
        this.poly([blT, brT, brB, blB], opts.sideF, stroke, lw);
      }

      // Top face
      this.poly([tlT, trT, brT, blT], opts.top, stroke, lw);

      // Optional crisp inner bevel highlight on top face
      if (opts.bevel) {
        const b = opts.bevel;
        const bc0 = c0 + b, br0 = r0 + b, bc1 = c1 - b, br1 = r1 - b;
        this.poly(
          [this.pt(bc0, br0, z1), this.pt(bc1, br0, z1), this.pt(bc1, br1, z1), this.pt(bc0, br1, z1)],
          opts.bevelFill || null,
          opts.bevelStroke || 'rgba(255,255,255,0.35)',
          0.9
        );
      }
    }

    drawAmbientShadowAndWater() {
      const ctx = this.ctx;
      const center = this.pt(7.5, 7.5, -0.45);
      const rx = this.width * 0.48;
      const ry = this.height * 0.42;

      // Soft warm shadow cast onto the wooden tabletop
      ctx.save();
      ctx.translate(center.x, center.y + this.height * 0.045);
      ctx.scale(1, ry / rx);
      const shadowGrad = ctx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx * 1.06);
      shadowGrad.addColorStop(0, 'rgba(6, 3, 1, 0.56)');
      shadowGrad.addColorStop(0.68, 'rgba(8, 4, 2, 0.26)');
      shadowGrad.addColorStop(1, 'rgba(8, 4, 2, 0)');
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.06, 0, Math.PI * 2);
      ctx.fillStyle = shadowGrad;
      ctx.fill();
      ctx.restore();

      // Subtle translucent ocean aura directly around the cross island
      ctx.save();
      ctx.translate(center.x, center.y + this.height * 0.01);
      ctx.scale(1, ry / rx);
      const pulse = Math.sin(this.time) * 0.012;
      const waterGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx * (0.94 + pulse));
      waterGrad.addColorStop(0, 'rgba(18, 92, 118, 0.34)');
      waterGrad.addColorStop(0.65, 'rgba(14, 72, 98, 0.18)');
      waterGrad.addColorStop(1, 'rgba(10, 48, 70, 0)');
      ctx.beginPath();
      ctx.arc(0, 0, rx * (0.94 + pulse), 0, Math.PI * 2);
      ctx.fillStyle = waterGrad;
      ctx.fill();
      ctx.restore();
    }

    drawTurquoiseTile(r, c, info) {
      const gap = 0.048;
      const zBot = -0.56;
      const zTop = info.isCenterCross ? 0.38 : 0.25;

      let opts;
      if (info.isCenterCross) {
        const th = THEMES[info.color];
        opts = {
          top: th.tileTop,
          sideR: th.tileSideR,
          sideF: th.tileSideF,
          bevel: 0.1,
          bevelFill: th.tileHi,
          bevelStroke: 'rgba(255,255,255,0.48)',
          lw: 1.4,
        };
      } else if (info.color && info.isStart) {
        const th = THEMES[info.color];
        opts = {
          top: th.tileTop,
          sideR: th.tileSideR,
          sideF: th.tileSideF,
          bevel: 0.11,
          bevelFill: th.tileHi,
          bevelStroke: 'rgba(255,255,255,0.48)',
          lw: 1.35,
        };
      } else if (info.isSafe) {
        opts = {
          top: '#2db2c7',
          sideR: '#166d7e',
          sideF: '#0d4a57',
          bevel: 0.11,
          bevelFill: '#4fd3e8',
          bevelStroke: 'rgba(220, 253, 255, 0.65)',
          lw: 1.35,
        };
      } else {
        opts = {
          top: '#2597ab',
          sideR: '#155c6c',
          sideF: '#0d404d',
          bevel: 0.11,
          bevelFill: '#37b4c9',
          bevelStroke: 'rgba(180, 244, 255, 0.42)',
          lw: 1.3,
        };
      }

      this.box(c + gap, r + gap, c + 1 - gap, r + 1 - gap, zBot, zTop, opts);

      // Subtle glossy highlight stripe along top-left edge for 3D depth
      const ctx = this.ctx;
      const hiA = this.pt(c + 0.16, r + 0.18, zTop + 0.005);
      const hiB = this.pt(c + 0.78, r + 0.18, zTop + 0.005);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hiA.x, hiA.y);
      ctx.lineTo(hiB.x, hiB.y);
      ctx.stroke();
      ctx.restore();

      const center = this.pt(c + 0.5, r + 0.5, zTop + 0.01);

      if (info.isStar) {
        ctx.save();
        ctx.fillStyle = '#a3f4ff';
        ctx.font = `bold ${Math.round(this.width * 0.026)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 3;
        ctx.fillText('★', center.x, center.y);
        ctx.restore();
      } else if (info.isStart) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(this.width * 0.025)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.strokeText(info.arrow || '➜', center.x, center.y);
        ctx.fillText(info.arrow || '➜', center.x, center.y);
        ctx.restore();
      }
    }

    drawFoamArc(c, r, rxScale = 0.055) {
      const p = this.pt(c, r, -0.2);
      const ctx = this.ctx;
      const sway = Math.sin(this.time * 1.4 + c + r) * 2.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 248, 255, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, this.width * rxScale + sway, this.height * rxScale * 0.42, 0.12, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.restore();
    }

    drawBarrel(c, r, zBase = 0.12) {
      const p = this.pt(c, r, zBase);
      const ctx = this.ctx;
      const w = Math.max(5, this.width * 0.011);
      const h = w * 1.45;
      ctx.save();
      ctx.fillStyle = '#8c5327';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h, w, h, 2.5);
      ctx.fill();
      ctx.stroke();
      // Top lid
      ctx.fillStyle = '#b5763f';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - h + 1.5, w / 2, w * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawHouseIsland(color, baseR, baseC) {
      const th = THEMES[color];
      const cx = baseC + 3.0;
      const cy = baseR + 3.0;

      // White foam along front edge of sandy dock
      this.drawFoamArc(cx, cy + 1.25, 0.068);

      // Compact sandy dock island platform (deeper 3D extrusion!)
      this.box(cx - 1.35, cy - 1.35, cx + 1.35, cy + 1.35, -0.58, 0.18, {
        top: '#f4dfad',
        sideR: '#c9a969',
        sideF: '#997a3e',
        bevel: 0.14,
        bevelFill: '#fceec9',
        bevelStroke: 'rgba(255,255,255,0.52)',
        lw: 1.5,
      });

      // Small sandy ramp extension facing outward/front like the reference dock
      this.box(cx - 0.72, cy + 1.35, cx + 0.72, cy + 2.05, -0.58, 0.08, {
        top: '#edd295',
        sideR: '#b89858',
        sideF: '#8f7238',
        lw: 1.3,
      });

      // Ambient contact shadow under house
      const hShadow = this.pt(cx + 0.12, cy + 0.12, 0.19);
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = 'rgba(25, 14, 4, 0.34)';
      ctx.beginPath();
      ctx.ellipse(hShadow.x, hShadow.y + 4, this.width * 0.05, this.height * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Cute wooden barrels beside the house
      this.drawBarrel(cx - 1.12, cy + 0.9, 0.18);
      this.drawBarrel(cx + 1.15, cy - 0.8, 0.18);

      // Miniature wooden cabin walls (compact so all 4 sailboats clear the roof cleanly)
      const hs = 0.66;
      this.box(cx - hs, cy - hs, cx + hs, cy + hs, 0.18, 1.05, {
        top: '#9c6838',
        sideR: '#7d4f25',
        sideF: '#5c3818',
        lw: 1.5,
      });

      // Horizontal wood plank detail on front wall
      for (const zPlank of [0.42, 0.64, 0.86]) {
        const pA = this.pt(cx - hs, cy + hs, zPlank);
        const pB = this.pt(cx + hs, cy + hs, zPlank);
        ctx.save();
        ctx.strokeStyle = 'rgba(28, 14, 4, 0.38)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
        ctx.restore();
      }

      // Vertical plank line & dark doorway with warm frame on front wall
      const doorBL = this.pt(cx - 0.18, cy + hs, 0.18);
      const doorBR = this.pt(cx + 0.18, cy + hs, 0.18);
      const doorTR = this.pt(cx + 0.18, cy + hs, 0.64);
      const doorTL = this.pt(cx - 0.18, cy + hs, 0.64);
      this.poly([doorBL, doorBR, doorTR, doorTL], '#261409', '#b8844c', 1.3);

      // Warm glowing lantern window pane on right wall
      const wBL = this.pt(cx + hs, cy - 0.18, 0.44);
      const wBR = this.pt(cx + hs, cy + 0.18, 0.44);
      const wTR = this.pt(cx + hs, cy + 0.18, 0.76);
      const wTL = this.pt(cx + hs, cy - 0.18, 0.76);
      this.poly([wBL, wBR, wTR, wTL], '#ffd97d', INK, 1.1);

      // Vibrant overhanging stepped roof matching the reference illustration
      const ov = 0.18;
      this.box(cx - hs - ov, cy - hs - ov, cx + hs + ov, cy + hs + ov, 1.05, 1.32, {
        top: th.roofTop,
        sideR: th.roofEdge,
        sideF: th.roofEdge,
        bevel: 0.12,
        bevelFill: th.roofHi,
        bevelStroke: 'rgba(255,255,255,0.45)',
        lw: 1.6,
      });

      // Subtle roof ridge stripe
      ctx.save();
      const rA = this.pt(cx - hs - ov + 0.15, cy - 0.08, 1.33);
      const rB = this.pt(cx + hs + ov - 0.15, cy - 0.08, 1.33);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rA.x, rA.y);
      ctx.lineTo(rB.x, rB.y);
      ctx.stroke();
      ctx.restore();
    }

    drawPalmIslet() {
      const c = 4.6;
      const r = 1.1;
      // Tiny sandy islet floating near top-left bay (inspired by reference image!)
      this.box(c - 0.8, r - 0.8, c + 0.8, r + 0.8, -0.32, 0.14, {
        top: '#f4dfad',
        sideR: '#c9a969',
        sideF: '#9e8044',
        lw: 1.35,
      });

      // Little gray stone block
      this.box(c - 0.52, r + 0.05, c - 0.1, r + 0.48, 0.14, 0.42, {
        top: '#d4dce0',
        sideR: '#9ca8ad',
        sideF: '#7a878c',
        lw: 1.1,
      });

      // Palm tree trunk
      const base = this.pt(c + 0.18, r - 0.05, 0.14);
      const top = this.pt(c + 0.05, r - 0.15, 1.45);
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + 8, (base.y + top.y) / 2, top.x, top.y);
      ctx.stroke();
      ctx.strokeStyle = '#996433';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Palm fronds
      const frondAngles = [-2.5, -1.6, -0.7, 0.2, 1.2, 2.3];
      for (const a of frondAngles) {
        const len = this.width * 0.03;
        const ex = top.x + Math.cos(a) * len;
        const ey = top.y + Math.sin(a) * len * 0.65 + 4;
        ctx.fillStyle = '#89bf2b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.quadraticCurveTo((top.x + ex) / 2, top.y - 6, ex, ey);
        ctx.quadraticCurveTo((top.x + ex) / 2, top.y + 4, top.x, top.y);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    drawRopeLine(c0, r0, c1, r1, segments, ropeColor) {
      const ctx = this.ctx;
      const posts = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const c = c0 + (c1 - c0) * t;
        const r = r0 + (r1 - r0) * t;
        posts.push({
          base: this.pt(c, r, 0.22),
          top: this.pt(c, r, 0.56),
        });
      }

      ctx.save();
      // Draped colored rope
      for (let i = 0; i < posts.length - 1; i++) {
        const a = posts[i].top;
        const b = posts[i + 1].top;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + 4.5;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = ropeColor;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Golden-capped wooden posts with specular shine
      for (const p of posts) {
        // Pedestal ring at base
        ctx.beginPath();
        ctx.ellipse(p.base.x, p.base.y, 3.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#5c3718';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Post pillar with dark outline + highlight
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(p.base.x, p.base.y);
        ctx.lineTo(p.top.x, p.top.y);
        ctx.stroke();
        ctx.strokeStyle = '#a86f38';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Glossy golden finial ball
        ctx.beginPath();
        ctx.arc(p.top.x, p.top.y, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = '#f7d472';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.top.x - 1, p.top.y - 1, 1.1, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fill();
      }
      ctx.restore();
    }

    drawCenterTreasureIsland() {
      // Base sandy 3x3 central platform (deeper 3D thickness!)
      this.box(6.02, 6.02, 8.98, 8.98, -0.6, 0.28, {
        top: '#f4dfad',
        sideR: '#c4a260',
        sideF: '#947539',
        lw: 1.5,
      });

      // 4 vivid colored finishing tiles surrounding the raised center pedestal
      this.drawTurquoiseTile(7, 6, { isCenterCross: true, color: 'red' });
      this.drawTurquoiseTile(6, 7, { isCenterCross: true, color: 'green' });
      this.drawTurquoiseTile(7, 8, { isCenterCross: true, color: 'blue' });
      this.drawTurquoiseTile(8, 7, { isCenterCross: true, color: 'yellow' });

      // Little cream corner tiles
      for (const [rr, cc] of [[6, 6], [6, 8], [8, 6], [8, 8]]) {
        this.box(cc + 0.05, rr + 0.05, cc + 0.95, rr + 0.95, 0.26, 0.34, {
          top: '#f7e6bf',
          sideR: '#c7aa6c',
          sideF: '#a3874c',
          lw: 1.2,
        });
      }

      // Little silver/stone block on corner beside chest (matching reference!)
      this.box(8.18, 6.82, 8.58, 7.2, 0.34, 0.6, {
        top: '#dce4e8',
        sideR: '#9aa8b0',
        sideF: '#74828a',
        lw: 1.1,
      });

      // Raised center pedestal
      this.box(7.04, 7.04, 7.96, 7.96, 0.26, 0.46, {
        top: '#faeabf',
        sideR: '#c7a45c',
        sideF: '#9c7d3c',
        lw: 1.4,
      });

      // Detailed golden Treasure Chest
      this.box(7.14, 7.22, 7.86, 7.78, 0.46, 0.92, {
        top: '#c98612',
        sideR: '#9c6309',
        sideF: '#7d4d05',
        lw: 1.5,
      });
      // Arched gold lid
      this.box(7.12, 7.2, 7.88, 7.8, 0.92, 1.18, {
        top: '#f7c53b',
        sideR: '#c48d18',
        sideF: '#9c6d0e',
        bevel: 0.08,
        bevelFill: '#ffe380',
        bevelStroke: 'rgba(255,255,255,0.45)',
        lw: 1.5,
      });
      // Gold chest straps on front face
      const ctx = this.ctx;
      for (const sc of [7.28, 7.72]) {
        const sBot = this.pt(sc, 7.78, 0.46);
        const sTop = this.pt(sc, 7.8, 1.18);
        ctx.save();
        ctx.strokeStyle = '#ffe585';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sBot.x, sBot.y);
        ctx.lineTo(sTop.x, sTop.y);
        ctx.stroke();
        ctx.restore();
      }

      // Lock clasp on front
      const lock = this.pt(7.5, 7.8, 0.88);
      ctx.save();
      ctx.fillStyle = '#fff5cc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lock.x - 4, lock.y - 5, 8, 9, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#332208';
      ctx.beginPath();
      ctx.arc(lock.x, lock.y - 0.5, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Subtle golden treasure glow
      const glow = ctx.createRadialGradient(lock.x, lock.y - 10, 2, lock.x, lock.y - 10, this.width * 0.07);
      glow.addColorStop(0, 'rgba(255, 224, 95, 0.36)');
      glow.addColorStop(1, 'rgba(255, 224, 95, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lock.x, lock.y - 10, this.width * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawSparkles() {
      const ctx = this.ctx;
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.024;
        if (s.life <= 0) {
          this.sparkles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = s.life;
        ctx.fillStyle = '#ffe875';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      this.drawAmbientShadowAndWater();

      // Build unified render queue sorted strictly by isometric depth (back to front)
      const items = [];
      const arrowByStartIdx = { 0: '➜', 13: '➜', 26: '➜', 39: '➜' };
      const colorByStartIdx = { 0: 'red', 13: 'green', 26: 'blue', 39: 'yellow' };

      Board.MAIN_TRACK.forEach(([r, c], idx) => {
        items.push({
          d: this.depth(c + 0.5, r + 0.5),
          fn: () =>
            this.drawTurquoiseTile(r, c, {
              color: colorByStartIdx[idx] || null,
              isStart: Boolean(colorByStartIdx[idx]),
              isSafe: Board.SAFE_TRACK_INDICES.has(idx),
              isStar: Board.STAR_INDICES.has(idx),
              arrow: arrowByStartIdx[idx] || null,
            }),
        });
      });

      for (const [color, coords] of Object.entries(Board.HOME_STRETCH)) {
        coords.forEach(([r, c]) => {
          items.push({
            d: this.depth(c + 0.5, r + 0.5),
            fn: () => this.drawTurquoiseTile(r, c, { color, isSafe: true }),
          });
        });
      }

      // 4 sandy home dock islands with miniature houses
      items.push({ d: this.depth(3, 3), fn: () => this.drawHouseIsland('red', 0, 0) });
      items.push({ d: this.depth(12, 3), fn: () => this.drawHouseIsland('green', 0, 9) });
      items.push({ d: this.depth(3, 12), fn: () => this.drawHouseIsland('yellow', 9, 0) });
      items.push({ d: this.depth(12, 12), fn: () => this.drawHouseIsland('blue', 9, 9) });

      // Palm tree islet near top-left bay
      items.push({ d: this.depth(4.6, 1.1), fn: () => this.drawPalmIslet() });

      // Center Treasure Island
      items.push({ d: this.depth(7.5, 7.5), fn: () => this.drawCenterTreasureIsland() });

      // Sort strictly back-to-front by isometric depth
      items.sort((a, b) => a.d - b.d);
      for (const item of items) {
        item.fn();
      }

      // Decorative colored rope-post railings along the 4 finishing bridges
      this.drawRopeLine(0.85, 6.96, 5.75, 6.96, 5, THEMES.red.rope);
      this.drawRopeLine(0.85, 8.04, 5.75, 8.04, 5, THEMES.red.rope);
      this.drawRopeLine(6.96, 0.85, 6.96, 5.75, 5, THEMES.green.rope);
      this.drawRopeLine(8.04, 0.85, 8.04, 5.75, 5, THEMES.green.rope);
      this.drawRopeLine(9.25, 6.96, 14.15, 6.96, 5, THEMES.blue.rope);
      this.drawRopeLine(9.25, 8.04, 14.15, 8.04, 5, THEMES.blue.rope);
      this.drawRopeLine(6.96, 9.25, 6.96, 14.15, 5, THEMES.yellow.rope);
      this.drawRopeLine(8.04, 9.25, 8.04, 14.15, 5, THEMES.yellow.rope);

      this.drawSparkles();
      ctx.restore();
    }
  }

  root.LudoIsoBoard = IsoBoardCanvas;
})(typeof window !== 'undefined' ? window : globalThis);
