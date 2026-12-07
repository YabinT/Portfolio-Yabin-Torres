// Home hero: one bubble per discipline that floats, collides, bounces off the
// edges, shies away from the cursor and can be dragged and thrown, as in the
// first version of the site. Each one filters Selected work through the pills
// js/work-filter.js builds. Counts, links and project names are read from the
// tiles, so a new case changes the bubbles without touching this file.
// Without JS the bubbles sit in a row and link to #work.
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var net = document.querySelector('.hb-net');
    if (!net) return;
    net.classList.add('is-live'); // from here the bubbles are positioned by hand
    var svg = net.querySelector('.hb-lines');
    var work = document.getElementById('work');
    var caption = document.querySelector('.hb-caption');
    var idle = caption.textContent;
    var tiles = [].slice.call(work.querySelectorAll('.feed-tile[data-disciplines]'));
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var isMobile = window.matchMedia('(max-width: 900px)').matches;

    // ---- Data from the tiles ---------------------------------------------
    var names = {}, pairs = {}, max = 0;
    tiles.forEach(function (t) {
      var keys = t.getAttribute('data-disciplines').split(/\s+/).filter(Boolean);
      var title = t.querySelector('.feed-title').textContent.trim();
      keys.forEach(function (k, i) {
        (names[k] = names[k] || []).push(title);
        for (var j = i + 1; j < keys.length; j++) {
          var id = [k, keys[j]].sort().join('|');
          pairs[id] = (pairs[id] || 0) + 1;
        }
      });
    });

    // Starting spots, spread across the width (DOM order).
    var seeds = isMobile
      ? [[0.28, 0.24], [0.68, 0.32], [0.3, 0.72], [0.72, 0.78]]
      : [[0.14, 0.4], [0.4, 0.55], [0.64, 0.38], [0.86, 0.6]];

    var bubbles = [].slice.call(net.querySelectorAll('.hb-bubble')).map(function (el, i) {
      var key = el.getAttribute('data-filter');
      var n = (names[key] || []).length;
      max = Math.max(max, n);
      el.querySelector('.hb-count').textContent = n + (n === 1 ? ' project' : ' projects');
      var speed = isMobile ? 18 + Math.random() * 8 : 28 + Math.random() * 14; // px per second
      var angle = Math.random() * Math.PI * 2;
      return { el: el, key: key, n: n, fx: seeds[i][0], fy: seeds[i][1],
               speed: speed, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
               frozen: false, dragging: false };
    });
    bubbles.forEach(function (b) {
      b.el.style.setProperty('--d', (0.55 + 0.45 * Math.sqrt(b.n / max)).toFixed(3));
    });
    var byKey = {};
    bubbles.forEach(function (b) { byKey[b.key] = b; });

    // A line wherever two disciplines share at least one project.
    var lines = Object.keys(pairs).filter(function (id) {
      var p = id.split('|'); return byKey[p[0]] && byKey[p[1]];
    }).map(function (id) {
      var p = id.split('|');
      var el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svg.appendChild(el);
      return { a: byKey[p[0]], b: byKey[p[1]], el: el };
    });

    // ---- Layout ----------------------------------------------------------
    var W = 0, H = 0, placed = false;
    function measure() {
      W = net.clientWidth; H = net.clientHeight;
      bubbles.forEach(function (b) {
        b.r = b.el.offsetWidth / 2;
        if (!placed) { b.x = b.fx * W; b.y = b.fy * H; }
        walls(b);
      });
      if (!placed) { for (var i = 0; i < 100; i++) collide(true); placed = true; }
      render();
    }

    function walls(b) {
      if (b.x < b.r)     { b.x = b.r;     b.vx =  Math.abs(b.vx); }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r)     { b.y = b.r;     b.vy =  Math.abs(b.vy); }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy); }
    }

    // Elastic collisions; a held or hovered bubble acts as a fixed wall.
    function collide(separateOnly) {
      for (var i = 0; i < bubbles.length; i++) {
        for (var j = i + 1; j < bubbles.length; j++) {
          var a = bubbles[i], c = bubbles[j];
          var aFix = a.frozen || a.dragging, cFix = c.frozen || c.dragging;
          if (aFix && cFix) continue;
          var dx = c.x - a.x, dy = c.y - a.y;
          var dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
          var min = a.r + c.r;
          if (dist >= min) continue;
          var nx = dx / dist, ny = dy / dist, overlap = min - dist, dot;
          if (aFix) {
            c.x += nx * overlap; c.y += ny * overlap;
            dot = c.vx * nx + c.vy * ny;
            if (!separateOnly && dot < 0) { c.vx -= 2 * nx * dot * 0.88; c.vy -= 2 * ny * dot * 0.88; }
          } else if (cFix) {
            a.x -= nx * overlap; a.y -= ny * overlap;
            dot = a.vx * nx + a.vy * ny;
            if (!separateOnly && dot > 0) { a.vx -= 2 * nx * dot * 0.88; a.vy -= 2 * ny * dot * 0.88; }
          } else {
            a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
            c.x += nx * overlap / 2; c.y += ny * overlap / 2;
            dot = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
            if (!separateOnly && dot < 0) {
              a.vx += nx * dot * 0.88; a.vy += ny * dot * 0.88;
              c.vx -= nx * dot * 0.88; c.vy -= ny * dot * 0.88;
            }
          }
        }
      }
      bubbles.forEach(function (b) { if (!b.dragging) walls(b); });
    }

    // ---- Cursor: bubbles shy away from it, the one under it stops --------
    var cursor = { x: 0, y: 0, active: false };
    net.addEventListener('mousemove', function (e) {
      var r = net.getBoundingClientRect();
      cursor.x = e.clientX - r.left; cursor.y = e.clientY - r.top; cursor.active = true;
    });
    net.addEventListener('mouseleave', function () { cursor.active = false; });

    // ---- Drag and throw (mouse only; on touch the page must still scroll) --
    var drag = null, suppressClick = false;
    bubbles.forEach(function (b) {
      b.el.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        e.preventDefault();
        var r = net.getBoundingClientRect();
        drag = { b: b, ox: e.clientX - r.left - b.x, oy: e.clientY - r.top - b.y,
                 sx: b.x, sy: b.y, px: b.x, py: b.y, tvx: 0, tvy: 0, moved: false };
        b.dragging = true;
        b.el.classList.add('is-dragging');
      });
    });
    document.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var r = net.getBoundingClientRect(), b = drag.b;
      b.x = Math.max(b.r, Math.min(W - b.r, e.clientX - r.left - drag.ox));
      b.y = Math.max(b.r, Math.min(H - b.r, e.clientY - r.top - drag.oy));
      if (Math.hypot(b.x - drag.sx, b.y - drag.sy) > 6) drag.moved = true;
    });
    document.addEventListener('pointerup', function () {
      if (!drag) return;
      var b = drag.b, MAX = 420;
      b.vx = drag.tvx; b.vy = drag.tvy;
      var spd = Math.hypot(b.vx, b.vy);
      if (spd > MAX) { b.vx = b.vx / spd * MAX; b.vy = b.vy / spd * MAX; }
      if (spd < 1) { var a = Math.random() * Math.PI * 2; b.vx = Math.cos(a) * b.speed; b.vy = Math.sin(a) * b.speed; }
      suppressClick = drag.moved;
      b.dragging = false;
      b.el.classList.remove('is-dragging');
      drag = null;
    });

    // ---- Tick ------------------------------------------------------------
    var last = 0;
    function tick(now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;

      if (drag && dt > 0) { // smoothed throw velocity
        drag.tvx = drag.tvx * 0.6 + (drag.b.x - drag.px) / dt * 0.4;
        drag.tvy = drag.tvy * 0.6 + (drag.b.y - drag.py) / dt * 0.4;
        drag.px = drag.b.x; drag.py = drag.b.y;
      }

      bubbles.forEach(function (b) {
        if (b.frozen || b.dragging) return;
        // Cursor repulsion, as in the first version.
        if (cursor.active) {
          var dx = b.x - cursor.x, dy = b.y - cursor.y, d = Math.hypot(dx, dy), R = W * 0.2;
          if (d < R && d > 0.1) {
            var f = (1 - d / R) * 420 * dt;
            b.vx += dx / d * f; b.vy += dy / d * f;
          }
        }
        // Ease back to the natural drift after a push or a throw.
        var spd = Math.hypot(b.vx, b.vy) || 0.001;
        if (spd > b.speed) { var k = Math.pow(0.4, dt); b.vx *= k; b.vy *= k; }
        else if (spd < b.speed * 0.8) { b.vx *= 1.03; b.vy *= 1.03; }
        var cap = 240;
        if (spd > cap && !cursor.active) { b.vx = b.vx / spd * cap; b.vy = b.vy / spd * cap; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        walls(b);
      });
      collide(false);
      render();
      requestAnimationFrame(tick);
    }

    function render() {
      bubbles.forEach(function (b) {
        b.el.style.transform = 'translate(' + (b.x - b.r).toFixed(1) + 'px,' + (b.y - b.r).toFixed(1) + 'px)';
      });
      lines.forEach(function (l) {
        l.el.setAttribute('x1', l.a.x.toFixed(1)); l.el.setAttribute('y1', l.a.y.toFixed(1));
        l.el.setAttribute('x2', l.b.x.toFixed(1)); l.el.setAttribute('y2', l.b.y.toFixed(1));
      });
    }

    // ---- Hover: list the projects, light the lines -----------------------
    function show(b) {
      caption.innerHTML = '';
      var s = document.createElement('strong');
      s.textContent = b.el.querySelector('.hb-label').textContent + ': ';
      caption.appendChild(s);
      caption.appendChild(document.createTextNode(names[b.key].join(', ')));
      lines.forEach(function (l) {
        var on = l.a === b || l.b === b;
        l.el.classList.toggle('is-lit', on);
        l.el.classList.toggle('is-dim', !on);
      });
    }
    function hide() {
      caption.textContent = idle;
      lines.forEach(function (l) { l.el.classList.remove('is-lit', 'is-dim'); });
    }

    bubbles.forEach(function (b) {
      b.el.addEventListener('mouseenter', function () { b.frozen = true; show(b); });
      b.el.addEventListener('mouseleave', function () { b.frozen = false; hide(); });
      b.el.addEventListener('focus', function () { show(b); });
      b.el.addEventListener('blur', hide);

      // ---- Click: filter Selected work and go there ----------------------
      b.el.addEventListener('click', function (e) {
        if (suppressClick) { e.preventDefault(); suppressClick = false; return; }
        var pill = work.querySelector('.work-filter-btn[data-filter="' + b.key + '"]');
        if (!pill) return; // no JS filter: the link just goes to #work
        e.preventDefault();
        if (pill.getAttribute('aria-pressed') !== 'true') pill.click();
        sync();
        var navH = document.querySelector('nav').offsetHeight;
        window.scrollTo({ top: work.getBoundingClientRect().top + window.scrollY - navH,
                          behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });

    // The pills under "Selected work" still work on their own; the bubbles
    // show whichever discipline is on.
    function sync() {
      var on = work.querySelector('.work-filter-btn[aria-pressed="true"]');
      var key = on ? on.getAttribute('data-filter') : 'all';
      bubbles.forEach(function (b) { b.el.classList.toggle('is-active', b.key === key); });
    }
    work.addEventListener('click', function (e) { if (e.target.closest('.work-filter-btn')) sync(); });

    measure();
    new ResizeObserver(measure).observe(net);
    if (!reduceMotion) requestAnimationFrame(tick);
  });
})();
