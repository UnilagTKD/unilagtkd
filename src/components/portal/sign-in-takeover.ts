// The sign-in moment. It lives directly on <body>, outside React, because it
// has to stay on screen while the login page is swapped for the dashboard.
//
//   flood  - belt colours pour out of the login button over the login side
//   check  - a belt whips through the middle and lands as a check
//   sweep  - on a wide screen the colour carries on over the other half
//   cut    - one diagonal strike, and the two halves part on the dashboard

const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const COLOURS = ["#f5c518", "var(--brand-blue)", "var(--brand-red)", "#15803d"];
const COVERED = "data-signing-in";
/** The longest the cut waits for the dashboard's own content. */
const CONTENT_WAIT = 5000;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let cover: HTMLElement | null = null;
let ready: Promise<unknown> = Promise.resolve();
let opening = false;

function layer(className: string, parent: HTMLElement) {
  const element = document.createElement("div");
  element.className = className;
  parent.append(element);
  return element;
}

const RAYS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + 0.12;
  const [near, far] = i % 2 ? [128, 168] : [134, 194];
  const at = (r: number) => `${(200 + Math.cos(angle) * r).toFixed(1)} ${(200 + Math.sin(angle) * r).toFixed(1)}`;
  return `<path class="ui-takeover-ray" pathLength="1" d="M${at(near)}L${at(far)}"/>`;
}).join("");

// The strokes stack up into a belt: its shadow, the cloth, then two stitched lines.
const BELT = ["shadow", "cloth", "stitch", "inner"]
  .map((part) => `<path class="ui-takeover-belt" data-part="${part}" pathLength="1" d="M126 207 178 258 278 146"/>`)
  .join("");

/** Covers the login side and plays the check. Resolves once nothing of the
 * login page is left on screen, so the page underneath can change. */
export async function startTakeover(side: HTMLElement, button: HTMLElement, name: string) {
  cover?.remove();
  opening = false;
  const root = document.createElement("div");
  root.className = "ui-takeover";
  root.setAttribute("aria-hidden", "true");
  cover = root;

  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const box = side.getBoundingClientRect();
  const half = matchMedia("(min-width: 768px)").matches;
  const left = half ? Math.max(0, box.left) : 0;
  const right = half ? Math.max(0, width - box.right) : 0;
  const flood = layer("ui-takeover-flood", root);
  flood.style.clipPath = `inset(0 ${right}px 0 ${left}px)`;

  const stage = layer("ui-takeover-stage", root);
  stage.innerHTML = `<svg viewBox="0 0 400 400" class="ui-takeover-mark" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle class="ui-takeover-ring" cx="200" cy="200" r="116"/><circle class="ui-takeover-ring" cx="200" cy="200" r="116"/>
    ${RAYS}<g class="ui-takeover-check">${BELT}</g></svg>`;
  const words = layer("ui-takeover-words", stage);
  const welcome = document.createElement("p");
  welcome.textContent = name ? `Welcome, ${name}` : "Welcome";
  const next = document.createElement("p");
  next.textContent = "Opening your dashboard";
  words.append(welcome, next);

  const shift = (left - right) / 2;
  stage.style.transform = `translateX(${shift}px)`;
  stage.style.setProperty("--takeover-width", `${width - left - right}px`);
  document.documentElement.setAttribute(COVERED, "");
  document.body.append(root);

  if (reducedMotion()) {
    flood.style.background = COLOURS[3];
    root.animate({ opacity: [0, 1] }, { duration: 240, easing: "ease" });
    ready = wait(1000);
    await wait(260);
    flood.style.clipPath = "none";
    stage.style.transform = "none";
    return;
  }

  // Flood: each colour starts as the button's own circle.
  const from = button.getBoundingClientRect();
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const radius = Math.hypot(Math.max(x - left, width - right - x), Math.max(y, height - y)) + 24;
  COLOURS.forEach((colour, i) => {
    const wave = layer("ui-takeover-wave", flood);
    Object.assign(wave.style, {
      left: `${x - radius}px`, top: `${y - radius}px`,
      width: `${radius * 2}px`, height: `${radius * 2}px`, background: colour,
    });
    wave.animate(
      { transform: [`scale(${22 / radius})`, "scale(1)"] },
      { duration: 900, delay: i * 95, easing: IN_OUT, fill: "backwards" }
    );
    wave.animate({ opacity: [0, 1] }, { duration: 1, delay: i * 95, fill: "backwards" });
  });

  // Check: the belt whips through, then the hit throws out rings and rays.
  const HIT = 1120;
  root.querySelectorAll<SVGElement>(".ui-takeover-belt").forEach((belt) => {
    belt.animate({ strokeDashoffset: [1, 0] }, { duration: 520, delay: 700, easing: IN_OUT, fill: "backwards" });
    belt.animate({ opacity: [0, 1] }, { duration: 1, delay: 760, fill: "backwards" });
  });
  root.querySelector(".ui-takeover-check")!.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.13)", offset: 0.28 }, { transform: "scale(0.98)", offset: 0.62 }, { transform: "scale(1)" }],
    { duration: 620, delay: HIT, easing: "ease-out" }
  );
  root.querySelectorAll(".ui-takeover-ring").forEach((ring, i) =>
    ring.animate(
      [{ opacity: 0.9, transform: "scale(0.72)" }, { opacity: 0, transform: `scale(${1.55 + i * 0.5})` }],
      { duration: 900, delay: HIT + i * 110, easing: OUT }
    )
  );
  root.querySelectorAll(".ui-takeover-ray").forEach((ray, i) =>
    ray.animate(
      [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.4 }, { strokeDashoffset: -0.8, opacity: 0 }],
      { duration: 560, delay: HIT + (i % 3) * 25, easing: OUT }
    )
  );
  [welcome, next].forEach((line, i) =>
    line.animate(
      { opacity: [0, 1], transform: ["translateY(18px)", "none"] },
      { duration: 480, delay: HIT + 60 + i * 80, easing: OUT, fill: "backwards" }
    )
  );

  ready = wait(2000);
  if (!left && !right) {
    await wait(1200);
    return;
  }

  // Sweep: the same colours, one after the other, across the rest of the page.
  await wait(1480);
  const start = flood.style.clipPath;
  const sweep = COLOURS.map((colour, i) => {
    const band = document.createElement("div");
    band.className = "ui-takeover-band";
    band.style.background = colour;
    root.insertBefore(band, stage);
    return band.animate(
      { clipPath: [start, "inset(0 0px 0 0px)"] },
      { duration: 640, delay: i * 70, easing: IN_OUT, fill: "backwards" }
    ).finished;
  });
  stage.style.transform = "none";
  stage.animate(
    { transform: [`translateX(${shift}px)`, "none"] },
    { duration: 780, delay: 90, easing: IN_OUT, fill: "backwards" }
  );
  const swept = Promise.all(sweep);
  ready = swept.then(() => wait(220));
  // The first colour has covered the page by now; the others follow over it.
  await wait(660);
}

