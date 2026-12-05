(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* Nav con fondo al hacer scroll */
  const nav = $(".nav");
  const onScrollNav = () => nav.classList.toggle("scrolled", window.scrollY > 30);
  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();

  /* Nombre que se "decodifica" al cargar */
  const glyphs = "01<>/{}[]#=+*ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function scramble(el, delay) {
    const final = el.dataset.text;
    if (reduce) { el.textContent = final; return; }
    let frame = 0;
    const total = 26;
    el.textContent = final.replace(/./g, " ");
    setTimeout(function tick() {
      frame++;
      el.textContent = final.split("").map((ch, i) => {
        const settleAt = (i / final.length) * total * 0.7 + total * 0.3;
        return frame >= settleAt ? ch : glyphs[(Math.random() * glyphs.length) | 0];
      }).join("");
      if (frame < total) requestAnimationFrame(tick); else el.textContent = final;
    }, delay);
  }
  $$(".scramble").forEach((el, i) => scramble(el, 250 + i * 220));

  /* Capa de visión artificial sobre la foto */
  const vision = $("#vision");
  if (vision) {
    const boxes = $$(".det", vision);
    if (reduce) {
      boxes.forEach(b => b.classList.add("on"));
      vision.classList.add("mesh");
    } else {
      setTimeout(() => vision.classList.add("run"), 400);
      boxes.forEach(b => setTimeout(() => b.classList.add("on"), 900 + Number(b.dataset.delay) * 380));
      setTimeout(() => vision.classList.add("mesh"), 900 + boxes.length * 380 + 200);
      const fps = $("#fps");
      setInterval(() => { if (fps) fps.textContent = (28 + Math.round(Math.random() * 4)) + " fps"; }, 900);
      // Las confianzas oscilan un poco, como en un detector de verdad
      const labels = $$(".det-label b", vision);
      const base = labels.map(l => parseFloat(l.textContent));
      setInterval(() => labels.forEach((l, i) => {
        const v = Math.min(0.99, base[i] - Math.random() * 0.03);
        l.textContent = v.toFixed(2);
      }), 1200);
    }
  }

  /* Fondo: pistas de PCB con impulsos que viajan */
  const pcb = $("#pcb");
  if (pcb) {
    const ctx = pcb.getContext("2d");
    const base = document.createElement("canvas");
    const lit = document.createElement("canvas");
    let W = 0, H = 0, dpr = 1, traces = [], mouse = { x: -999, y: -999 }, running = true;
    const G = 30;
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = pcb.clientWidth; H = pcb.clientHeight;
      [pcb, base, lit].forEach(c => { c.width = W * dpr; c.height = H * dpr; });
      traces = [];
      const used = new Set();
      const cols = Math.ceil(W / G), rows = Math.ceil(H / G);
      const count = Math.round((W * H) / 16000);
      for (let n = 0; n < count; n++) {
        let cx = (Math.random() * cols) | 0, cy = (Math.random() * rows) | 0;
        if (used.has(cx + "," + cy)) continue;
        let d = [0, 2, 4, 6][(Math.random() * 4) | 0];
        const pts = [[cx * G, cy * G]];
        used.add(cx + "," + cy);
        const segs = 2 + ((Math.random() * 4) | 0);
        for (let s = 0; s < segs; s++) {
          const len = 2 + ((Math.random() * 6) | 0);
          let ok = true;
          for (let k = 0; k < len; k++) {
            cx += dirs[d][0]; cy += dirs[d][1];
            const key = cx + "," + cy;
            if (cx < -1 || cy < -1 || cx > cols + 1 || cy > rows + 1 || used.has(key)) { ok = false; break; }
            used.add(key);
          }
          if (!ok) break;
          pts.push([cx * G, cy * G]);
          d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8;
        }
        if (pts.length < 2) continue;
        const lens = [0];
        for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        traces.push({ pts, lens, total: lens[lens.length - 1], t: Math.random(), speed: 40 + Math.random() * 70, pulse: Math.random() < 0.45 });
      }
      drawLayer(base, "rgba(227,154,82,0.16)", "rgba(227,154,82,0.28)");
      drawLayer(lit, "rgba(242,183,122,0.75)", "rgba(242,183,122,0.95)");
      if (reduce) frame(0);
    }

    function drawLayer(c, stroke, pad) {
      const x = c.getContext("2d");
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      x.lineWidth = 1.4; x.lineJoin = "round"; x.lineCap = "round";
      traces.forEach(tr => {
        x.strokeStyle = stroke;
        x.beginPath();
        tr.pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py));
        x.stroke();
        x.fillStyle = "#06150f"; x.strokeStyle = pad; x.lineWidth = 1.6;
        [tr.pts[0], tr.pts[tr.pts.length - 1]].forEach(([px, py]) => { x.beginPath(); x.arc(px, py, 3.2, 0, Math.PI * 2); x.fill(); x.stroke(); });
        x.lineWidth = 1.4;
      });
    }

    function pointAt(tr, dist) {
      const { pts, lens } = tr;
      for (let i = 1; i < pts.length; i++) {
        if (dist <= lens[i]) {
          const f = (dist - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
          return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
        }
      }
      return pts[pts.length - 1];
    }

    let last = 0;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, pcb.width, pcb.height);
      ctx.drawImage(base, 0, 0);
      // Zona iluminada alrededor del puntero
      if (mouse.x > -500) {
        ctx.save();
        ctx.beginPath(); ctx.arc(mouse.x * dpr, mouse.y * dpr, 150 * dpr, 0, Math.PI * 2); ctx.clip();
        const g = ctx.createRadialGradient(mouse.x * dpr, mouse.y * dpr, 0, mouse.x * dpr, mouse.y * dpr, 150 * dpr);
        ctx.globalAlpha = 1;
        ctx.drawImage(lit, 0, 0);
        ctx.globalCompositeOperation = "destination-in";
        g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, pcb.width, pcb.height);
        ctx.restore();
        ctx.drawImage(base, 0, 0);
      }
      // Impulsos
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      traces.forEach(tr => {
        if (!tr.pulse) return;
        if (!reduce) tr.t += (tr.speed * dt) / tr.total;
        if (tr.t > 1.25) tr.t = -0.1 - Math.random() * 0.6;
        if (tr.t < 0 || tr.t > 1) return;
        const head = tr.t * tr.total;
        const tail = Math.max(0, head - 46);
        const steps = 8;
        for (let s = 0; s < steps; s++) {
          const a = pointAt(tr, tail + ((head - tail) * s) / steps);
          const b = pointAt(tr, tail + ((head - tail) * (s + 1)) / steps);
          ctx.strokeStyle = `rgba(94,227,200,${(s / steps) * 0.9})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
        const h = pointAt(tr, head);
        const glow = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], 10);
        glow.addColorStop(0, "rgba(94,227,200,0.9)"); glow.addColorStop(1, "rgba(94,227,200,0)");
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(h[0], h[1], 10, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalCompositeOperation = "source-over";
      if (!reduce && running) requestAnimationFrame(frame);
    }

    const hero = $(".hero");
    hero.addEventListener("pointermove", e => { const r = pcb.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(build, 150); });
    new IntersectionObserver(([e]) => {
      const was = running; running = e.isIntersecting;
      if (running && !was && !reduce) requestAnimationFrame(frame);
    }).observe(hero);
    build();
    if (!reduce) requestAnimationFrame(frame);
  }

  /* Aparición de bloques al hacer scroll */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el, i) => { el.style.transitionDelay = (i % 3) * 90 + "ms"; io.observe(el); });

  /* La pista de experiencia se ilumina con el scroll */
  const trace = $("#trace");
  if (trace) {
    const fill = $(".trace-fill", trace);
    const nodes = $$(".node", trace);
    const update = () => {
      const r = trace.getBoundingClientRect();
      const mid = window.innerHeight * 0.6;
      const p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
      fill.style.setProperty("--fill", (p * 100).toFixed(1) + "%");
      nodes.forEach(n => n.classList.toggle("lit", n.getBoundingClientRect().top + 10 < mid));
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* El correo del pie nunca se corta: si no cabe en una línea, se reduce hasta que cabe */
  const mail = $(".contact-mail");
  if (mail) {
    const fitMail = () => {
      mail.style.fontSize = "";
      const ps = getComputedStyle(mail.parentElement);
      const avail = mail.parentElement.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
      const need = mail.scrollWidth;
      if (need > avail) {
        const px = parseFloat(getComputedStyle(mail).fontSize);
        mail.style.fontSize = Math.floor(px * (avail / need) * 0.98) + "px";
      }
    };
    let mt;
    window.addEventListener("resize", () => { clearTimeout(mt); mt = setTimeout(fitMail, 100); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMail);
    fitMail();
  }

  /* Vídeos de tarjeta: se reproducen en bucle solo cuando se ven; clic = pantalla completa */
  $$(".autoplay-video").forEach(v => {
    if (reduce) { v.controls = true; v.preload = "metadata"; }
    else {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
        else v.pause();
      }, { threshold: 0.25 }).observe(v);
    }
    v.addEventListener("click", () => {
      if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    });
  });

  /* Foco que sigue al ratón en las tarjetas de "qué hago" */
  $$(".pillar").forEach(p => p.addEventListener("pointermove", e => {
    const r = p.getBoundingClientRect();
    p.style.setProperty("--mx", e.clientX - r.left + "px");
    p.style.setProperty("--my", e.clientY - r.top + "px");
  }));

  /* Brazo robótico con cinemática inversa */
  const arm = $("#arm");
  if (arm) {
    const c = arm.getContext("2d");
    let W, H, dpr, L1, L2, base, target = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, hover = false, grip = 0, gripGoal = 0, t0 = performance.now(), visible = false;
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = arm.clientWidth; H = arm.clientHeight;
      arm.width = W * dpr; arm.height = H * dpr;
      const s = Math.min(W, H * 1.2);
      L1 = s * 0.34; L2 = s * 0.30;
      base = { x: W * 0.5, y: H - 46 };
      if (!aim.x) { aim.x = target.x = W * 0.68; aim.y = target.y = H * 0.4; }
      if (W && !visible) requestAnimationFrame(draw);
    }
    function toLocal(e) { const r = arm.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    arm.addEventListener("pointermove", e => { hover = true; aim = toLocal(e); });
    arm.addEventListener("pointerleave", () => { hover = false; });
    arm.addEventListener("pointerdown", e => { hover = true; aim = toLocal(e); gripGoal = 1; });
    window.addEventListener("pointerup", () => { gripGoal = 0; });

    function joint(x, y, r) {
      c.fillStyle = "#0e281e"; c.strokeStyle = "#5ee3c8"; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#5ee3c8"; c.beginPath(); c.arc(x, y, r * 0.3, 0, Math.PI * 2); c.fill();
    }
    function link(a, b, w, col) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(b.x - a.x, b.y - a.y);
      c.save(); c.translate(a.x, a.y); c.rotate(ang);
      const g = c.createLinearGradient(0, -w / 2, 0, w / 2);
      g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
      c.fillStyle = g;
      c.beginPath(); c.roundRect(-w / 2, -w / 2, len + w, w, w / 2); c.fill();
      c.strokeStyle = "rgba(6,21,15,.35)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(w * 0.6, 0); c.lineTo(len - w * 0.6, 0); c.stroke();
      c.restore();
    }
    function draw(now) {
      const t = (now - t0) / 1000;
      if (!hover) { // movimiento en ocho cuando nadie lo controla
        aim = { x: W * 0.5 + Math.sin(t * 0.7) * W * 0.28, y: H * 0.42 + Math.sin(t * 1.4) * H * 0.18 };
      }
      const k = reduce ? 1 : 0.12;
      target.x += (aim.x - target.x) * k; target.y += (aim.y - target.y) * k;
      grip += (gripGoal - grip) * 0.25;

      const sh = { x: base.x, y: base.y - 34 };
      let dx = target.x - sh.x, dy = target.y - sh.y;
      let d = Math.hypot(dx, dy);
      const maxR = L1 + L2 - 2, minR = Math.abs(L1 - L2) + 12;
      const dc = Math.max(minR, Math.min(maxR, d));
      const th = Math.atan2(dy, dx);
      const alpha = Math.acos((L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc));
      const a1 = th - alpha * (dx >= 0 ? 1 : -1);
      const el = { x: sh.x + L1 * Math.cos(a1), y: sh.y + L1 * Math.sin(a1) };
      const wr = { x: sh.x + dc * Math.cos(th), y: sh.y + dc * Math.sin(th) };

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // alcance
      c.strokeStyle = "rgba(94,227,200,.10)"; c.setLineDash([4, 6]); c.lineWidth = 1;
      c.beginPath(); c.arc(sh.x, sh.y, maxR, Math.PI, 0); c.stroke(); c.setLineDash([]);

      // objetivo
      c.strokeStyle = d > maxR ? "rgba(227,154,82,.9)" : "rgba(94,227,200,.9)"; c.lineWidth = 1.5;
      c.beginPath(); c.arc(target.x, target.y, 12, 0, Math.PI * 2);
      c.moveTo(target.x - 20, target.y); c.lineTo(target.x - 6, target.y);
      c.moveTo(target.x + 6, target.y); c.lineTo(target.x + 20, target.y);
      c.moveTo(target.x, target.y - 20); c.lineTo(target.x, target.y - 6);
      c.moveTo(target.x, target.y + 6); c.lineTo(target.x, target.y + 20); c.stroke();
      c.font = "600 11px 'JetBrains Mono', monospace"; c.fillStyle = "rgba(146,168,156,.95)";
      const deg = v => Math.round((v * 180) / Math.PI);
      const a2 = Math.atan2(wr.y - el.y, wr.x - el.x) - a1;
      c.fillText(`θ1 ${deg(-a1)}°  θ2 ${deg(-a2)}°`, Math.min(target.x + 18, W - 130), Math.max(target.y - 18, 16));

      // base
      c.fillStyle = "#0e281e"; c.strokeStyle = "rgba(160,200,180,.25)"; c.lineWidth = 1.5;
      c.beginPath(); c.roundRect(base.x - 70, base.y - 6, 140, 22, 6); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(base.x - 30, base.y - 36, 60, 34, 10); c.fill(); c.stroke();

      link(sh, el, 26, ["#f2b77a", "#c27c3a"]);
      link(el, wr, 20, ["#e9f0eb", "#a9b8af"]);

      // pinza
      const ga = Math.atan2(wr.y - el.y, wr.x - el.x);
      const open = 0.55 - grip * 0.45;
      c.save(); c.translate(wr.x, wr.y); c.rotate(ga);
      c.fillStyle = "#c27c3a";
      c.beginPath(); c.roundRect(-4, -12, 16, 24, 4); c.fill();
      c.strokeStyle = "#e9f0eb"; c.lineWidth = 5; c.lineCap = "round";
      [-1, 1].forEach(sg => {
        c.beginPath(); c.moveTo(12, sg * 8);
        c.lineTo(12 + Math.cos(sg * open) * 18, sg * 8 + Math.sin(sg * open) * 18);
        c.lineTo(12 + Math.cos(sg * open) * 18 + 12, sg * 8 + Math.sin(sg * open) * 18 - sg * 6);
        c.stroke();
      });
      c.restore();

      joint(sh.x, sh.y, 16); joint(el.x, el.y, 13); joint(wr.x, wr.y, 10);
      if (visible && !reduce) requestAnimationFrame(draw);
    }
    size();
    window.addEventListener("resize", size);
    new IntersectionObserver(([e]) => {
      const was = visible; visible = e.isIntersecting;
      if (visible && !was) requestAnimationFrame(draw);
    }).observe(arm);
    requestAnimationFrame(draw);
  }
})();
