// Main interaction script for Rithu portfolio

/* Helper utilities */
const qs = (sel, el = document) => el.querySelector(sel);
const qsa = (sel, el = document) => Array.from(el.querySelectorAll(sel));

const prefersReducedMotion =
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Ambient audio (minimal piano-like tone using Web Audio) */
let audioCtx;
let ambientNode;
let ambientPlaying = false;

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 440; // simple tone
    gain.gain.value = 0.0;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    ambientNode = { osc, gain };
  } catch {
    // ignore if audio fails
  }
}

function toggleAmbient() {
  if (!ambientNode) initAudio();
  if (!ambientNode) return;
  ambientPlaying = !ambientPlaying;
  if (ambientPlaying) {
    ambientNode.gain.linearRampToValueAtTime(
      0.05,
      audioCtx.currentTime + 0.6
    );
  } else {
    ambientNode.gain.linearRampToValueAtTime(
      0.0,
      audioCtx.currentTime + 0.6
    );
  }
}

/* Toast notifications */
const toast = qs("#toast");
let toastTimeout;

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.style.transition = "transform 0.35s ease, opacity 0.35s ease";
  toast.style.opacity = "1";
  toast.style.transform = "translateX(-50%) translateY(0)";
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(100%)";
  }, 2600);
}

/* Loading screen + page transition overlay */
const loadingScreen = qs("#loading-screen");
const transitionOverlay = qs("#transition-overlay");

function hideLoading() {
  if (!loadingScreen) return;
  loadingScreen.style.pointerEvents = "none";
  loadingScreen.style.transition = "opacity 0.8s ease, transform 0.8s ease";
  loadingScreen.style.opacity = "0";
  loadingScreen.style.transform = "translateY(-4vh)";
  setTimeout(() => {
    loadingScreen.remove();
  }, 900);
}

function flashOverlay() {
  if (!transitionOverlay) return;
  transitionOverlay.style.transition = "opacity 0.6s ease";
  transitionOverlay.style.opacity = "0.9";
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      transitionOverlay.style.opacity = "0";
    });
  });
}

/* Cursor follower */
const cursorFollower = qs("#cursor-follower");
let cursorX = window.innerWidth / 2;
let cursorY = window.innerHeight / 2;
let cursorTX = cursorX;
let cursorTY = cursorY;

if (cursorFollower && !prefersReducedMotion) {
  window.addEventListener("pointermove", (e) => {
    cursorTX = e.clientX;
    cursorTY = e.clientY;
  });

  function cursorLoop() {
    cursorX += (cursorTX - cursorX) * 0.18;
    cursorY += (cursorTY - cursorY) * 0.18;
    cursorFollower.style.transform = `translate(${cursorX}px, ${cursorY}px) translate(-50%, -50%)`;
    requestAnimationFrame(cursorLoop);
  }
  cursorLoop();
}

/* Dark / light mode */
const modeToggle = qs("#mode-toggle");
const STORAGE_KEY_MODE = "rithu-theme";

function setMode(theme) {
  if (theme === "dark") {
    document.body.classList.add("dark");
  } else {
    document.body.classList.remove("dark");
  }
  localStorage.setItem(STORAGE_KEY_MODE, theme);
}

function initMode() {
  const saved = localStorage.getItem(STORAGE_KEY_MODE);
  if (saved) {
    setMode(saved);
  } else {
    const prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    setMode(prefersDark ? "dark" : "light");
  }
}

if (modeToggle) {
  modeToggle.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark");
    localStorage.setItem(STORAGE_KEY_MODE, isDark ? "dark" : "light");
    flashOverlay();
  });
}

/* Music toggle */
const musicToggle = qs("#music-toggle");
if (musicToggle) {
  musicToggle.addEventListener("click", () => {
    toggleAmbient();
    showToast(ambientPlaying ? "Ambient piano: on" : "Ambient piano: off");
  });
}

