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
      }
    });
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
