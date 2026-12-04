(() => {
  "use strict";

  /* ---------------- The eye ---------------- */
  const canvas = document.getElementById("eye");
  const hint = document.getElementById("eyeHint");
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const C = {
    paper: "#eef2f3",
    amber: "#e8a317",
    iris: "#215e7a",
    irisDeep: "#123a4c",
    ink: "#17212b",
    line: "rgba(238,242,243,0.22)",
    faint: "rgba(238,242,243,0.38)"
  };

  let w = 0, h = 0, dpr = 1;
  let gaze = { x: 0, y: 0 };          // current, -1..1
  let target = { x: 0, y: 0 };        // where we want to look
  let lastPointer = -1e9;
  let open = 1;                        // 1 = open, 0 = shut
  let blinkStart = -1;
  let nextAutoBlink = performance.now() + 2500;
  let blinks = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pointAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const nx = (clientX - cx) / (r.width * 0.5);
    const ny = (clientY - cy) / (r.height * 0.5);
    target.x = Math.max(-1, Math.min(1, nx));
    target.y = Math.max(-1, Math.min(1, ny));
    lastPointer = performance.now();
  }

  window.addEventListener("pointermove", e => pointAt(e.clientX, e.clientY), { passive: true });
  window.addEventListener("touchmove", e => {
    const t = e.touches[0];
    if (t) pointAt(t.clientX, t.clientY);
  }, { passive: true });

  function blink() {
    if (blinkStart < 0) blinkStart = performance.now();
  }
  canvas.addEventListener("pointerdown", e => {
    pointAt(e.clientX, e.clientY);
    blink();
    blinks++;
    hint.textContent = blinks === 1 ? "1 blink counted" : blinks + " blinks counted";
  });

  // Shape helpers: lids are smooth curves between the two corners.
  function lidY(t, a, b, upper) {
    // t in -1..1 across the eye
    const s = 1 - t * t;
    const shape = Math.pow(s, 0.85);
    return upper ? -b * shape : b * 0.78 * shape;
  }

  function draw(now) {
    // Blink animation: 90 ms close, 140 ms open
    if (blinkStart >= 0) {
      const t = now - blinkStart;
      if (t < 90) open = 1 - t / 90;
      else if (t < 230) open = (t - 90) / 140;
      else { open = 1; blinkStart = -1; }
    }
    if (!reduceMotion && now > nextAutoBlink) {
      blink();
      nextAutoBlink = now + 2600 + Math.random() * 3800;
    }

    // Idle wander when nobody is pointing
    if (!reduceMotion && now - lastPointer > 2500) {
      const k = now / 1000;
      target.x = Math.sin(k * 0.55) * 0.55 + Math.sin(k * 1.7) * 0.12;
      target.y = Math.sin(k * 0.4 + 1.2) * 0.35;
    }
    gaze.x += (target.x - gaze.x) * 0.12;
    gaze.y += (target.y - gaze.y) * 0.12;

    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.53;
    const a = Math.min(w * 0.4, h * 0.6);        // half eye width
    const bFull = a * 0.46;                        // full lid height
    const b = Math.max(bFull * open, 0.6);
    const N = 16;

    // Landmark points along the lids
    const upper = [], lower = [];
    for (let i = 0; i <= N; i++) {
      const t = -1 + (2 * i) / N;
      upper.push([cx + a * t, cy + lidY(t, a, b, true) - (1 - open) * bFull * 0.15]);
      lower.push([cx + a * t, cy + lidY(t, a, b, false) - (1 - open) * bFull * 0.15]);
    }

    // Brow + cheek constellation (static mesh)
    const brow = [], cheek = [];
    for (let i = 0; i <= 9; i++) {
      const t = -1.05 + (2.1 * i) / 9;
      brow.push([cx + a * 1.05 * t, cy - bFull * 1.6 + bFull * 0.45 * t * t + (t > 0 ? -t * bFull * 0.1 : 0)]);
    }
    for (let i = 0; i <= 7; i++) {
      const t = -0.9 + (1.8 * i) / 7;
      cheek.push([cx + a * 0.95 * t, cy + bFull * 1.45 - bFull * 0.35 * (1 - t * t)]);
    }

    ctx.lineWidth = 1;
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    for (let i = 0; i < brow.length; i++) {
      const j = Math.round((i / (brow.length - 1)) * N);
      ctx.moveTo(brow[i][0], brow[i][1]);
      ctx.lineTo(upper[j][0], upper[j][1]);
      if (i) { ctx.moveTo(brow[i - 1][0], brow[i - 1][1]); ctx.lineTo(brow[i][0], brow[i][1]); }
    }
    for (let i = 0; i < cheek.length; i++) {
      const j = Math.round(((i + 0.5) / cheek.length) * N);
      ctx.moveTo(cheek[i][0], cheek[i][1]);
      ctx.lineTo(lower[j][0], lower[j][1]);
      if (i) { ctx.moveTo(cheek[i - 1][0], cheek[i - 1][1]); ctx.lineTo(cheek[i][0], cheek[i][1]); }
    }
    ctx.stroke();

    // Eye white, clipped iris
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(upper[0][0], upper[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(upper[i][0], upper[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(lower[i][0], lower[i][1]);
    ctx.closePath();
    ctx.fillStyle = C.paper;
    ctx.fill();
    ctx.clip();

    const r = bFull * 0.88;
    const ix = cx + gaze.x * a * 0.48;
    const iy = cy + gaze.y * bFull * 0.32;
    const g = ctx.createRadialGradient(ix, iy, r * 0.2, ix, iy, r);
    g.addColorStop(0, C.iris);
    g.addColorStop(1, C.irisDeep);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ix, iy, r, 0, Math.PI * 2); ctx.fill();

    // iris fibres
    ctx.strokeStyle = "rgba(238,242,243,0.16)";
    ctx.beginPath();
    for (let k = 0; k < 36; k++) {
      const ang = (k / 36) * Math.PI * 2;
      ctx.moveTo(ix + Math.cos(ang) * r * 0.45, iy + Math.sin(ang) * r * 0.45);
      ctx.lineTo(ix + Math.cos(ang) * r * 0.92, iy + Math.sin(ang) * r * 0.92);
    }
    ctx.stroke();

    // pupil
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(ix, iy, r * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.arc(ix - r * 0.18, iy - r * 0.2, r * 0.1, 0, Math.PI * 2); ctx.fill();

    // iris landmark ring (like a face-tracking model's iris points)
    ctx.fillStyle = C.amber;
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(ix + Math.cos(ang) * r, iy + Math.sin(ang) * r, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(ix, iy, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Lid outlines
    ctx.strokeStyle = C.faint;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    upper.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.moveTo(lower[0][0], lower[0][1]);
    lower.forEach(p => ctx.lineTo(p[0], p[1]));
    ctx.stroke();

    // Landmark dots
    ctx.fillStyle = C.amber;
    for (const p of upper.concat(lower)) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = C.faint;
    for (const p of brow.concat(cheek)) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 2, 0, Math.PI * 2); ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  if (window.matchMedia("(pointer: fine)").matches) {
    hint.textContent = "Move your mouse around. Click to blink.";
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(draw);

  /* ---------------- Install as an app ---------------- */
  const installBtn = document.getElementById("installBtn");
  const installText = document.getElementById("installText");
  let deferred = null;

  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  if (standalone) {
    installText.textContent = "You're using the installed app.";
  } else if (isIOS) {
    installText.innerHTML = "In Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.";
  }

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferred = e;
    installBtn.hidden = false;
    installText.textContent = "Install it and it opens like a normal app, with its own icon.";
  });

  installBtn.addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    const choice = await deferred.userChoice;
    deferred = null;
    installBtn.hidden = true;
    installText.textContent = choice.outcome === "accepted"
      ? "Installed. Look for it on your home screen."
      : "Not installed. You can still add it later from Chrome's menu.";
  });

  window.addEventListener("appinstalled", () => {
    installBtn.hidden = true;
    installText.textContent = "Installed. Look for it on your home screen.";
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
