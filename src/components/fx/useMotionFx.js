import { useEffect, useRef } from "react";

// Page-level motion for the home page. One requestAnimationFrame loop drives
// everything through CSS variables / classes (see styles/fx.css):
//   reveal-on-scroll (3D) · header shrink/hide · nav scroll-spy indicator ·
//   smoothed card tilt · hero-wide portrait perspective · velocity marquees ·
//   image parallax · timeline drawing · magnetic buttons.
// Nothing runs when the visitor prefers reduced motion.

const REVEAL_GROUPS = [
  [".section-top", false],
  [".timeline > .job", true],
  [".projects-grid > .project", true],
  [".infra-layout > *", true],
  [".stack-grid > .stack-item", true],
  [".about-grid > *", true],
  [".contact-inner > *", true],
];
const TILT = ".project, .stack-item";
const MAGNETIC = ".nav-contact, .hero-actions .button, .contact .button";
const SPY_IDS = ["experience", "projects", "stack", "about", "contact", "infra"];
const SCRAMBLE = "!<>-_\\/[]{}=+*^?#01";
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// Titles that "decode" when their block appears.
const DECODE = ".section-index, h2 .w, h3, .job-period, .project-number > span, .terminal-title span, .principles span";
const busy = new WeakSet();

// Scrambles one text node and resolves it left to right. It mutates the node
// React owns and restores the same text; if React changes the text meanwhile
// (language switch), it stops and leaves React's value.
// `total` frames of 32ms each: 20 ≈ 0.65s (nav hover), 42 ≈ 1.35s (titles).
function scrambleNode(node, total = 20) {
  if (busy.has(node)) return;
  const label = node.nodeValue;
  if (!label || !label.trim()) return;
  busy.add(node);
  let frame = 0, written = label;
  const tick = () => {
    if (node.nodeValue !== written) { busy.delete(node); return; }
    frame++;
    const solved = Math.floor((frame / total) * label.length);
    written = frame >= total ? label : label.split("").map((ch, i) => (i < solved || ch === " " ? ch : SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)])).join("");
    node.nodeValue = written;
    if (frame < total) setTimeout(tick, 32);
    else busy.delete(node);
  };
  tick();
}

function scrambleText(el, total) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) scrambleNode(node, total);
}

function scramble(link) {
  const node = link.firstChild;
  if (node?.nodeType === Node.TEXT_NODE) scrambleNode(node);
}