/* Smooth scroll for nav + hero CTAs */
function smoothScrollTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  window.scrollTo({
    top: el.offsetTop - 80,
    behavior: "smooth",
  });
}

qsa("[data-scroll-to]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.getAttribute("data-scroll-to");
    if (target) smoothScrollTo(target);
  });
});

qsa("[data-nav-link]").forEach((link) => {
  link.addEventListener("click", (e) => {
    const hash = link.getAttribute("href");
    if (hash && hash.startsWith("#")) {
      e.preventDefault();
      smoothScrollTo(hash.slice(1));
    }
  });
});

/* Active nav highlighting on scroll */
const navLinks = qsa("[data-nav-link]");
const sections = qsa("main section[id]");

function updateActiveNav() {
  const scroll = window.scrollY;
  let current = "hero";
  sections.forEach((sec) => {
    const top = sec.offsetTop - 140;
    if (scroll >= top) current = sec.id;
  });
  navLinks.forEach((link) => {
    const id = link.getAttribute("data-nav-link");
    link.classList.toggle("is-active", id === current);
  });
}

window.addEventListener("scroll", updateActiveNav);

/* Hero portrait photo converted to pencil sketch */
function drawPencilSketchFromPhoto() {
  const photo = qs("#portrait-photo");
  const canvas = qs("#portrait-sketch");
  if (!photo || !canvas) return Promise.resolve(false);

  return new Promise((resolve) => {
    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(false);
        return;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(photo, 0, 0, w, h);

      const src = ctx.getImageData(0, 0, w, h);
      const out = ctx.createImageData(w, h);
      const d = src.data;
      const o = out.data;

      // grayscale
      const gray = new Float32Array(w * h);
      for (let i = 0, p = 0; i < d.length; i += 4, p += 1) {
        gray[p] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      }

      // quick edge + dodge-like blend for pencil texture
      // const get = (x, y) => {
      //   if (x < 0 || y < 0 || x >= w || y >= h) return 255;
      //   return gray[y * w + x];
      // };

      // for (let y = 0; y < h; y += 1) {
      //   for (let x = 0; x < w; x += 1) {
      //     const idx = y * w + x;
      //     const gx =
      //       -get(x - 1, y - 1) + get(x + 1, y - 1) - 2 * get(x - 1, y) + 2 * get(x + 1, y) - get(x - 1, y + 1) +
      //       get(x + 1, y + 1);
      //     const gy =
      //       get(x - 1, y - 1) + 2 * get(x, y - 1) + get(x + 1, y - 1) - get(x - 1, y + 1) - 2 * get(x, y + 1) -
      //       get(x + 1, y + 1);
      //     const edge = Math.min(255, Math.sqrt(gx * gx + gy * gy));
      //     const base = gray[idx];
      //     let sketch = 255 - edge * 1.05;
      //     sketch = sketch * 0.82 + base * 0.18;
      //     const noise = ((x * 17 + y * 23) % 17) - 8;
      //     sketch = Math.max(0, Math.min(255, sketch + noise * 0.7));

      //     const oi = idx * 4;
      //     o[oi] = sketch;
      //     o[oi + 1] = sketch;
      //     o[oi + 2] = sketch;
      //     o[oi + 3] = 255;
      //   }
      // }

      // ctx.putImageData(out, 0, 0);
      // resolve(true);
    };

    if (photo.complete && photo.naturalWidth > 0) {
      render();
    } else {
      photo.addEventListener("load", render, { once: true });
      photo.addEventListener("error", () => resolve(false), { once: true });
    }
  });
}

