import { useEffect } from "react";

// Page-level motion for the home page, driven by CSS variables (see styles/fx.css):
//  - [data-reveal] elements enter in 3D when scrolled into view
//  - cards tilt toward the pointer with a soft glare
//  - --progress (scroll bar), --hp (hero parallax) and per-job --line (timeline)
// Everything is skipped when the visitor prefers reduced motion.

const REVEAL_GROUPS = [
  [".section-top", false],
  [".timeline > .job", true],
  [".projects-grid > .project", true],
  [".infra-layout > *", true],
  [".stack-grid > .stack-item", true],
  [".about-grid > *", true],
  [".contact-inner > *", true],
];
const TILT_TARGETS = ".project, .stack-item, .portrait-panel";
const MAX_TILT = 9; // degrees

export function useMotionFx(deps = []) {
  // Reveal on scroll: re-run when content changes (language, "show more").
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    document.documentElement.classList.add("fx");

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    REVEAL_GROUPS.forEach(([selector, stagger]) => {
      document.querySelectorAll(selector).forEach((el, index) => {
        if (el.hasAttribute("data-reveal")) return;
        if (el.closest("[hidden]")) return; // revealed later, once its container opens
        el.setAttribute("data-reveal", "");
        if (stagger) el.style.setProperty("--d", String(index % 4));
        observer.observe(el);
      });
    });

    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Scroll-linked variables and pointer tilt: set up once.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const root = document.documentElement;
    let ticking = false;

    const update = () => {
      ticking = false;
      const max = root.scrollHeight - window.innerHeight;
      root.style.setProperty("--progress", max > 0 ? (window.scrollY / max).toFixed(4) : "0");

      const hero = document.querySelector(".hero");
      if (hero) hero.style.setProperty("--hp", Math.min(window.scrollY / hero.offsetHeight, 1).toFixed(4));

      document.querySelectorAll(".job").forEach((job) => {
        const rect = job.getBoundingClientRect();
        const progress = (window.innerHeight * 0.7 - rect.top) / rect.height;
        job.style.setProperty("--line", Math.min(Math.max(progress, 0), 1).toFixed(4));
      });
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let current = null;
    const reset = (el) => { el.style.setProperty("--ang", "0deg"); el.style.setProperty("--glare", "0"); };
    const onPointer = (event) => {
      const el = event.target.closest?.(TILT_TARGETS) || null;
      if (current && current !== el) reset(current);
      current = el;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      // rotate: <axis> <angle> — axis perpendicular to the pointer offset.
      el.style.setProperty("--ax", (-py).toFixed(3));
      el.style.setProperty("--ay", px.toFixed(3));
      el.style.setProperty("--ang", `${(Math.hypot(px, py) * 2 * MAX_TILT).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${((px + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${((py + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--glare", "1");
    };
    const onLeave = () => { if (current) reset(current); current = null; };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    if (finePointer) {
      document.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("pointerleave", onLeave);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerleave", onLeave);
      root.classList.remove("fx");
    };
  }, []);
}