export function useMotionFx(deps = []) {
  const cache = useRef({ jobs: [], images: [], marquees: [], spy: [], magnets: [] });

  // Reveal + element caches: re-run when content changes (language, "show more").
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    document.documentElement.classList.add("fx");
    const timers = [];

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add("in");
        observer.unobserve(el);
        // Once the entrance has finished, hand `transform` over to the tilt.
        const delay = Number(el.style.getPropertyValue("--d") || 0) * 110;
        timers.push(setTimeout(() => el.classList.add("settled"), 1200 + delay));
      });
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });

    REVEAL_GROUPS.forEach(([selector, stagger]) => {
      document.querySelectorAll(selector).forEach((el, index) => {
        if (el.hasAttribute("data-reveal") || el.closest("[hidden]")) return;
        el.setAttribute("data-reveal", "");
        if (stagger) el.style.setProperty("--d", String(index % 4));
      });
    });
    // Observe everything still hidden, including elements tagged by a previous
    // run whose observer was disconnected (otherwise they would never appear).
    document.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => observer.observe(el));

    // Titles decode every time they come into view (not only on the first
    // reveal), so one scrolled past quickly still builds when you come back.
    const decoder = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const block = entry.target.closest("[data-reveal]");
        const delay = block ? Number(block.style.getPropertyValue("--d") || 0) * 110 : 0;
        timers.push(setTimeout(() => scrambleText(entry.target, 42), 120 + delay));
      });
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(`[data-reveal] :is(${DECODE})`).forEach((el) => decoder.observe(el));

    cache.current = {
      jobs: [...document.querySelectorAll(".job")],
      images: [...document.querySelectorAll(".project-preview img")],
      marquees: [...document.querySelectorAll(".marquee-track")].map((el) => ({ el, offset: 0, dir: el.dataset.dir === "right" ? 1 : -1 })),
      spy: SPY_IDS.map((id) => [document.getElementById(id), document.querySelector(`.nav a[href="#${id}"]`)]).filter(([s, l]) => s && l),
      magnets: [...document.querySelectorAll(MAGNETIC)].map((el) => ({ el, x: 0, y: 0 })),
    };

    return () => { observer.disconnect(); decoder.disconnect(); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // The loop and listeners: set up once.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const root = document.documentElement;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const header = document.querySelector(".header");
    const nav = document.querySelector(".nav");
    const hero = document.querySelector(".hero");
    const portrait = document.querySelector(".portrait-panel");

    // Hero labels decode on load, alongside the headline flip.
    const heroDecode = setTimeout(() => document.querySelectorAll(".hero-copy .eyebrow, .portrait-label, .portrait-caption strong").forEach((t) => scrambleText(t, 45)), 250);

    const pointer = { x: -100, y: -100, inside: false };
    const hero3d = { x: 0, y: 0 };
    const tilts = new Map(); // element -> { x, y, p, tx, ty, tp } (rotations + sideways push)
    const driven = new Set(); // elements the pointer is currently moving
    let navHover = null, lastY = window.scrollY, velocity = 0, raf = 0, tick = 0;

    const placeIndicator = (link) => {
      if (!nav) return;
      if (!link || window.innerWidth <= 760) { nav.style.setProperty("--iw", "0px"); return; }
      nav.style.setProperty("--ix", `${link.offsetLeft}px`);
      nav.style.setProperty("--iw", `${link.offsetWidth}px`);
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const { jobs, images, marquees, spy, magnets } = cache.current;
      const y = window.scrollY, vh = window.innerHeight;
      const delta = y - lastY; lastY = y;
      velocity = lerp(velocity, delta, 0.12);

      // Failsafe: content above the fold line must never stay invisible.
      if (++tick % 20 === 0) {
        document.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => {
          if (el.closest("[hidden]")) return;
          if (el.getBoundingClientRect().top < vh * 0.95) {
            el.classList.add("in");
            setTimeout(() => el.classList.add("settled"), 1200);
          }
        });
      }

      // Scroll progress + hero parallax.
      const max = root.scrollHeight - vh;
      root.style.setProperty("--progress", max > 0 ? (y / max).toFixed(4) : "0");
      if (hero) hero.style.setProperty("--hp", clamp(y / hero.offsetHeight, 0, 1).toFixed(4));

      // Header: floating capsule tightens once scrolled (always visible).
      if (header) header.classList.toggle("is-scrolled", y > 24);

      // Scroll-spy: the last section whose top passed 40% of the viewport.
      let active = null;
      spy.forEach(([section, link]) => { if (section.getBoundingClientRect().top <= vh * 0.4) active = link; });
      spy.forEach(([, link]) => link.classList.toggle("is-active", link === active));
      placeIndicator(navHover || active);

      // Timeline drawing.
      jobs.forEach((job) => {
        const rect = job.getBoundingClientRect();
        job.style.setProperty("--line", clamp((vh * 0.7 - rect.top) / rect.height, 0, 1).toFixed(4));
      });

      // Image parallax inside project previews.
      images.forEach((img) => {
        const rect = img.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > vh) return;
        img.style.translate = `0 ${(((rect.top + rect.height / 2) / vh) - 0.5) * -26}px`;
      });

      // Marquees: base drift plus scroll velocity, skewed by speed.
      marquees.forEach((m) => {
        if (Math.abs(velocity) > 0.4) m.dir = Math.sign(velocity) * (m.el.dataset.dir === "right" ? 1 : -1);
        m.offset += m.dir * (0.6 + Math.abs(velocity) * 0.35);
        const half = m.el.scrollWidth / 2 || 1;
        if (m.offset <= -half) m.offset += half;
        if (m.offset > 0) m.offset -= half;
        m.el.style.transform = `translate3d(${m.offset.toFixed(1)}px,0,0) skewX(${clamp(-velocity * 0.4, -14, 14).toFixed(2)}deg)`;
      });

      // Card tilt, smoothed in JS (no CSS transition → no glitch on fast moves).
      // Elements not driven by the current pointer ease back to rest.
      tilts.forEach((state, el) => {
        if (!driven.has(el)) { state.tx = 0; state.ty = 0; state.tp = 0; }
        state.x = lerp(state.x, state.tx, 0.12); state.y = lerp(state.y, state.ty, 0.12); state.p = lerp(state.p, state.tp, 0.12);
        el.style.setProperty("--rx", `${state.x.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${state.y.toFixed(2)}deg`);
        el.style.setProperty("--tpx", `${state.p.toFixed(2)}px`);
        el.style.setProperty("--sc", (1 - Math.min(Math.abs(state.p), 14) * 0.0022).toFixed(4));
        if (!driven.has(el) && Math.abs(state.x) < 0.02 && Math.abs(state.y) < 0.02 && Math.abs(state.p) < 0.05) {
          ["--rx", "--ry", "--tpx", "--sc"].forEach((v) => el.style.removeProperty(v));
          tilts.delete(el);
        }
      });

      // Portrait follows the pointer anywhere over the hero.
      if (portrait && hero) {
        const rect = hero.getBoundingClientRect();
        const over = pointer.inside && pointer.y >= rect.top && pointer.y <= rect.bottom;
        const tx = over ? clamp((pointer.x / window.innerWidth - 0.5) * 2, -1, 1) : 0;
        const ty = over ? clamp(((pointer.y - rect.top) / rect.height - 0.5) * 2, -1, 1) : 0;
        hero3d.x = lerp(hero3d.x, tx, 0.07); hero3d.y = lerp(hero3d.y, ty, 0.07);
        hero.style.setProperty("--pnx", hero3d.x.toFixed(4));
        hero.style.setProperty("--pny", hero3d.y.toFixed(4));
      }

      // Magnetic buttons.
      if (fine) {
        magnets.forEach((m) => {
          // Measure the resting position (minus our own offset) so the pull
          // never feeds back, and only react while the pointer is on the
          // button itself: neighbours must never slide over each other.
          const rect = m.el.getBoundingClientRect();
          const left = rect.left - m.x, top = rect.top - m.y, pad = 4;
          const near = pointer.x >= left - pad && pointer.x <= left + rect.width + pad && pointer.y >= top - pad && pointer.y <= top + rect.height + pad;
          const dx = pointer.x - (left + rect.width / 2), dy = pointer.y - (top + rect.height / 2);
          const tx = near ? clamp(dx * 0.18, -6, 6) : 0, ty = near ? clamp(dy * 0.25, -5, 5) : 0;
          m.x = lerp(m.x, tx, 0.18); m.y = lerp(m.y, ty, 0.18);
          m.el.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
        });
      }
    };

    const onPointer = (event) => {
      pointer.x = event.clientX; pointer.y = event.clientY; pointer.inside = true;
      const card = fine ? event.target.closest?.(TILT) : null;
      driven.clear();
      if (card) {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width - 0.5, py = (event.clientY - rect.top) / rect.height - 0.5;
        const drive = (el, tx, ty, tp) => {
          const state = tilts.get(el) || { x: 0, y: 0, p: 0, tx: 0, ty: 0, tp: 0 };
          Object.assign(state, { tx, ty, tp });
          tilts.set(el, state);
          driven.add(el);
        };
        if (card.matches(".project")) {
          // Project cards: the one under the cursor stays still; its neighbours
          // in the same row lean away from it and follow the pointer.
          const cx = rect.left + rect.width / 2;
          [...card.parentElement.children].forEach((sib) => {
            if (sib === card || !sib.matches(".project")) return;
            const r = sib.getBoundingClientRect();
            if (Math.abs(r.top - rect.top) > rect.height * 0.5) return; // other rows stay put
            const dir = Math.sign(r.left + r.width / 2 - cx);
            drive(sib, -py * 6, dir * 9 + px * 8, dir * 12);
          });
        } else {
          drive(card, -py * 12, px * 14, 0);
        }
        card.style.setProperty("--mx", `${((px + 0.5) * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${((py + 0.5) * 100).toFixed(1)}%`);
      }
      document.querySelectorAll(".glare-on").forEach((el) => { if (el !== card) el.classList.remove("glare-on"); });
      if (card) card.classList.add("glare-on");
    };
    const onLeave = () => { pointer.inside = false; driven.clear(); document.querySelectorAll(".glare-on").forEach((el) => el.classList.remove("glare-on")); };
    const onNavOver = (event) => {
      const link = event.target.closest?.(".nav a");
      if (!link) return;
      navHover = link;
      if (fine) scramble(link);
    };
    const onNavOut = () => { navHover = null; };

    window.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    nav?.addEventListener("pointerover", onNavOver);
    nav?.addEventListener("pointerleave", onNavOut);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(heroDecode);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      nav?.removeEventListener("pointerover", onNavOver);
      nav?.removeEventListener("pointerleave", onNavOut);
      root.classList.remove("fx");
    };
  }, []);
}
