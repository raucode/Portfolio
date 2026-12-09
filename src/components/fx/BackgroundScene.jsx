import { useEffect, useRef } from "react";

// Full-page 3D network behind the whole site (fixed canvas, 2D context with a
// perspective projection — no WebGL, no dependencies).
// The same 160 nodes morph between three formations as you scroll:
//   sphere (network) · helix (timeline / stack) · wave grid (projects / about)
// Each section declares where the formation sits and how bright it is.

const N = 160;
const CAMERA = 4;
const LABELS = ["rust", "postgres", "docker", "nginx", "linux", "react", "elixir", "zabbix", "cloudflare", "active-directory", "proxmox", "axum"];
const GRID_COLS = 16, GRID_ROWS = 10; // 16 × 10 = N

// shape: 0 sphere, 1 helix, 2 wave · cx/cy: centre as a fraction of the viewport
const SECTIONS = {
  top:        { shape: 0, cx: 0.66, cy: 0.5,  size: 1.0,  alpha: 1.0 },
  experience: { shape: 1, cx: 0.84, cy: 0.5,  size: 0.95, alpha: 0.5 },
  projects:   { shape: 2, cx: 0.5,  cy: 0.72, size: 1.3,  alpha: 0.42 },
  infra:      { shape: 0, cx: 0.5,  cy: 0.5,  size: 1.15, alpha: 0.4 },
  stack:      { shape: 1, cx: 0.1,  cy: 0.5,  size: 0.95, alpha: 0.4 },
  about:      { shape: 2, cx: 0.5,  cy: 0.78, size: 1.25, alpha: 0.45 },
  contact:    { shape: 0, cx: 0.82, cy: 0.45, size: 0.8,  alpha: 0.5 },
};
const SHAPE_TILT = [-0.25, 0.12, -0.95];

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function hexToRgb(value) {
  const hex = value.trim().replace("#", "");
  return /^[0-9a-f]{6}$/i.test(hex) ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) : [140, 231, 195];
}

function buildFormations() {
  const sphere = [], helix = [], grid = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, ring = Math.sqrt(1 - y * y), r = 0.82 + Math.random() * 0.3;
    sphere.push([Math.cos(golden * i) * ring * r, y * r, Math.sin(golden * i) * ring * r]);

    const strand = i % 2, k = Math.floor(i / 2), angle = k * 0.3 + strand * Math.PI;
    helix.push([Math.cos(angle) * 0.55, (k / (N / 2 - 1) - 0.5) * 3.2, Math.sin(angle) * 0.55]);

    const c = i % GRID_COLS, row = Math.floor(i / GRID_COLS);
    grid.push([(c / (GRID_COLS - 1) - 0.5) * 3.4, 0, (row / (GRID_ROWS - 1) - 0.5) * 2.1]);
  }

  const sphereEdges = [], seen = new Set();
  sphere.forEach((a, i) => {
    sphere.map((b, j) => [j, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2])
      .filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]).slice(0, 3)
      .forEach(([j]) => { const key = i < j ? `${i}-${j}` : `${j}-${i}`; if (!seen.has(key)) { seen.add(key); sphereEdges.push([i, j]); } });
  });
  const helixEdges = [];
  for (let i = 0; i + 2 < N; i++) helixEdges.push([i, i + 2]);
  for (let i = 0; i + 1 < N; i += 6) helixEdges.push([i, i + 1]);
  const gridEdges = [];
  for (let i = 0; i < N; i++) {
    if ((i % GRID_COLS) < GRID_COLS - 1) gridEdges.push([i, i + 1]);
    if (i + GRID_COLS < N) gridEdges.push([i, i + GRID_COLS]);
  }

  const labels = new Array(N).fill(null);
  LABELS.forEach((label, i) => { labels[Math.floor((i + 0.5) * (N / LABELS.length))] = label; });
  return { shapes: [sphere, helix, grid], edges: [sphereEdges, helixEdges, gridEdges], labels };
}

