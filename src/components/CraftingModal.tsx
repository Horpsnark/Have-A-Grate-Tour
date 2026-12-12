import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CraftType } from '../types/game';

interface CraftingModalProps {
  type: CraftType;
  onComplete: (rewardAmount: number, vibesGain: number) => void;
  onClose: () => void;
}

type DyeStyle = 'spiral' | 'bull' | 'stripe' | 'scrunch';

interface DyeColorSpot {
  c: string;
  t: number;
  x: number;
  y: number;
}

interface KnotRecord {
  c: number;
  r: number;
  col: string;
}

interface CraftRuntime {
  t: CraftType;
  sty?: DyeStyle;
  step: number;
  p: number;
  a: number;
  pick: number;
  cols: (DyeColorSpot | null)[];
  bands: number[];
  bt: number[];
  cut: number[];
  ct: number[];
  bc: number[];
  bct: number[];
  sub: number;
  tm: number;
  at: number;
  dip: number;
  dn: number;
  mist: number;
  row: number;
  ord: number[];
  ki: number;
  knots: KnotRecord[];
  held: number;
  shake: number;
  anim: { t: number; tgt: number } | null;
  la: number | null;
  la2: { x: number; y: number } | null;
  px?: number[];
  pat?: HTMLCanvasElement;
}

const PI = Math.PI;
const DYE_COLORS = ['#e63946', '#f4a261', '#ffd166', '#2ec4b6', '#4361ee', '#9d4edd'];
const CORD_COLORS = ['#d62839', '#f5c518', '#1f9d55', '#8a4fff'];
const CORD_X = [80, 140, 200, 260];

const STY: Record<DyeStyle, { n: number; name: string; e: string }> = {
  spiral: { n: 6, name: 'Spiral', e: '🌀' },
  bull: { n: 4, name: 'Bullseye', e: '🎯' },
  stripe: { n: 5, name: 'Stripes', e: '🦓' },
  scrunch: { n: 6, name: 'Scrunch', e: '🍥' },
};

const MSG0: Record<DyeStyle, string> = {
  spiral: 'Pinch the center of the shirt and drag in circles to twist it into a flat spiral.',
  bull: 'Pinch the center and pull it up into a cone. Keep dragging to gather the shirt.',
  stripe: 'Fold the shirt back and forth like an accordion. Keep dragging side to side.',
  scrunch: 'Crumple the shirt into a tight ball. Scribble all over it!',
};

const MSG = {
  dye: [
    'Pinch the center of the shirt and drag in circles to twist it into a flat spiral.',
    'Tap three times to snap rubber bands across the disc.',
    'Press and hold to dip the bundle in the soda ash bath. It helps the dye stick.',
    'Pick a color, then tap a section to squeeze dye on it. Fill every section.',
    'Wrapped in plastic to stay damp while the dye sets (6 to 8 hours, sped up here).',
    'Tap to snip each rubber band, then press and hold to rinse until the water runs clear.',
    'Wash and dry, then unfold the shirt!',
  ],
  brace: [
    'Tap each hemp cord to cut it to length.',
    'Tap to fold the cords in half and tie the loop knot, taped to the table.',
    'Tap the glowing cord next to the leader to tie a forward knot over it (two loops per cord).',
    'Tap to tie off the ends with a knot and a bead.',
    'Your bracelet is done!',
  ],
};

function computeStars(C: CraftRuntime): number {
  if (C.t === 'dye') {
    const unique = new Set(C.cols.filter((k): k is DyeColorSpot => Boolean(k)).map((k) => k.c));
    return Math.min(3, unique.size) || 1;
  }
  return 3 - Math.min(2, Math.floor(C.mist / 3));
}

