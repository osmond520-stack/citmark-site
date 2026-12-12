/* One-shot motion helpers for static pages and hydrated components. */
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const activeMotion = new WeakMap();
const runningMotion = new Set();

motionPreference.addEventListener?.("change", () => {
  if (motionPreference.matches) {
    for (const animation of runningMotion) {
      if (animation.playState === "running" || animation.pending) animation.finish();
    }
  }
});

function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue("--cm-" + name).trim();
}

export function motionTime(name) {
  return Number.parseFloat(token("motion-" + name));
}

function canAnimate(element) {
  return !motionPreference.matches && typeof element.animate === "function";
}

function playMotion(element, frames, options) {
  const animation = element.animate(frames, options);
  activeMotion.set(element, animation);
  runningMotion.add(animation);

  const cleanup = () => {
    runningMotion.delete(animation);
    if (activeMotion.get(element) === animation) activeMotion.delete(element);
  };
  animation.addEventListener("finish", cleanup, {once: true});
  animation.addEventListener("cancel", cleanup, {once: true});
  return animation;
}

function springFrames(duration, frame) {
  const damping = Number(token("spring-damping")) / 2;
  const stiffness = Number(token("spring-stiffness"));
  const frequency = Math.sqrt(Math.max(stiffness - damping ** 2, 0));
  const frameCount = 30;

  return Array.from({length: frameCount + 1}, (_, index) => {
    const offset = index / frameCount;
    const time = offset * duration / 1000;
    const response = frequency
      ? Math.cos(frequency * time) + damping / frequency * Math.sin(frequency * time)
      : 1 + damping * time;
    // Settle exactly at the destination after the sampled, unit-mass spring.
    const remaining = index === frameCount ? 0 : Math.exp(-damping * time) * response;
    return {offset, ...frame(remaining, offset)};
  });
}

export function springIn(element, {distance = 12, delay = 0, duration = motionTime("enter")} = {}) {
  activeMotion.get(element)?.cancel();
  if (!duration || !canAnimate(element)) return;
  const frames = springFrames(duration, (remaining, offset) => ({
    opacity: Math.min(offset * 3, 1),
    transform: `translateY(${distance * remaining}px)`,
  }));
  playMotion(element, frames, {duration, delay, fill: "backwards"});
}

export function slidingPill(group, options) {
  const pill = document.createElement("span");
  pill.className = "motion-pill";
  pill.setAttribute("aria-hidden", "true");
  pill.hidden = true;
  group.prepend(pill);
  let selected;
  let placement;

  function position(option, animate = true) {
    selected = option;
    if (!option?.offsetWidth) return;

    const target = option.getBoundingClientRect();
    const container = group.getBoundingClientRect();
    const next = {
      left: `${target.left - container.left - group.clientLeft}px`,
      top: `${target.top - container.top - group.clientTop}px`,
      width: `${target.width}px`,
      height: `${target.height}px`,
    };
    if (placement && Object.keys(next).every((property) => next[property] === placement[property])) return;

    const from = pill.hidden ? null : pill.getBoundingClientRect();
    activeMotion.get(pill)?.cancel();
    Object.assign(pill.style, next);
    placement = next;
    pill.hidden = false;
    group.dataset.pillReady = "";

    const duration = motionTime("pill");
    if (!animate || !from || !duration || !canAnimate(pill)) return;
    const x = from.left - target.left;
    const y = from.top - target.top;
    const widthDelta = from.width / target.width - 1;
    const heightDelta = from.height / target.height - 1;
    const frames = springFrames(duration, (remaining) => ({
      transform: `translate(${x * remaining}px, ${y * remaining}px) scale(${1 + widthDelta * remaining}, ${1 + heightDelta * remaining})`,
    }));
    playMotion(pill, frames, {duration});
  }

  const resize = () => position(selected, false);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(resize);
    observer.observe(group);
    for (const option of options) observer.observe(option);
  } else {
    window.addEventListener("resize", resize);
  }
  return position;
}

export function growBars(bars) {
  const duration = motionTime("chart");
  const stagger = motionTime("chart-stagger");
  const easing = token("ease-out");

  bars.forEach((bar, index) => {
    activeMotion.get(bar)?.cancel();
    if (!duration || !canAnimate(bar)) return;
    playMotion(bar, [{transform: "scaleX(0)"}, {transform: "scaleX(1)"}], {
      duration,
      delay: index * stagger,
      easing,
      fill: "backwards",
    });
  });
}

export function revealOnScroll(elements) {
  if (!("IntersectionObserver" in window) || motionPreference.matches) return;
  const observer = new IntersectionObserver((entries) => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (entry.target.contains(document.activeElement)) continue;
      springIn(entry.target, {delay: Math.min(order, 3) * motionTime("stagger")});
      order += 1;
    }
  }, {threshold: 0.13});
  for (const element of elements) observer.observe(element);
}

export function animateDisclosure(details) {
  const summary = details.querySelector("summary");
  const content = summary.nextElementSibling;
  let animation;
  let expanded = details.open;

  summary.addEventListener("click", (event) => {
    if (!animation && !canAnimate(content)) return;
    event.preventDefault();
    const from = content.getBoundingClientRect().height;
    if (!animation) expanded = details.open;
    expanded = !expanded;
    animation?.cancel();
    details.open = true;
    const to = expanded ? content.getBoundingClientRect().height : 0;
    if (!canAnimate(content) || from === to) {
      details.open = expanded;
      animation = undefined;
      return;
    }

    const heightFrames = [
      {height: from + "px", overflow: "clip"},
      {height: to + "px", overflow: "clip"},
    ];
    animation = playMotion(content, heightFrames, {
      duration: motionTime("disclosure"),
      easing: token("ease-in-out"),
    });
    animation.onfinish = () => {
      details.open = expanded;
      animation = undefined;
    };
  });
}
