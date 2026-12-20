// The muhurat: 12:15 in the afternoon, India time.
const WEDDING = new Date("2027-01-29T12:15:00+05:30");

// Path to the song, for example "music.mp3". Empty means no music and no button.
const MUSIC = "music.mp3";
const VOLUME = 0.6;

const $ = (id) => document.getElementById(id);
const body = document.body;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("js");

// Marathi first; the choice is remembered on this phone.
const root = document.documentElement;
function setLang(lang) {
  root.dataset.lang = root.lang = lang;
  $("lang").textContent = lang === "mr" ? "English" : "मराठी";
  try {
    localStorage.setItem("lang", lang);
  } catch {
    // Private browsing: the page still works, it just forgets the choice.
  }
}
let savedLang = null;
try {
  savedLang = localStorage.getItem("lang");
} catch {
  savedLang = null;
}
setLang(savedLang === "en" ? "en" : "mr");
$("lang").addEventListener("click", () => {
  setLang(root.lang === "mr" ? "en" : "mr");
  tick();
});

// Music starts with the tap on the seal, because phones block sound before one.
const song = MUSIC ? new Audio(MUSIC) : null;
let wantsMusic = true;

function playSong() {
  if (!song || !wantsMusic) return;
  song.play().catch(() => $("sound").setAttribute("aria-pressed", "false"));
}

if (song) {
  song.loop = true;
  song.volume = VOLUME;
  $("sound").hidden = false;
  ["play", "pause"].forEach((type) =>
    song.addEventListener(type, () => $("sound").setAttribute("aria-pressed", String(!song.paused))),
  );
  $("sound").addEventListener("click", () => {
    wantsMusic = song.paused;
    if (wantsMusic) playSong();
    else song.pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) song.pause();
    else if (body.classList.contains("opening")) playSong();
  });
}

// Opening: doors swing, curtains gather, then the page is free to scroll.
const OPENING_MS = still ? 50 : 3900;
const NAMES_AT_MS = still ? 0 : 2900;

function openInvite() {
  if (body.classList.contains("opening")) return;
  body.classList.add("opening");
  playSong();
  setTimeout(() => body.classList.remove("closed"), NAMES_AT_MS);
  setTimeout(() => body.classList.add("open"), OPENING_MS);
}

function closeInvite() {
  scrollTo({ top: 0, behavior: "instant" });
  body.classList.remove("open", "opening");
  body.classList.add("closed");
  resetScratch();
  $("seal").focus({ preventScroll: true });
}

$("seal").addEventListener("click", openInvite);
$("again").addEventListener("click", closeInvite);

// Countdown
const UNITS = { mr: ["दिवस", "तास", "मिनिटे", "सेकंद"], en: ["Days", "Hours", "Minutes", "Seconds"] };

function tick() {
  const left = Math.floor((WEDDING - Date.now()) / 1000);
  $("counting").hidden = left <= 0;
  if (left <= 0) return;
  const digits = new Intl.NumberFormat(root.lang === "mr" ? "mr-IN-u-nu-deva" : "en-IN", { minimumIntegerDigits: 2 });
  const values = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  $("count").innerHTML = values
    .map((n, i) => `<div><b>${digits.format(n)}</b>${UNITS[root.lang][i]}</div>`)
    .join("");
}
tick();
setInterval(tick, 1000);

// Sections rise in as they are reached
const seen = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("seen")),
  { threshold: 0.15 },
);
document.querySelectorAll(".rise").forEach((el) => seen.observe(el));

// Scratch card
const CLEARED_ENOUGH = 0.45;
const card = $("scratch");
const pen = card.getContext("2d", { willReadFrequently: true });
const section = $("date");
let solidPixels = 0;
let last = null;

function countSolid() {
  const { data } = pen.getImageData(0, 0, card.width, card.height);
  let n = 0;
  for (let i = 3; i < data.length; i += 64) if (data[i] > 128) n++;
  return n;
}

function resetScratch() {
  section.classList.remove("done");
  const css = getComputedStyle(document.documentElement);
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const w = (card.width = card.offsetWidth * ratio);
  const h = (card.height = card.offsetHeight * ratio);
  pen.save();
  pen.scale(w / 100, h / 92);
  pen.clip(new Path2D(document.querySelector(".heart path").getAttribute("d")));
  const glow = pen.createRadialGradient(42, 32, 4, 50, 45, 60);
  glow.addColorStop(0, css.getPropertyValue("--b").trim());
  glow.addColorStop(1, css.getPropertyValue("--a").trim());
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 100, 92);
  for (let i = 0; i < 1500; i++) {
    pen.fillStyle = `rgba(255,${235 + Math.random() * 20},${190 + Math.random() * 60},${Math.random() * 0.75})`;
    const size = Math.random() * 0.75;
    pen.fillRect(Math.random() * 100, Math.random() * 92, size, size);
  }
  pen.restore();
  solidPixels = countSolid();
}

function scratchTo(event) {
  const box = card.getBoundingClientRect();
  const k = card.width / box.width;
  const point = { x: (event.clientX - box.left) * k, y: (event.clientY - box.top) * k };
  pen.globalCompositeOperation = "destination-out";
  pen.lineWidth = 46 * k;
  pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(last?.x ?? point.x, last?.y ?? point.y);
  pen.lineTo(point.x, point.y + 0.1);
  pen.stroke();
  pen.globalCompositeOperation = "source-over";
  last = point;
}

function revealDate() {
  if (section.classList.contains("done")) return;
  section.classList.add("done");
  if (!still) throwConfetti();
}

card.addEventListener("pointerdown", (e) => {
  card.setPointerCapture(e.pointerId);
  last = null;
  scratchTo(e);
});
card.addEventListener("pointermove", (e) => {
  if (!last) return;
  scratchTo(e);
  if (countSolid() < solidPixels * (1 - CLEARED_ENOUGH)) revealDate();
});
["pointerup", "pointercancel"].forEach((t) => card.addEventListener(t, () => (last = null)));
$("reveal").addEventListener("click", revealDate);
resetScratch();

// Confetti petals
function throwConfetti() {
  const sky = $("confetti");
  const ctx = sky.getContext("2d");
  sky.width = innerWidth;
  sky.height = innerHeight;
  const css = getComputedStyle(document.documentElement);
  const colours = ["--a", "--b", "--gold", "--shine"].map((v) => css.getPropertyValue(v).trim());
  const from = card.getBoundingClientRect();
  const bits = Array.from({ length: 130 }, (_, i) => ({
    x: from.left + from.width / 2,
    y: from.top + from.height / 2,
    vx: (Math.random() - 0.5) * 13,
    vy: -Math.random() * 13 - 2,
    size: 4 + Math.random() * 6,
    spin: Math.random() * 6,
    colour: colours[i % colours.length],
  }));
  const start = performance.now();
  (function frame(now) {
    const t = Math.max(0, now - start);
    const n = t / 16;
    ctx.clearRect(0, 0, sky.width, sky.height);
    if (t > 3200) return;
    ctx.globalAlpha = Math.min(1, (3200 - t) / 900);
    bits.forEach((b) => {
      ctx.save();
      ctx.translate(b.x + b.vx * n * 0.8, b.y + b.vy * n + 0.11 * n * n);
      ctx.rotate(b.spin + n * 0.06);
      ctx.fillStyle = b.colour;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.size, b.size * 0.5, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    });
    requestAnimationFrame(frame);
  })(start);
}
