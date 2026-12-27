(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  // ---- Mobile nav ----
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
      document.body.classList.toggle('nav-open', !open);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        toggle.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
        document.body.classList.remove('nav-open');
      }
    });
  }

  // ---- Header shrinks once you scroll ----
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 24); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ---- Scroll reveals (once) ----
  var reveals = document.querySelectorAll('[data-reveal]');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  // ---- Count-up numbers ----
  var counters = document.querySelectorAll('[data-count]');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var end = parseInt(el.getAttribute('data-count'), 10);
        var start = null;
        var dur = 1400;
        var step = function (t) {
          if (!start) start = t;
          var p = Math.min((t - start) / dur, 1);
          var eased = 1 - Math.pow(1 - p, 4);
          el.textContent = Math.round(end * eased);
          if (p < 1) requestAnimationFrame(step);
        };
        el.textContent = '0';
        requestAnimationFrame(step);
        cio.unobserve(el);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  // ---- Course finder: "Other" license goes to its own page ----
  var finder = document.getElementById('finder');
  var license = document.getElementById('finder-license');
  var state = document.getElementById('finder-state');
  if (finder && license && state) {
    license.addEventListener('change', function () {
      var isOther = license.value === 'other';
      state.disabled = isOther;
      state.required = !isOther;
    });
    finder.addEventListener('submit', function (e) {
      if (license.value === 'other') {
        e.preventDefault();
        window.location.href = 'https://www.flextherapistceus.com/other-license-types.php';
        return;
      }
      // The course search page starts from these answers (js/course-search.js)
      try { localStorage.setItem('flex-finder', JSON.stringify({ profession: license.value, state: state.value })); } catch (err) { /* not remembered */ }
    });
  }

  // ---- How it works: draw the path, then pop in each graphic as the line reaches it ----
  // Arrival points are measured from the drawing itself, so the art can be moved freely.
  // Without JS, or with reduced motion, the finished drawing just shows.
  var pathArt = document.querySelector('.how-path');
  if (pathArt && !reduceMotion && 'IntersectionObserver' in window) {
    var LINE_SPEED = 480;    // drawing units per second
    var TANGLE_SPEED = 1000; // the tangle (PsychCE) is one long scribble, so it goes faster
    var DASH = 9;            // matches stroke-dasharray in _how-path.scss

    var strokes = [];
    var drawTime = 0;
    pathArt.querySelectorAll('.how-path__tangle, .how-path__line').forEach(function (el) {
      var dashed = el.classList.contains('how-path__line');
      var length = el.getTotalLength();
      var time = length / (dashed ? LINE_SPEED : TANGLE_SPEED);
      strokes.push({ el: el, dashed: dashed, length: length, start: drawTime, time: time });
      drawTime += time;
    });

    // Second at which the line first touches a graphic's sheet
    var arrival = function (item) {
      if (item.classList.contains('how-path__item--start')) return 0;
      var sheet = item.querySelector('.how-path__sheet');
      if (!sheet) return drawTime; // the arrowhead
      var toLocal = item.parentNode.transform.baseVal.consolidate().matrix.inverse();
      var x = sheet.x.baseVal.value, y = sheet.y.baseVal.value;
      var w = sheet.width.baseVal.value, h = sheet.height.baseVal.value;
      for (var i = 0; i < strokes.length; i++) {
        if (!strokes[i].dashed) continue;
        for (var d = 0; d <= strokes[i].length; d += 2) {
          var p = strokes[i].el.getPointAtLength(d).matrixTransform(toLocal);
          if (p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h) {
            return strokes[i].start + d / LINE_SPEED;
          }
        }
      }
      return drawTime;
    };
    var pieces = Array.prototype.map.call(pathArt.querySelectorAll('.how-path__item'), function (el) {
      return { el: el, at: arrival(el) };
    });

    // Show only the first `drawn` units of a stroke, keeping its dashes in place
    var drawStroke = function (s, drawn) {
      s.el.style.visibility = drawn > 0 ? 'visible' : 'hidden';
      if (drawn >= s.length) { s.el.style.strokeDasharray = ''; return; }
      var dashes = [];
      if (s.dashed) {
        while (drawn > DASH * 2) { dashes.push(DASH, DASH); drawn -= DASH * 2; }
        drawn = Math.min(drawn, DASH);
      }
      dashes.push(drawn, s.length + 1);
      s.el.style.strokeDasharray = dashes.join(' ');
    };
    var drawAt = function (t) {
      strokes.forEach(function (s) { drawStroke(s, Math.max(0, t - s.start) / s.time * s.length); });
      pieces.forEach(function (p) { if (t >= p.at) p.el.classList.add('is-on'); });
    };

    pathArt.classList.add('is-animated');
    drawAt(-1);

    // Wait until most of the drawing is on screen, so the beginning isn't missed
    var pathObserver = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      pathObserver.disconnect();
      var began = null;
      var frame = function (now) {
        if (began === null) began = now;
        var t = (now - began) / 1000;
        drawAt(t);
        if (t < drawTime) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }, { threshold: 0.6 });
    pathObserver.observe(pathArt);
  }

  // ---- Savings calculator ----
  var range = document.getElementById('hours');
  if (range) {
    var out = document.getElementById('hours-out');
    var pay = document.querySelector('[data-calc="pay"]');
    var verdict = document.querySelector('[data-calc="verdict"]');
    var RATE = 9, UNLIMITED = 99;
    var update = function () {
      var h = parseInt(range.value, 10);
      var cost = h * RATE;
      var pct = ((h - range.min) / (range.max - range.min)) * 100;
      range.style.setProperty('--fill', pct + '%');
      out.textContent = h + (h === 1 ? ' hr' : ' hrs');
      pay.textContent = '$' + cost;
      if (cost > UNLIMITED) {
        verdict.textContent = "You'd save $" + (cost - UNLIMITED) + ' with Unlimited.';
        verdict.dataset.state = 'save';
      } else if (cost === UNLIMITED) {
        verdict.textContent = "It's a tie. Unlimited gives you room to grow.";
        verdict.dataset.state = 'tie';
      } else {
        verdict.textContent = 'Pay as you pass is cheaper for you.';
        verdict.dataset.state = 'pay';
      }
    };
    range.addEventListener('input', update);
    update();
  }

  // ---- FAQ accordions: animate open and close ----
  // Animates each <details> between its closed and open height; without JS they still open instantly.
  document.querySelectorAll('.faq details').forEach(function (d) {
    var summary = d.querySelector('summary');
    if (!summary) return;
    var anim = null;
    var DUR = 420;
    var EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

    summary.addEventListener('click', function (e) {
      if (reduceMotion || !d.animate) return; // let the browser toggle it instantly
      e.preventDefault();
      d.style.overflow = 'hidden';
      var start = d.offsetHeight + 'px';
      var opening = !d.open || d.classList.contains('is-closing');
      if (anim) anim.cancel();

      if (opening) {
        d.classList.remove('is-closing');
        d.open = true;
        var end = d.offsetHeight + 'px';
        anim = d.animate({ height: [start, end] }, { duration: DUR, easing: EASE });
        var body = d.querySelector('summary ~ *');
        if (body) body.animate({ opacity: [0, 1], transform: ['translateY(-6px)', 'none'] }, { duration: DUR, easing: EASE });
      } else {
        d.classList.add('is-closing');
        var endClosed = summary.offsetHeight + 'px';
        anim = d.animate({ height: [start, endClosed] }, { duration: DUR - 80, easing: EASE });
      }

      anim.onfinish = function () {
        if (d.classList.contains('is-closing')) { d.open = false; d.classList.remove('is-closing'); }
        d.style.overflow = '';
        anim = null;
      };
      anim.oncancel = function () { anim = null; };
    });
  });
})();
