import { useEffect, useRef } from "react";

// A 3D network (nodes on a sphere, nearest-neighbour links, packets travelling
// along them) drawn on a 2D canvas with a small perspective projection.
// No WebGL and no dependencies: ~160 nodes is cheap to project every frame.

const NODE_COUNT = 160;
const LINKS_PER_NODE = 3;
const PACKET_COUNT = 16;
const LABELS = ["rust", "postgres", "docker", "nginx", "linux", "react", "elixir", "zabbix", "cloudflare", "active-directory", "proxmox", "axum"];
const CAMERA = 3.2;

function hexToRgb(value, fallback = [140, 231, 195]) {
  const hex = value.trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return fallback;
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function buildGraph() {
  const nodes = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < NODE_COUNT; i++) {
    const y = 1 - (i / (NODE_COUNT - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const radius = 0.82 + Math.random() * 0.3;
    nodes.push({ x: Math.cos(theta) * ring * radius, y: y * radius, z: Math.sin(theta) * ring * radius, label: null });
  }
  LABELS.forEach((label, i) => { nodes[Math.floor((i + 0.5) * (NODE_COUNT / LABELS.length))].label = label; });

  const seen = new Set();
  const edges = [];
  nodes.forEach((a, i) => {
    nodes
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
      .filter(({ j }) => j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, LINKS_PER_NODE)
      .forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
      });
  });
  return { nodes, edges };
}

export default function HeroScene() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [r, g, b] = hexToRgb(getComputedStyle(document.documentElement).getPropertyValue("--accent"));
    const tint = (alpha) => `rgba(${r},${g},${b},${alpha})`;
    const { nodes, edges } = buildGraph();
    const packets = Array.from({ length: PACKET_COUNT }, () => ({ edge: Math.floor(Math.random() * edges.length), t: Math.random(), speed: 0.004 + Math.random() * 0.008 }));
    const projected = nodes.map(() => ({ x: 0, y: 0, depth: 0, scale: 1 }));

    let width = 0, height = 0, frame = 0, running = false;
    let rotY = 0.6, rotX = -0.25;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      const hero = canvas.parentElement;
      const scroll = Math.min(Math.max(window.scrollY / Math.max(hero.offsetHeight, 1), 0), 1);
      const mobile = width < 760;

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      if (!reduceMotion) rotY += 0.0018;
      const ay = rotY + pointer.x * 0.5 + scroll * 1.6;
      const ax = rotX + pointer.y * 0.35 + scroll * 0.5;
      const cosY = Math.cos(ay), sinY = Math.sin(ay), cosX = Math.cos(ax), sinX = Math.sin(ax);

      const radius = Math.min(width, height) * (mobile ? 0.46 : 0.4) * (1 + scroll * 0.9);
      const cx = width * (mobile ? 0.62 : 0.66);
      const cy = height * (mobile ? 0.32 : 0.48) - scroll * height * 0.12;
      const fade = 1 - scroll * 0.85;

      nodes.forEach((n, i) => {
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.x * sinY + n.z * cosY;
        const y2 = n.y * cosX - z1 * sinX;
        const z2 = n.y * sinX + z1 * cosX;
        const scale = CAMERA / (CAMERA - z2);
        const p = projected[i];
        p.x = cx + x1 * radius * scale;
        p.y = cy + y2 * radius * scale;
        p.depth = (z2 + 1.15) / 2.3; // 0 = far, 1 = near
        p.scale = scale;
      });

      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      edges.forEach(([i, j]) => {
        const a = projected[i], c = projected[j];
        const depth = (a.depth + c.depth) / 2;
        ctx.strokeStyle = tint((0.04 + depth * 0.22) * fade);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
      });

      projected.forEach((p) => {
        ctx.fillStyle = tint((0.15 + p.depth * 0.75) * fade);
        ctx.beginPath(); ctx.arc(p.x, p.y, 0.7 + p.depth * 1.9, 0, Math.PI * 2); ctx.fill();
      });

      packets.forEach((packet) => {
        if (!reduceMotion) packet.t += packet.speed;
        if (packet.t > 1) { packet.t = 0; packet.edge = Math.floor(Math.random() * edges.length); }
        const [i, j] = edges[packet.edge];
        const a = projected[i], c = projected[j];
        const x = a.x + (c.x - a.x) * packet.t, y = a.y + (c.y - a.y) * packet.t;
        const depth = a.depth + (c.depth - a.depth) * packet.t;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 7 + depth * 6);
        glow.addColorStop(0, tint(0.9 * fade * (0.3 + depth)));
        glow.addColorStop(1, tint(0));
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, 7 + depth * 6, 0, Math.PI * 2); ctx.fill();
      });

      ctx.font = "500 11px ui-monospace, SFMono-Regular, Consolas, monospace";
      nodes.forEach((n, i) => {
        const p = projected[i];
        if (!n.label || p.depth < 0.62) return;
        const alpha = Math.min((p.depth - 0.62) * 3.2, 1) * fade;
        ctx.fillStyle = tint(alpha);
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(237,245,244,${alpha * 0.85})`;
        ctx.fillText(n.label, p.x + 9, p.y + 4);
      });
    };

    const loop = () => { draw(); frame = requestAnimationFrame(loop); };
    const start = () => { if (!running && !reduceMotion) { running = true; frame = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(frame); };

    const onPointer = (event) => {
      pointer.tx = event.clientX / window.innerWidth - 0.5;
      pointer.ty = event.clientY / window.innerHeight - 0.5;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const visibility = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    const onResize = () => { resize(); if (reduceMotion) draw(); };

    resize();
    draw();
    visibility.observe(canvas);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      visibility.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas className="hero-scene" ref={canvasRef} aria-hidden="true" />;
}