function resolvePortraitSource() {
  const photo = qs("#portrait-photo");
  const note = qs(".photo-note");
  if (!photo) return Promise.resolve(false);

  const candidates = [
    "./rithu-photo.jpg",
    "./rithu-photo.jpeg",
    "./rithu-photo.png",
    "./rithu-photo.webp",
    "./rithu.jpg",
    "./rithu.jpeg",
    "./rithu.png",
    "./profile.jpg",
    "./profile.png",
  ];

  return new Promise((resolve) => {
    const testAt = (idx) => {
      if (idx >= candidates.length) {
        if (note) note.textContent = "Image not found. Add rithu-photo.jpg (or .png/.jpeg)";
        resolve(false);
        return;
      }
      const src = candidates[idx];
      const img = new Image();
      img.onload = () => {
        photo.src = src;
        if (note) note.textContent = "Portrait loaded";
        resolve(true);
      };
      img.onerror = () => testAt(idx + 1);
      img.src = src;
    };
    testAt(0);
  });
}

function animatePortrait() {
  const sketchCanvas = qs("#portrait-sketch");
  const photoNote = qs(".photo-note");
  const signaturePath = qs("#signature-path");
  const nameEl = qs("#name-reveal");
  const taglineSpan = qs(".tagline-typed");
  const caret = qs(".tagline-caret");

  if (!window.gsap) return;

  const gs = window.gsap;
  const tl = gs.timeline();

  // Signature animation
  if (signaturePath) {
    const len = signaturePath.getTotalLength ? signaturePath.getTotalLength() : 600;
    signaturePath.style.strokeDasharray = len;
    signaturePath.style.strokeDashoffset = len;
    tl.to(
      signaturePath,
      {
        strokeDashoffset: 0,
        duration: 1.4,
        ease: "power2.out",
      },
      "+=0.4"
    );
  }

  drawPencilSketchFromPhoto().then((ok) => {
    if (ok && sketchCanvas) {
      tl.fromTo(
        sketchCanvas,
        { opacity: 0, clipPath: "inset(0 100% 0 0)" },
        {
          opacity: 1,
          clipPath: "inset(0 0% 0 0)",
          duration: 1.7,
          ease: "power2.out",
        }
      );
      if (photoNote) {
        gs.to(photoNote, { opacity: 0, duration: 0.5, delay: 1.2 });
      }
    }
  });

  // Name reveal
  if (nameEl) {
    gs.fromTo(
      nameEl,
      { letterSpacing: "0.45em", opacity: 0, y: 10 },
      {
        letterSpacing: "0.16em",
        opacity: 1,
        y: 0,
        duration: 1.2,
        ease: "power2.out",
        delay: 0.5,
      }
    );
  }

  startTypewriter(taglineSpan, caret, "Designing Spaces, Creating Experiences.");
}

/* Simple typewriter effect for tagline */
function startTypewriter(targetSpan, caret, text) {
  if (!targetSpan || !text) return;
  let i = 0;
  caret && (caret.style.opacity = "1");
  const interval = setInterval(() => {
    targetSpan.textContent = text.slice(0, i);
    i += 1;
    if (i > text.length) {
      clearInterval(interval);
      if (caret) {
        caret.style.animation = "blinkCaret 0.9s step-end infinite";
        const style = document.createElement("style");
        style.textContent =
          "@keyframes blinkCaret{50%{opacity:0;}100%{opacity:1;}}";
        document.head.appendChild(style);
      }
    }
  }, 60);
}

/* Projects masonry content */
const projectsData = [
  {
    title: "Lightwell Residence",
    tag: "Residential",
    description: "Courtyard house carved around a vertical light well.",
    location: "Bangalore",
    phase: "Studio Project",
  },
  {
    title: "Museum of Quiet Forms",
    tag: "Cultural",
    description: "A silent gallery for light, concrete, and shadow.",
    location: "Thesis",
    phase: "Concept",
  },
  {
    title: "Terrace Library",
    tag: "Public",
    description: "Roofscape reading rooms overlooking the city.",
    location: "Academic",
    phase: "Developed",
  },
  {
    title: "Vertical Studio Tower",
    tag: "Academic",
    description: "Stacked studio plates with interlocking voids.",
    location: "Studio IV",
    phase: "Model + Render",
  },
  {
    title: "Riverfront Pavilion",
    tag: "Landscape",
    description: "Light timber structure weaving with water edge.",
    location: "Competition",
    phase: "Concept",
  },
  {
    title: "Sensory Chapel",
    tag: "Experimental",
    description: "Filtered daylight, compressed thresholds, calm interior.",
    location: "Independent",
    phase: "Study",
  },
];

