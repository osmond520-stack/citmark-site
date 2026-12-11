/* One-shot motion helpers for static pages and hydrated components. */
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const activeSprings = new WeakMap();

function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue("--cm-" + name).trim();
}

export function motionTime(name) {
  return Number.parseFloat(token("motion-" + name));
}

function canAnimate(element) {
  return !motionPreference.matches && typeof element.animate === "function";
}

function springFrames(distance, duration) {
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
    return {
      offset,
      opacity: Math.min(offset * 3, 1),
      transform: `translateY(${distance * remaining}px)`,
    };
  });
}

export function springIn(element, {distance = 12, delay = 0} = {}) {
  if (!canAnimate(element)) return;
  activeSprings.get(element)?.cancel();
  const duration = motionTime("enter");
  const animation = element.animate(springFrames(distance, duration), {
    duration,
    delay,
    fill: "backwards",
  });
  activeSprings.set(element, animation);
  animation.onfinish = () => activeSprings.delete(element);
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
    animation = content.animate(heightFrames, {
      duration: motionTime("disclosure"),
      easing: token("ease-in-out"),
    });
    animation.onfinish = () => {
      details.open = expanded;
      animation = undefined;
    };
  });
}