export default function BackgroundScene() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [r, g, b] = hexToRgb(getComputedStyle(document.documentElement).getPropertyValue("--accent"));
    const tint = (a) => `rgba(${r},${g},${b},${a})`;
    const { shapes, edges, labels } = buildFormations();
    const pts = Array.from({ length: N }, () => ({ x: 0, y: 0, d: 0 }));
    const packets = Array.from({ length: 18 }, () => ({ set: 0, edge: 0, t: Math.random(), speed: 0.004 + Math.random() * 0.009 }));
    packets.forEach((p) => { p.edge = Math.floor(Math.random() * edges[0].length); });

    let width = 0, height = 0, raf = 0, running = false, time = 0, anchors = [];
    let rot = 0.6, spin = 0, lastScroll = window.scrollY;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const view = { cx: 0.66, cy: 0.5, size: 1, alpha: 1, w: [1, 0, 0] };

    const measure = () => {
      anchors = [{ ...SECTIONS.top, at: window.innerHeight / 2 }];
      document.querySelectorAll("main > section[id]").forEach((el) => {
        const conf = SECTIONS[el.id];
        if (conf) anchors.push({ ...conf, at: el.offsetTop + el.offsetHeight / 2 });
      });
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measure();
    };

    // Blend the two anchors around the viewport centre.
    const target = () => {
      const centre = window.scrollY + height / 2;
      let a = anchors[0], c = anchors[0], f = 0;
      for (let i = 0; i < anchors.length - 1; i++) {
        if (centre >= anchors[i].at && centre <= anchors[i + 1].at) {
          a = anchors[i]; c = anchors[i + 1];
          f = smooth((centre - a.at) / Math.max(c.at - a.at, 1));
          break;
        }
        if (i === anchors.length - 2 && centre > anchors[i + 1].at) a = c = anchors[i + 1];
      }
      const w = [0, 0, 0]; w[a.shape] += 1 - f; w[c.shape] += f;
      return { cx: lerp(a.cx, c.cx, f), cy: lerp(a.cy, c.cy, f), size: lerp(a.size, c.size, f), alpha: lerp(a.alpha, c.alpha, f), w };
    };

    const draw = () => {
      time += 0.016;
      const goal = target();
      const k = reduceMotion ? 1 : 0.06;
      view.cx = lerp(view.cx, goal.cx, k); view.cy = lerp(view.cy, goal.cy, k);
      view.size = lerp(view.size, goal.size, k); view.alpha = lerp(view.alpha, goal.alpha, k);
      view.w = view.w.map((v, i) => lerp(v, goal.w[i], k));

      const delta = window.scrollY - lastScroll; lastScroll = window.scrollY;
      spin = lerp(spin, clamp(delta * 0.002, -0.06, 0.06), 0.1);
      pointer.x = lerp(pointer.x, pointer.tx, 0.05); pointer.y = lerp(pointer.y, pointer.ty, 0.05);
      if (!reduceMotion) rot += 0.0016 + spin;

      const mobile = width < 760;
      const [ws, wh, wg] = view.w;
      const ay = rot + pointer.x * 0.5;
      const ax = ws * SHAPE_TILT[0] + wh * SHAPE_TILT[1] + wg * SHAPE_TILT[2] + pointer.y * 0.3;
      const cosY = Math.cos(ay), sinY = Math.sin(ay), cosX = Math.cos(ax), sinX = Math.sin(ax);
      const radius = Math.min(width, height) * (mobile ? 0.5 : 0.38) * view.size;
      const cx = width * (mobile ? Math.min(Math.max(view.cx, 0.35), 0.65) : view.cx);
      const cy = height * view.cy;
      const fade = view.alpha * (mobile ? 0.6 : 1);

      for (let i = 0; i < N; i++) {
        const s = shapes[0][i], h = shapes[1][i], gpt = shapes[2][i];
        const wave = 0.16 * Math.sin(gpt[0] * 2.2 + time * 1.4) * Math.cos(gpt[2] * 2.4 + time);
        const x = s[0] * ws + h[0] * wh + gpt[0] * wg;
        const y = s[1] * ws + h[1] * wh + wave * wg;
        const z = s[2] * ws + h[2] * wh + gpt[2] * wg;
        const x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
        const y2 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
        const scale = CAMERA / (CAMERA - z2);
        pts[i].x = cx + x1 * radius * scale; pts[i].y = cy + y2 * radius * scale;
        pts[i].d = clamp((z2 + 1.4) / 2.8);
      }

      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      edges.forEach((set, si) => {
        const weight = view.w[si];
        if (weight < 0.02) return;
        set.forEach(([i, j]) => {
          const a = pts[i], c = pts[j];
          ctx.strokeStyle = tint((0.04 + (a.d + c.d) * 0.11) * fade * weight);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
        });
      });
      pts.forEach((p) => {
        ctx.fillStyle = tint((0.15 + p.d * 0.75) * fade);
        ctx.beginPath(); ctx.arc(p.x, p.y, 0.7 + p.d * 1.9, 0, Math.PI * 2); ctx.fill();
      });

      const dominant = view.w.indexOf(Math.max(...view.w));
      packets.forEach((p) => {
        if (!reduceMotion) p.t += p.speed * (1 + Math.abs(spin) * 30);
        if (p.t > 1 || p.set !== dominant) { p.t = p.t > 1 ? 0 : p.t; p.set = dominant; p.edge = Math.floor(Math.random() * edges[dominant].length); }
        const [i, j] = edges[p.set][p.edge];
        const a = pts[i], c = pts[j];
        const x = lerp(a.x, c.x, p.t), y = lerp(a.y, c.y, p.t), d = lerp(a.d, c.d, p.t), rad = 6 + d * 7;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, rad);
        glow.addColorStop(0, tint(0.9 * fade * (0.3 + d))); glow.addColorStop(1, tint(0));
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      });

      if (ws > 0.5) {
        ctx.font = "500 11px ui-monospace, SFMono-Regular, Consolas, monospace";
        labels.forEach((label, i) => {
          const p = pts[i];
          if (!label || p.d < 0.62) return;
          const a = Math.min((p.d - 0.62) * 3.2, 1) * fade * (ws - 0.5) * 2;
          ctx.fillStyle = tint(a); ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(237,245,244,${a * 0.85})`; ctx.fillText(label, p.x + 9, p.y + 4);
        });
      }
    };

    const loop = () => { draw(); raf = requestAnimationFrame(loop); };
    const start = () => { if (!running) { running = true; raf = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    const onPointer = (e) => { pointer.tx = e.clientX / window.innerWidth - 0.5; pointer.ty = e.clientY / window.innerHeight - 0.5; };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onScrollStatic = () => requestAnimationFrame(draw);
    const relayout = new ResizeObserver(measure);

    resize();
    draw();
    relayout.observe(document.body);
    window.addEventListener("resize", resize);
    if (reduceMotion) {
      window.addEventListener("scroll", onScrollStatic, { passive: true });
    } else {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);
      start();
    }
    return () => {
      stop();
      relayout.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScrollStatic);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas className="bg-scene" ref={canvasRef} aria-hidden="true" />;
}