function buildProjects() {
  const grid = qs("#projects-masonry");
  if (!grid) return;
  grid.innerHTML = "";
  projectsData.forEach((project, idx) => {
    const card = document.createElement("article");
    card.className = "project-card";
    card.setAttribute("data-index", idx.toString());
    card.innerHTML = `
      <div class="project-media">
        <div class="project-tag">${project.tag}</div>
        <div class="project-thumb">
          <div class="project-planes">
            <div class="project-plane sketch"></div>
            <div class="project-plane plan"></div>
          </div>
        </div>
      </div>
      <div class="project-meta">
        <h4 class="project-title">${project.title}</h4>
        <p class="project-sub">${project.description}</p>
        <div class="project-meta-row">
          <span>${project.location}</span>
          <span>${project.phase}</span>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

/* 3D tilt effect for project cards */
function initTilt() {
  const cards = qsa(".project-card");
  if (prefersReducedMotion) return;

  const strength = 10;

  cards.forEach((card) => {
    let animFrame;
    let tiltX = 0;
    let tiltY = 0;
    let targetX = 0;
    let targetY = 0;

    const update = () => {
      tiltX += (targetX - tiltX) * 0.16;
      tiltY += (targetY - tiltY) * 0.16;
      card.style.transform = `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) translateY(-4px)`;
      animFrame = requestAnimationFrame(update);
    };

    const onEnter = () => {
      card.style.transition = "transform 0.16s ease, box-shadow 0.16s ease";
      card.style.boxShadow = "0 28px 48px rgba(0,0,0,0.26)";
      if (!animFrame) update();
    };
    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      card.style.boxShadow = "";
      setTimeout(() => {
        cancelAnimationFrame(animFrame);
        animFrame = null;
        card.style.transform =
          "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)";
      }, 180);
    };
    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      targetY = (x - 0.5) * strength;
      targetX = (0.5 - y) * strength;
    };

    card.addEventListener("pointerenter", onEnter);
    card.addEventListener("pointerleave", onLeave);
    card.addEventListener("pointermove", onMove);
  });
}

/* Skills meters */
const skillsData = [
  { name: "AutoCAD", level: 92 },
  { name: "SketchUp", level: 88 },
  { name: "Rhino", level: 80 },
  { name: "Revit", level: 82 },
  { name: "Adobe Photoshop", level: 90 },
  { name: "Illustrator", level: 84 },
  { name: "Lumion", level: 86 },
];

function buildSkills() {
  const host = qs("#skills-meters");
  if (!host) return;
  host.innerHTML = "";
  skillsData.forEach((skill) => {
    const wrap = document.createElement("div");
    wrap.className = "meter";
    wrap.innerHTML = `
      <div class="meter-label-row">
        <span>${skill.name}</span>
        <span>${skill.level}%</span>
      </div>
      <div class="meter-track">
        <div class="meter-fill" data-level="${skill.level}">
          <div class="meter-scribble"></div>
        </div>
      </div>
    `;
    host.appendChild(wrap);
  });
}

/* Process steps */
const processSteps = [
  {
    label: "Concept",
    body: "Intuitive diagrams, context mapping, and early narratives.",
  },
  {
    label: "Sketch",
    body: "Hand-drawn plans and sections to test rhythm.",
  },
  {
    label: "Model",
    body: "3D massing in Rhino/SketchUp to sculpt light.",
  },
  {
    label: "Render",
    body: "Atmospheric visuals built in Lumion + Photoshop.",
  },
  {
    label: "Presentation",
    body: "Boards and layouts fine-tuned for clarity and mood.",
  },
];

function buildProcess() {
  const host = qs("#process-steps");
  if (!host) return;
  host.innerHTML = "";
  processSteps.forEach((step, idx) => {
    const el = document.createElement("div");
    el.className = "process-step";
    el.innerHTML = `
      <div class="process-icon">
        <div class="process-icon-line"></div>
      </div>
      <div class="process-title">${step.label}</div>
      <div class="process-body">${step.body}</div>
    `;
    el.style.setProperty("--step-index", idx.toString());
    host.appendChild(el);
  });
}

/* Gallery content (pattern-based visuals instead of real images) */
const galleryItems = [
  { label: "Sketch", alt: "Concept sketch composition" },
  { label: "Model", alt: "Massing model in soft light" },
  { label: "Render", alt: "Cinematic render with warm tones" },
  { label: "Section", alt: "Section cut showing spatial layering" },
  { label: "Plan", alt: "Plan drawing with grid overlay" },
  { label: "Detail", alt: "Construction detail vignette" },
  { label: "Axon", alt: "Axonometric diagram" },
  { label: "Night", alt: "Night render with interior glow" },
];

function buildGallery() {
  const host = qs("#gallery-grid");
  if (!host) return;
  host.innerHTML = "";
  galleryItems.forEach((item, idx) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "gallery-item";
    el.setAttribute("data-index", idx.toString());
    el.setAttribute("aria-label", item.alt);
    el.innerHTML = `
      <div class="gallery-art"></div>
      <div class="gallery-frame"></div>
      <div class="gallery-label">${item.label}</div>
    `;
    host.appendChild(el);
  });
}

/* Lightbox behavior (reuses generated patterns as placeholders) */
const lightbox = qs("#lightbox");
const lightboxImg = qs("#lightbox-img");
const lightboxCap = qs("#lightbox-caption");
const lightboxClose = qs(".lightbox-close");
const lightboxPrev = qs(".lightbox-prev");
const lightboxNext = qs(".lightbox-next");

let lightboxIndex = 0;

function openLightbox(index) {
  if (!lightboxImg || !lightbox || !lightboxCap) return;
  const item = galleryItems[index];
  if (!item) return;
  lightboxIndex = index;
  // use a simple gradient placeholder that hints at architectural imagery
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 700;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, "#f1ece2");
  grad.addColorStop(1, "#d7d1c7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1;
  // draw some blueprint-like lines
  for (let x = 80; x < canvas.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, canvas.height - 60);
    ctx.stroke();
  }
  for (let y = 60; y < canvas.height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(canvas.width - 80, y);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.strokeRect(110, 100, canvas.width - 220, canvas.height - 220);
  lightboxImg.src = canvas.toDataURL("image/png");
  lightboxImg.alt = item.alt;
  lightboxCap.textContent = item.alt;
  lightbox.classList.add("is-open");
}

function closeLightbox() {
  if (!lightbox) return;
  lightbox.classList.remove("is-open");
}

function nextLightbox(dir) {
  let idx = lightboxIndex + dir;
  if (idx < 0) idx = galleryItems.length - 1;
  if (idx >= galleryItems.length) idx = 0;
  openLightbox(idx);
}

function initLightbox() {
  const thumbs = qsa(".gallery-item");
  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const idx = Number(thumb.getAttribute("data-index") || "0");
      openLightbox(idx);
    });
  });
  lightboxClose &&
    lightboxClose.addEventListener("click", () => {
      closeLightbox();
    });
  lightboxPrev &&
    lightboxPrev.addEventListener("click", () => {
      nextLightbox(-1);
    });
  lightboxNext &&
    lightboxNext.addEventListener("click", () => {
      nextLightbox(1);
    });
  document.addEventListener("keydown", (e) => {
    if (!lightbox || !lightbox.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") nextLightbox(-1);
    if (e.key === "ArrowRight") nextLightbox(1);
  });
}

/* Contact form */
function initForm() {
  const form = qs("#contact-form");
  const resetBtn = qs("#reset-form");
  if (!form) return;

  const rows = qsa(".form-row", form);
  rows.forEach((row) => {
    const input = qs(".input", row);
    const label = qs(".label", row);
    if (!input || !label) return;
    input.addEventListener("focus", () => {
      row.classList.add("floating");
    });
    input.addEventListener("blur", () => {
      if (!input.value) row.classList.remove("floating");
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    showToast("Message staged. Connect via email to send.");
  });

  resetBtn &&
    resetBtn.addEventListener("click", () => {
      form.reset();
      rows.forEach((row) => row.classList.remove("floating"));
    });
}

/* Scroll-triggered animations using GSAP ScrollTrigger */
function initScrollAnimations() {
  if (!window.gsap || !window.ScrollTrigger || prefersReducedMotion) return;
  const gs = window.gsap;
  const ST = window.ScrollTrigger;
  gs.registerPlugin(ST);

  // About timeline
  ST.batch(".timeline-item", {
    start: "top 80%",
    onEnter: (batch) =>
      gs.fromTo(
        batch,
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: "power2.out" }
      ),
  });

  // About card blueprint lines
  const bpLines = qsa(".bp-line");
  if (bpLines.length) {
    ST.create({
      trigger: ".about-card",
      start: "top 80%",
      once: true,
      onEnter: () => {
        gs.to(bpLines, {
          scaleX: 1,
          duration: 1.1,
          ease: "power2.out",
          stagger: 0.1,
        });
      },
    });
  }

  // Project cards
  ST.batch(".project-card", {
    start: "top 85%",
    onEnter: (batch) =>
      gs.fromTo(
        batch,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, stagger: 0.08, ease: "power2.out" }
      ),
  });

  // Skills meters
  ST.create({
    trigger: "#skills",
    start: "top 80%",
    once: true,
    onEnter: () => {
      qsa(".meter-fill").forEach((fill) => {
        const level = Number(fill.getAttribute("data-level") || "80") / 100;
        gs.to(fill, {
          scaleX: level,
          duration: 1.1,
          ease: "power2.out",
        });
      });
    },
  });

  // Process steps line drawing
  ST.create({
    trigger: "#process",
    start: "top 80%",
    once: true,
    onEnter: () => {
      const icons = qsa(".process-icon-line");
      gs.fromTo(
        icons,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.8,
          ease: "power2.out",
          stagger: 0.08,
        }
      );
      const steps = qsa(".process-step");
      gs.fromTo(
        steps,
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: "power2.out",
          stagger: 0.06,
        }
      );
    },
  });

  // Gallery
  ST.batch(".gallery-item", {
    start: "top 85%",
    onEnter: (batch) =>
      gs.fromTo(
        batch,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.75, stagger: 0.06, ease: "power2.out" }
      ),
  });

  // Contact
  ST.batch(".contact-card, .contact-side", {
    start: "top 85%",
    onEnter: (batch) =>
      gs.fromTo(
        batch,
        { y: 28, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.9, stagger: 0.08, ease: "power2.out" }
      ),
  });
}

/* Initialization */
window.addEventListener("DOMContentLoaded", () => {
  initMode();
  buildProjects();
  buildSkills();
  buildProcess();
  buildGallery();
  initLightbox();
  initForm();
  initTilt();
  updateActiveNav();

  const yearEl = qs("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Start portrait animation slightly after load; hide loader first
  setTimeout(() => {
    hideLoading();
    resolvePortraitSource().then(() => {
      if (!prefersReducedMotion) {
        animatePortrait();
      } else {
        // fallback: show still pencil render + tagline
        const sketchCanvas = qs("#portrait-sketch");
        drawPencilSketchFromPhoto().then((ok) => {
          if (ok && sketchCanvas) sketchCanvas.style.opacity = "1";
        });
        const taglineSpan = qs(".tagline-typed");
        const caret = qs(".tagline-caret");
        startTypewriter(
          taglineSpan,
          caret,
          "Designing Spaces, Creating Experiences."
        );
      }
      initScrollAnimations();
    });
  }, 700);
});