export const CraftingModal: React.FC<CraftingModalProps> = ({ type, onComplete, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<CraftRuntime>({
    t: type,
    step: 0,
    p: 0,
    a: 0,
    pick: 0,
    cols: Array(6).fill(null),
    bands: [0, 0, 0],
    bt: [0, 0, 0],
    cut: [0, 0, 0],
    ct: [0, 0, 0],
    bc: [0, 0, 0, 0],
    bct: [0, 0, 0, 0],
    sub: 0,
    tm: 0,
    at: 0,
    dip: 0,
    dn: 0,
    mist: 0,
    row: 0,
    ord: [0, 1, 2, 3],
    ki: 0,
    knots: [],
    held: 0,
    shake: 0,
    anim: null,
    la: null,
    la2: null,
  });

  const [, setTick] = useState(0);
  const syncUI = () => setTick((v) => v + 1);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    let raf = 0;
    let lastTime = 0;
    const timers: number[] = [];

    const scheduleTimeout = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timers.push(id);
    };

    const nextStep = () => {
      const C = runtimeRef.current;
      C.step++;
      C.p = 0;
      C.tm = 0;
      C.sub = 0;
      syncUI();
    };

    const getDyeRegion = (x: number, y: number): number => {
      const C = runtimeRef.current;
      const dx = x - 180;
      const dy = y - 185;
      const r = Math.hypot(dx, dy);
      if (C.sty === 'bull') return r < 105 ? Math.min(3, Math.floor((105 - r) / 26.25)) : -1;
      if (C.sty === 'stripe') return x >= 85 && x < 275 && y >= 100 && y <= 270 ? Math.floor((x - 85) / 38) : -1;
      if (r >= 105) return -1;
      const a = Math.atan2(dy, dx);
      return (
        Math.floor(
          ((((a - (C.sty === 'scrunch' ? Math.sin(r * 0.12) * 0.14 : r * 0.045)) % (2 * PI)) + 2 * PI) %
            (2 * PI)) /
            (PI / 3)
        ) % 6
      );
    };

    const drawBar = (g: CanvasRenderingContext2D, p: number) => {
      g.fillStyle = 'rgba(255,255,255,.15)';
      g.fillRect(40, 12, 280, 8);
      g.fillStyle = '#10b981';
      g.fillRect(40, 12, 280 * Math.min(1, p), 8);
    };

    const drawFoldLines = (g: CanvasRenderingContext2D, cx: number, cy: number, R: number) => {
      const C = runtimeRef.current;
      g.strokeStyle = 'rgba(0,0,0,.2)';
      g.lineWidth = 2;
      const st = C.sty;
      if (st === 'bull') {
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.arc(cx, cy, (R * k) / 4, 0, 2 * PI);
          g.stroke();
        }
        return;
      }
      if (st === 'stripe') {
        for (let k = 1; k < 5; k++) {
          g.beginPath();
          g.moveTo(85 + k * 38, 100);
          g.lineTo(85 + k * 38, 270);
          g.stroke();
        }
        return;
      }
      for (let w = 0; w < 6; w++) {
        g.beginPath();
        for (let r = 0; r <= R; r += 4) {
          const a = (w * PI) / 3 + (st === 'scrunch' ? Math.sin(r * 0.12) * 0.14 : r * 0.045);
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        g.stroke();
      }
    };

    const drawNonSpiralFold = (g: CanvasRenderingContext2D, C: CraftRuntime) => {
      const p = C.p;
      g.save();
      g.translate(180, 185);
      if (C.sty === 'scrunch') g.rotate(Math.sin(C.at * 14) * 0.1 * (1 - p));
      const k = 1 - p * 0.4;
      g.scale(k, k);
      g.globalAlpha = 1 - p * 0.85;
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(-50, -90);
      g.lineTo(-120, -50);
      g.lineTo(-95, -15);
      g.lineTo(-60, -35);
      g.lineTo(-60, 95);
      g.lineTo(60, 95);
      g.lineTo(60, -35);
      g.lineTo(95, -15);
      g.lineTo(120, -50);
      g.lineTo(50, -90);
      g.quadraticCurveTo(0, -65, -50, -90);
      g.fill();
      g.restore();

      g.save();
      g.globalAlpha = p;
      g.fillStyle = '#f7f3ff';
      g.beginPath();
      if (C.sty === 'stripe') g.rect(85, 100, 190, 170);
      else g.arc(180, 185, 105, 0, 2 * PI);
      g.fill();
      drawFoldLines(g, 180, 185, 105);
      g.restore();
    };

    const makePattern = (C: CraftRuntime) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 160;
      const g = cv.getContext('2d');
      if (!g) return;
      const im = g.createImageData(160, 160);
      const st = C.sty;
      const cs = C.cols.map((k) => {
        const hex = k ? k.c : '#ffffff';
        const n = parseInt(hex.slice(1), 16);
        return [n >> 16, (n >> 8) & 255, n & 255];
      });
      const SD = [
        [30, 35],
        [110, 25],
        [75, 75],
        [30, 115],
        [125, 95],
        [85, 140],
      ];
      for (let y = 0; y < 160; y++) {
        for (let x = 0; x < 160; x++) {
          const dx = x - 80;
          const dy = y - 80;
          const r = Math.hypot(dx, dy);
          let w = 0;
          let e = 0;
          if (st === 'bull') {
            const q = r + Math.sin(Math.atan2(dy, dx) * 6) * 2;
            const m = q % 22;
            w = 3 - Math.min(3, Math.floor(q / 22));
            e = q > 77 ? 99 : Math.min(m, 22 - m);
          } else if (st === 'stripe') {
            const u = x + Math.sin(y * 0.1) * 3;
            const m = ((u % 32) + 32) % 32;
            w = Math.min(4, Math.max(0, Math.floor(u / 32)));
            e = u < 0 || u > 160 ? 99 : Math.min(m, 32 - m);
          } else if (st === 'scrunch') {
            const X = x + Math.sin(y * 0.15) * 3;
            const Y = y + Math.sin(x * 0.12) * 3;
            let b = 1e9;
            let b2 = 1e9;
            let bi = 0;
            SD.forEach((p, i) => {
              const d = Math.hypot(X - p[0], Y - p[1]);
              if (d < b) {
                b2 = b;
                b = d;
                bi = i;
              } else if (d < b2) {
                b2 = d;
              }
            });
            w = bi;
            e = (b2 - b) / 2;
          } else {
            const u = (((Math.atan2(dy, dx) - r * 0.045 + Math.sin(r * 0.25) * 0.04) % (2 * PI)) + 2 * PI) % (2 * PI);
            const f = u % (PI / 3);
            w = Math.floor(u / (PI / 3));
            e = Math.min(f, PI / 3 - f) * r;
          }
          const m2 = e < 1.8 ? 0.6 * (1 - e / 1.8) : 0;
          const c = cs[w % cs.length];
          const i = (y * 160 + x) * 4;
          im.data[i] = c[0] + (255 - c[0]) * m2;
          im.data[i + 1] = c[1] + (255 - c[1]) * m2;
          im.data[i + 2] = c[2] + (255 - c[2]) * m2;
          im.data[i + 3] = 255;
        }
      }
      g.putImageData(im, 0, 0);
      C.pat = cv;
    };

    const traceWedge = (g: CanvasRenderingContext2D, cx: number, cy: number, R: number, w: number) => {
      const st = runtimeRef.current.sty;
      if (st === 'bull') {
        g.beginPath();
        g.arc(cx, cy, R - (w * R) / 4, 0, 2 * PI);
        if (w < 3) {
          const r2 = R - ((w + 1) * R) / 4;
          g.moveTo(cx + r2, cy);
          g.arc(cx, cy, r2, 0, 2 * PI, true);
        }
        return;
      }
      if (st === 'stripe') {
        g.beginPath();
        g.rect(85 + w * 38, 100, 38, 170);
        return;
      }
      const f = (k: number, r: number) =>
        (k * PI) / 3 + (st === 'scrunch' ? Math.sin(r * 0.12) * 0.14 : r * 0.045);
      g.beginPath();
      g.moveTo(cx, cy);
      for (let r = 0; r <= R; r += 4) g.lineTo(cx + Math.cos(f(w, r)) * r, cy + Math.sin(f(w, r)) * r);
      for (let r = R; r >= 0; r -= 4) g.lineTo(cx + Math.cos(f(w + 1, r)) * r, cy + Math.sin(f(w + 1, r)) * r);
      g.closePath();
    };

    const drawFinalShirt = (g: CanvasRenderingContext2D, C: CraftRuntime) => {
      const cx = 180;
      const cy = 190;
      if (!C.dn) {
        g.strokeStyle = '#cfd8ff';
        g.lineWidth = 12;
        g.beginPath();
        g.arc(cx, cy, 105, 0, 2 * PI);
        g.stroke();
        C.cols.forEach((k, i) => {
          const a = C.at * 5 + (i * PI) / 3;
          g.fillStyle = k ? k.c : '#fff';
          g.beginPath();
          g.arc(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58, 24, 0, 2 * PI);
          g.fill();
        });
        g.fillStyle = 'rgba(255,255,255,.7)';
        for (let i = 0; i < 10; i++) {
          g.beginPath();
          g.arc(cx + Math.sin(C.at * 3 + i * 2) * 80, cy + 80 - ((C.at * 50 + i * 23) % 140), 4, 0, 2 * PI);
          g.fill();
        }
        g.fillStyle = '#fff';
        g.font = '15px sans-serif';
        g.fillText('Washing out the extra dye...', 90, 345);
        return;
      }
      const sc = Math.min(1, (C.tm - 2.6) * 3 + 0.5);
      g.strokeStyle = '#c9b38a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 30);
      g.lineTo(360, 30);
      g.stroke();
      g.save();
      g.translate(cx, cy + 10);
      g.scale(sc * 1.15, sc * 1.15);
      g.beginPath();
      g.moveTo(-50, -90);
      g.lineTo(-120, -50);
      g.lineTo(-95, -15);
      g.lineTo(-60, -35);
      g.lineTo(-60, 95);
      g.lineTo(60, 95);
      g.lineTo(60, -35);
      g.lineTo(95, -15);
      g.lineTo(120, -50);
      g.lineTo(50, -90);
      g.quadraticCurveTo(0, -65, -50, -90);
      g.closePath();
      g.save();
      g.clip();
      if (C.pat) g.drawImage(C.pat, -130, -120, 260, 260);
      g.restore();
      g.strokeStyle = '#fff8';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
      g.fillStyle = '#ffd166';
      [100, 260].forEach((x) => g.fillRect(x, 22, 10, 22));
      for (let i = 0; i < 8; i++) {
        const a = 0.5 + 0.5 * Math.sin(C.at * 4 + i * 1.7);
        g.globalAlpha = a;
        g.fillStyle = '#fff';
        g.font = '22px serif';
        g.fillText('✨', 30 + ((i * 83) % 300), 80 + ((i * 61) % 240));
        g.globalAlpha = 1;
      }
    };

    const drawDyeFrame = (g: CanvasRenderingContext2D, dt: number) => {
      const C = runtimeRef.current;
      const cx = 180;
      const R = 105;
      const s = C.step;
      let cy = 185;
      C.at += dt;
      g.clearRect(0, 0, 360, 360);
      g.fillStyle = '#1b112a';
      g.fillRect(0, 0, 360, 360);

      if (!C.sty) {
        g.font = '52px serif';
        ['🌀', '🎯', '🦓', '🍥'].forEach((e, i) => g.fillText(e, 40 + i * 74, 190 + Math.sin(C.at * 3 + i) * 10));
        return;
      }

      if (s === 0) {
        drawBar(g, C.p);
        if (C.sty !== 'spiral') {
          drawNonSpiralFold(g, C);
          return;
        }
        g.save();
        g.translate(cx, cy);
        g.rotate(C.a);
        g.globalAlpha = 1 - C.p * 0.9;
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(-50, -90);
        g.lineTo(-120, -50);
        g.lineTo(-95, -15);
        g.lineTo(-60, -35);
        g.lineTo(-60, 95);
        g.lineTo(60, 95);
        g.lineTo(60, -35);
        g.lineTo(95, -15);
        g.lineTo(120, -50);
        g.lineTo(50, -90);
        g.quadraticCurveTo(0, -65, -50, -90);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = '#bdb4d6';
        g.lineWidth = 4;
        g.beginPath();
        for (let t = 0; t < C.p * 6 * PI; t += 0.1) {
          const r = (t * R) / (6 * PI);
          g.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        }
        g.stroke();
        g.restore();
        return;
      }

      if (s === 2) {
        C.tm += dt;
        C.dip += ((C.held ? 1 : 0) - C.dip) * Math.min(1, dt * 5);
        if (C.held) C.p += dt / 1.6;
        drawBar(g, C.p);
        if (C.p >= 1) nextStep();
        cy += C.dip * 60;
      }

      if (s === 4) {
        C.tm += dt;
        if (C.tm > 3.2) nextStep();
      }

      if (s === 5 && C.sub === 1) {
        if (C.held) C.p += dt / 2;
        drawBar(g, C.p);
        if (C.p >= 1) nextStep();
      }

      if (s === 6) {
        C.tm += dt;
        if (C.tm > 2.6 && !C.dn) {
          C.dn = 1;
          makePattern(C);
          syncUI();
        }
        drawFinalShirt(g, C);
        return;
      }

      g.fillStyle = s >= 2 ? '#dcd6f5' : '#f7f3ff';
      g.beginPath();
      if (C.sty === 'stripe') g.rect(85, 100, 190, 170);
      else g.arc(cx, cy, R, 0, 2 * PI);
      g.fill();

      C.cols.forEach((k, w) => {
        if (!k) return;
        k.t = Math.min(1, k.t + dt * 1.2);
        g.save();
        traceWedge(g, cx, cy, R, w);
        g.clip();
        const rr = (1 - (1 - k.t) ** 3) * R * 1.7;
        const gr = g.createRadialGradient(k.x, k.y, 0, k.x, k.y, rr);
        gr.addColorStop(0, k.c);
        gr.addColorStop(0.7, k.c);
        gr.addColorStop(1, k.c + '00');
        g.fillStyle = gr;
        g.fillRect(0, 0, 360, 360);
        g.restore();
      });

      drawFoldLines(g, cx, cy, R);

      for (let i = 0; i < 3; i++) {
        if (!C.bands[i]) continue;
        C.bt[i] = Math.min(1, C.bt[i] + dt * 4);
        let off = 0;
        let al = 1;
        if (s === 5 && C.cut[i]) {
          C.ct[i] += dt;
          if (C.ct[i] > 0.5) continue;
          al = 1 - C.ct[i] * 2;
          off = C.ct[i] * 60;
        }
        const bs = C.sty;
        const a = bs === 'stripe' ? PI / 2 : bs === 'bull' ? 0 : (i * PI) / 3;
        const bx = bs === 'stripe' ? (i - 1) * 60 : 0;
        const by = bs === 'bull' ? (i - 1) * 38 : 0;
        const L = bs === 'bull' ? Math.sqrt(R * R - by * by) * 1.02 : R * 1.03;
        const ex = Math.cos(a) * L;
        const ey = Math.sin(a) * L;
        g.globalAlpha = al;
        g.strokeStyle = '#ff6fb0';
        g.lineWidth = 5 * (1 + 0.7 * Math.sin(C.bt[i] * PI));
        g.beginPath();
        g.moveTo(cx + bx - ex - off * Math.sin(a), cy + by - ey + off * Math.cos(a));
        g.lineTo(cx + bx + ex + off * Math.sin(a), cy + by + ey - off * Math.cos(a));
        g.stroke();
        g.globalAlpha = 1;
      }

      if (s === 2) {
        g.fillStyle = 'rgba(90,160,255,.55)';
        g.beginPath();
        g.moveTo(0, 255);
        for (let x = 0; x <= 360; x += 20) g.lineTo(x, 255 + Math.sin(x / 30 + C.at * 3) * 4);
        g.lineTo(360, 345);
        g.lineTo(0, 345);
        g.fill();
        if (C.held) {
          g.fillStyle = 'rgba(255,255,255,.6)';
          for (let i = 0; i < 7; i++) {
            g.beginPath();
            g.arc(120 + i * 20, 340 - ((C.tm * 70 + i * 40) % 90), 3 + (i % 3), 0, 2 * PI);
            g.fill();
          }
        }
      }

      if (s === 4) {
        g.save();
        g.beginPath();
        g.arc(cx, cy, R + 8, 0, 2 * PI);
        g.fillStyle = 'rgba(255,255,255,.2)';
        g.fill();
        g.clip();
        const o = ((C.tm * 90) % 300) - 60;
        const sh = g.createLinearGradient(cx - R + o - 50, 0, cx - R + o + 50, 0);
        sh.addColorStop(0, 'rgba(255,255,255,0)');
        sh.addColorStop(0.5, 'rgba(255,255,255,.55)');
        sh.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sh;
        g.fillRect(0, 0, 360, 360);
        g.restore();
        g.strokeStyle = '#fff';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(310, 55, 26, 0, 2 * PI);
        g.stroke();
        g.beginPath();
        g.moveTo(310, 55);
        g.lineTo(310 + Math.cos(C.tm * 9) * 20, 55 + Math.sin(C.tm * 9) * 20);
        g.stroke();
        g.fillStyle = '#fff';
        g.font = '12px sans-serif';
        g.fillText('6-8 hrs', 290, 98);
      }

      if (s === 5 && C.sub === 1) {
        if (C.held) {
          g.strokeStyle = 'rgba(130,195,255,.75)';
          g.lineWidth = 3;
          for (let i = 0; i < 16; i++) {
            const x = 60 + i * 16;
            const y = (C.at * 320 + i * 37) % 360;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x, y + 26);
            g.stroke();
          }
        }
        C.cols.forEach((k, w) => {
          if (!k) return;
          g.globalAlpha = Math.max(0, 1 - C.p);
          g.fillStyle = k.c;
          g.beginPath();
          g.arc(cx + (w - 2.5) * 30, cy + R + ((C.at * 90 + w * 30) % 110), 5, 0, 2 * PI);
          g.fill();
          g.globalAlpha = 1;
        });
      }
    };

    const drawCord = (g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, c: string) => {
      g.lineCap = 'round';
      g.strokeStyle = c;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.3)';
      g.setLineDash([3, 5]);
      g.stroke();
      g.setLineDash([]);
    };

    const drawKnot = (g: CanvasRenderingContext2D, x: number, y: number, c: string) => {
      g.save();
      g.translate(x, y);
      g.rotate(0.45);
      g.fillStyle = c;
      g.fillRect(-22, -8, 44, 16);
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 2;
      g.setLineDash([3, 4]);
      g.beginPath();
      g.moveTo(-16, -1);
      g.lineTo(16, -1);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    };

    const drawBraceFrame = (g: CanvasRenderingContext2D, dt: number) => {
      const C = runtimeRef.current;
      const s = C.step;
      C.at += dt;
      g.fillStyle = '#201331';
      g.fillRect(0, 0, 360, 360);
      g.fillStyle = 'rgba(255,255,255,.04)';
      for (let i = 0; i < 360; i += 12) g.fillRect(0, i, 360, 3);
      if (C.shake > 0) C.shake -= dt;

      g.save();
      g.translate(C.shake > 0 ? Math.sin(C.shake * 70) * 5 : 0, 0);

      if (s === 0) {
        for (let i = 0; i < 4; i++) {
          const cut = C.bc[i];
          if (cut) C.bct[i] += dt;
          const y2 = cut ? 300 : 350;
          drawCord(g, CORD_X[i], 20, CORD_X[i], y2, CORD_COLORS[i]);
          if (cut) {
            g.font = '26px serif';
            g.fillText('✂️', CORD_X[i] - 14, y2 + Math.sin(C.bct[i] * 25) * 4 + 12);
          }
        }
      } else {
        C.px = C.px || CORD_X.slice();
        C.ord.forEach((id, k) => {
          C.px![id] += (CORD_X[k] - C.px![id]) * Math.min(1, dt * 9);
        });
        const top = C.sub || s > 1;
        if (s === 1 && C.sub) C.tm += dt;

        for (let i = 0; i < 4; i++) {
          const x = C.px[i];
          drawCord(g, x, top ? 64 : 20, x, 320, CORD_COLORS[i]);
          if (top) {
            g.strokeStyle = CORD_COLORS[i];
            g.lineWidth = 7;
            g.beginPath();
            g.moveTo(180, 40);
            g.lineTo(x, 64);
            g.stroke();
          }
        }

        if (top) {
          const k = s === 1 ? Math.min(1, C.tm * 3) : 1;
          g.strokeStyle = '#d9c7a0';
          g.lineWidth = 7;
          g.beginPath();
          g.arc(180, 28, 16 * k, 0, 2 * PI);
          g.stroke();
          g.fillStyle = 'rgba(255,214,102,.75)';
          g.fillRect(140, 34, 80, 18 * k);
        }

        C.knots.forEach((k) => drawKnot(g, CORD_X[k.c], 72 + k.r * 20 + k.c * 6, k.col));

        if (s === 2) {
          const y = 72 + C.row * 20 + (C.ki + 1) * 6;
          const lid = C.ord[C.ki];
          g.fillStyle = '#fff';
          g.font = '22px serif';
          g.fillText('★', C.px[lid] - 9, 56);
          if (!C.anim) {
            g.strokeStyle = '#fff';
            g.globalAlpha = 0.5 + 0.5 * Math.sin(C.at * 8);
            g.lineWidth = 3;
            g.beginPath();
            g.arc(CORD_X[C.ki + 1], y, 22, 0, 2 * PI);
            g.stroke();
            g.globalAlpha = 1;
          }
          if (C.anim) {
            const a = C.anim;
            a.t += dt;
            const kx = C.px[lid];
            const tx = CORD_X[a.tgt];
            const yy = 72 + C.row * 20 + a.tgt * 6;
            g.strokeStyle = CORD_COLORS[lid];
            g.lineWidth = 7;
            g.beginPath();
            g.moveTo(kx, yy - 26);
            g.bezierCurveTo(kx + 20, yy - 50, tx + 20, yy - 44, tx, yy - 8);
            g.stroke();
            for (let l = 0; l < 2; l++) {
              const ph = Math.max(0, Math.min(1, (a.t - l * 0.3) * 3));
              if (ph > 0) {
                g.beginPath();
                g.arc(tx, yy, 16 - ph * 6, 0, ph * 2 * PI);
                g.stroke();
              }
            }
            if (a.t > 0.75) {
              C.knots.push({ c: a.tgt, r: C.row, col: CORD_COLORS[lid] });
              const k = C.ki;
              [C.ord[k], C.ord[k + 1]] = [C.ord[k + 1], C.ord[k]];
              C.ki++;
              C.anim = null;
              if (C.ki === 3) {
                C.ki = 0;
                C.row++;
                if (C.row >= 6) {
                  C.step = 3;
                  C.tm = 0;
                  C.sub = 0;
                  syncUI();
                }
              }
            }
          }
        }

        if ((s >= 3 && C.sub) || s >= 4) {
          C.tm += dt;
          g.fillStyle = '#e9d8a6';
          g.beginPath();
          g.arc(180, 326, Math.min(14, C.tm * 40), 0, 2 * PI);
          g.fill();
        }

        if (s >= 4) {
          for (let i = 0; i < 8; i++) {
            g.globalAlpha = 0.5 + 0.5 * Math.sin(C.at * 4 + i * 1.7);
            g.font = '22px serif';
            g.fillText('✨', 20 + ((i * 89) % 300), 90 + ((i * 57) % 220));
            g.globalAlpha = 1;
          }
        }
      }

      g.restore();
    };

    const handlePointer = (e: PointerEvent, down: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) * 360) / rect.width;
      const y = ((e.clientY - rect.top) * 360) / rect.height;
      const C = runtimeRef.current;
      const s = C.step;

      if (C.t === 'dye') {
        if (!C.sty) return;
        if (s === 0 && C.sty !== 'spiral') {
          if (C.held && C.la2) C.a += Math.hypot(x - C.la2.x, y - C.la2.y) / 60;
          C.la2 = { x, y };
          C.p = Math.min(1, C.a / (5 * PI));
          if (C.p >= 1) nextStep();
        } else if (s === 0) {
          const a = Math.atan2(y - 185, x - 180);
          if (C.held && C.la !== null) {
            let d = a - C.la;
            if (d > PI) d -= 2 * PI;
            if (d < -PI) d += 2 * PI;
            if (d > 0) C.a += d;
          }
          C.la = a;
          C.p = Math.min(1, C.a / (5 * PI));
          if (C.p >= 1) nextStep();
        } else if (down && s === 1) {
          const n = C.bands.indexOf(0);
          if (n >= 0) {
            C.bands[n] = 1;
            C.bt[n] = 0;
            if (n === 2) scheduleTimeout(nextStep, 800);
          }
        } else if (down && s === 3) {
          const dx = x - 180;
          const dy = y - 185;
          if (Math.hypot(dx, dy) < 135) {
            const w = getDyeRegion(x, y);
            if (w < 0) return;
            C.cols[w] = { c: DYE_COLORS[C.pick], t: 0, x, y };
            if (C.cols.every(Boolean)) {
              scheduleTimeout(() => {
                if (runtimeRef.current.step === 3) nextStep();
              }, 1800);
            }
          }
        } else if (down && s === 5 && C.sub === 0) {
          const n = C.cut.indexOf(0);
          if (n >= 0) {
            C.cut[n] = 1;
            C.ct[n] = 0;
            if (n === 2) C.sub = 1;
          }
        }
      } else if (down) {
        if (s === 0) {
          const n = C.bc.indexOf(0);
          if (n >= 0) {
            C.bc[n] = 1;
            C.bct[n] = 0;
            if (n === 3) scheduleTimeout(nextStep, 900);
          }
        } else if (s === 1) {
          if (!C.sub) {
            C.sub = 1;
            C.tm = 0;
            scheduleTimeout(() => {
              if (runtimeRef.current.step === 1) nextStep();
            }, 1300);
          }
        } else if (s === 2) {
          if (C.anim) return;
          const t = C.ki + 1;
          if (Math.abs(x - CORD_X[t]) < 38) C.anim = { t: 0, tgt: t };
          else {
            C.mist++;
            C.shake = 0.4;
          }
        } else if (s === 3 && !C.sub) {
          C.sub = 1;
          C.tm = 0;
          scheduleTimeout(() => {
            if (runtimeRef.current.step === 3) nextStep();
          }, 1200);
        }
      }
    };

    const canvas = canvasRef.current;
    if (!canvas) return;

    const onDown = (e: PointerEvent) => {
      runtimeRef.current.held = 1;
      handlePointer(e, true);
    };
    const onMove = (e: PointerEvent) => handlePointer(e, false);
    const onUp = () => {
      runtimeRef.current.held = 0;
      runtimeRef.current.la = null;
      runtimeRef.current.la2 = null;
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onUp);

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - lastTime) / 1000 || 0.016);
      lastTime = t;
      const g = canvas.getContext('2d');
      if (!g) return;
      if (runtimeRef.current.t === 'dye') drawDyeFrame(g, dt);
      else drawBraceFrame(g, dt);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((id) => clearTimeout(id));
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onUp);
    };
  }, []);

  const C = runtimeRef.current;
  const finished = C.t === 'dye' ? Boolean(C.dn) : C.step >= 4;
  const stars = computeStars(C);
  const instruction =
    C.t === 'dye' && !C.sty
      ? 'Choose a tie-dye style:'
      : finished
      ? `Done! ${'⭐'.repeat(stars)} quality.`
      : C.t === 'dye' && C.step === 0 && C.sty
      ? MSG0[C.sty]
      : MSG[C.t][Math.min(C.step, MSG[C.t].length - 1)];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={C.t === 'dye' ? 'Tie-dye workshop' : 'Hemp bracelet bench'}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#35234A] bg-[#1C1226] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-[#F8F4FC]">
            {C.t === 'dye' ? '🌈 Tie-dye workshop' : '📿 Hemp bracelet bench'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#35234A] text-[#C4B5D6] transition-colors hover:bg-[#2A1C3A] hover:text-white focus-visible:outline-2 focus-visible:outline-[#F59E0B]"
            aria-label="Close workshop"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-3 min-h-[44px] text-sm leading-relaxed text-[#C4B5D6]">{instruction}</p>

        <canvas
          ref={canvasRef}
          width={360}
          height={360}
          className="mx-auto block w-full max-w-[360px] touch-none rounded-xl border border-[#35234A] bg-[#1B112A]"
        />

        <div className="mt-4">
          {C.t === 'dye' && !C.sty && (
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(STY) as DyeStyle[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    C.sty = k;
                    C.cols = Array(STY[k].n).fill(null);
                    syncUI();
                  }}
                  className="min-h-[44px] rounded-xl border border-[#35234A] bg-[#261935] px-3 py-2 text-sm font-semibold text-[#F8F4FC] transition-colors hover:border-[#F59E0B] hover:bg-[#322146]"
                >
                  {STY[k].e} {STY[k].name}
                </button>
              ))}
            </div>
          )}

          {C.t === 'dye' && C.step === 3 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {DYE_COLORS.map((c, idx) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Select dye color ${idx + 1}`}
                  onClick={() => {
                    C.pick = idx;
                    syncUI();
                  }}
                  style={{ backgroundColor: c }}
                  className={`h-10 w-10 rounded-lg transition-transform ${
                    C.pick === idx ? 'scale-110 ring-3 ring-white' : 'opacity-85 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}

          {finished && (
            <button
              type="button"
              onClick={() => onComplete(C.t === 'dye' ? stars * 2 : stars * 8, stars * 2)}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#F43F5E] to-[#7C3AED] px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-95"
            >
              Collect {C.t === 'dye' ? `${stars * 2} tie-dyes` : `${stars * 8} bracelets`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