/** Parts the cover once the dashboard page itself has arrived. */
export async function openTakeover() {
  const root = cover;
  if (!root || opening) return;
  opening = true;

  const loaded = async () => {
    const until = Date.now() + CONTENT_WAIT;
    while (Date.now() < until && document.querySelector('[role="status"][aria-label="Loading page"]')) await wait(50);
  };
  await Promise.all([ready, loaded()]);
  if (cover !== root) return;

  if (reducedMotion()) {
    document.documentElement.removeAttribute(COVERED);
    await root.animate({ opacity: [1, 0] }, { duration: 260, easing: "ease", fill: "forwards" }).finished;
    finish(root);
    return;
  }

  // The cut runs through the middle of the page at the angle of the check's long arm.
  const width = window.innerWidth;
  const height = window.innerHeight;
  const reach = width + height;
  const [ax, ay] = [0.666, -0.746];
  const [nx, ny] = [-ay, ax];
  const halves = [1, -1].map((which) => {
    const point = (along: number, off: number) =>
      `${width / 2 + ax * along + nx * off}px ${height / 2 + ay * along + ny * off}px`;
    const piece = document.createElement("div");
    piece.className = "ui-takeover-half";
    piece.style.background = COLOURS[3];
    piece.style.clipPath = `polygon(${point(-reach, -which)}, ${point(reach, -which)}, ${point(reach, which * reach)}, ${point(-reach, which * reach)})`;
    piece.append(root.querySelector(".ui-takeover-stage")!.cloneNode(true));
    return piece;
  });
  root.replaceChildren(...halves);

  const slash = layer("ui-takeover-slash", root);
  slash.style.width = `${reach}px`;
  const angle = `translate(-50%, -50%) rotate(${Math.atan2(ay, ax)}rad)`;
  slash.style.transform = angle;
  slash.animate(
    [{ transform: `${angle} scaleX(0)`, opacity: 1 }, { transform: `${angle} scaleX(1)`, opacity: 1, offset: 0.55 }, { transform: `${angle} scaleX(1)`, opacity: 0 }],
    { duration: 380, easing: OUT, fill: "both" }
  );
  await wait(170);

  document.documentElement.removeAttribute(COVERED); // the page plays its arrival now
  const away = (width * nx + height * ny) / 2 + 40;
  await Promise.all(
    halves.map((piece, i) => {
      const off = (i ? -1 : 1) * away;
      return piece.animate(
        { transform: ["none", `translate(${nx * off}px, ${ny * off}px)`] },
        { duration: 760, easing: IN_OUT, fill: "forwards" }
      ).finished;
    })
  );
  finish(root);
}

/** Clears the cover and lets anything that was waiting for it show. */
function finish(root: HTMLElement) {
  root.remove();
  cover = null;
  window.dispatchEvent(new Event("takeover-done"));
}

export function subscribeToTakeover(changed: () => void) {
  window.addEventListener("takeover-done", changed);
  return () => window.removeEventListener("takeover-done", changed);
}

export const isTakenOver = () => cover !== null;
