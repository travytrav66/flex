// Course search page: filters, sorts and labels the list on the page as you choose.
//
// The form uses the same names as the PHP page (q, profession, state, category), plus hours and sort,
// so with PHP connected it can also be submitted and answered by the server.
// Each course is an <li data-id data-license data-topics data-hours data-price> in course-search.html.
// Needs js/course-data.js (state lists, search words) and js/approvals.js (who accepts us in each state).
(function () {
  var form = document.getElementById('course-filters');
  var list = document.getElementById('course-list');
  if (!form || !list) return;

  var DATA = window.FLEX_COURSE_DATA;
  var APPROVALS = window.FLEX_APPROVALS || {};
  var STORE = 'flex-finder'; // also written by the homepage finder (js/main.js)
  var OT = '3';
  var KENTUCKY = '18'; // its board names the Texas approval as enough, so our courses count there

  var search = document.getElementById('course-q');
  var sort = document.getElementById('course-sort');
  var count = document.getElementById('course-count');
  var chips = document.getElementById('course-chips');
  var board = document.getElementById('course-board');
  var empty = document.getElementById('no-results');
  var fixes = document.getElementById('no-results-fixes');
  var badge = document.getElementById('filters-badge');
  var toggle = document.getElementById('filters-toggle');
  var pageTitle = document.title;

  var plain = function (s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  };
  var words = function (s) { return s ? s.split(' ') : []; };

  var courses = Array.prototype.map.call(list.children, function (el, i) {
    var id = el.getAttribute('data-id');
    var title = el.querySelector('.listing__title a').textContent.trim();
    return {
      el: el, id: id, order: i, title: title,
      license: words(el.getAttribute('data-license')),
      topics: words(el.getAttribute('data-topics')),
      hours: parseFloat(el.getAttribute('data-hours')),
      price: parseFloat(el.getAttribute('data-price')),
      label: el.querySelector('.listing__counts'),
      text: ' ' + plain(title) + ' ' + (DATA.words[id] || '')
    };
  });

  // ---- State rules, copied from how the current search page answers ----
  var stateMatch = function (c, f) {
    var isPT = f.profession && f.profession !== OT;
    if (isPT && DATA.lists[f.state]) return DATA.lists[f.state].indexOf(c.id) > -1;
    if (f.profession && c.license.indexOf(f.profession) === -1) return false;
    var only = DATA.onlyIn[c.id]; // state law courses show in their own state only
    return !only || only === f.state;
  };

  // "Counts in ...": only where the board's list names the course, or where that state's own board accepts us
  var ownBoard = function (state, name) {
    var info = APPROVALS[state];
    if (!info || info.limited) return false;
    if (/^Alabama/.test(name)) return false; // Alabama leaves the decision to the therapist
    if (state === KENTUCKY) return true;
    return info.by.some(function (b) { return b.indexOf(name.replace(/^US /, '')) > -1; });
  };
  var countsIn = function (c, f, name) {
    if (!f.state || !f.profession || f.profession === OT) return false;
    if (c.license.indexOf(f.profession) === -1 && !DATA.lists[f.state]) return false;
    if (DATA.lists[f.state]) return DATA.lists[f.state].indexOf(c.id) > -1;
    if (DATA.lawOf[c.id] && DATA.lawOf[c.id] !== f.state) return false; // another state's law course
    return ownBoard(f.state, name);
  };

  // ---- Read and match ----
  var read = function () {
    var hours = form.querySelector('[name="hours"]:checked');
    return {
      q: search.value.trim(),
      profession: form.elements.profession.value,
      state: form.elements.state.value,
      category: form.elements.category.value,
      hours: hours ? hours.value : '',
      sort: sort.value
    };
  };

  var matches = function (c, f) {
    if (f.state) { if (!stateMatch(c, f)) return false; }
    else if (f.profession && c.license.indexOf(f.profession) === -1) return false;
    if (f.category && c.topics.indexOf(f.category) === -1) return false;
    if (f.hours) {
      var range = f.hours.split('-');
      if (c.hours < +range[0] || (range[1] && c.hours > +range[1])) return false;
    }
    // every word you type has to start a word in the title or description
    return words(plain(f.q)).every(function (w) { return c.text.indexOf(' ' + w) > -1; });
  };
  var find = function (f) { return courses.filter(function (c) { return matches(c, f); }); };

  var ORDER = {
    title: function (a, b) { return a.title.localeCompare(b.title); },
    'title-desc': function (a, b) { return b.title.localeCompare(a.title); },
    hours: function (a, b) { return a.hours - b.hours; },
    'hours-desc': function (a, b) { return b.hours - a.hours; },
    price: function (a, b) { return a.price - b.price; },
    'price-desc': function (a, b) { return b.price - a.price; }
  };

  // ---- Names for the filters in use ----
  var selected = function (name) { var s = form.elements[name]; return s.options[s.selectedIndex].text; };
  var stateName = function () { return selected('state').replace(/^(District|US)/, 'the $1'); };
  var active = function (f) {
    var out = [];
    if (f.q) out.push({ key: 'q', text: '“' + f.q + '”' });
    if (f.profession) out.push({ key: 'profession', text: selected('profession') });
    if (f.state) out.push({ key: 'state', text: selected('state') === 'Other' ? 'Other state' : selected('state') });
    if (f.category) out.push({ key: 'category', text: selected('category') });
    if (f.hours) out.push({ key: 'hours', text: form.querySelector('[name="hours"]:checked').parentNode.textContent.trim() + ' hours' });
    return out;
  };
  var without = function (f, key) { var g = Object.assign({}, f); g[key] = ''; return g; };
  var plural = function (n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); };

  var button = function (cls, text, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    var span = document.createElement('span');
    span.textContent = text;
    b.appendChild(span);
    b.addEventListener('click', onClick);
    return b;
  };
  var CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

  // ---- Change filters ----
  var set = function (f) {
    search.value = f.q || '';
    ['profession', 'state', 'category'].forEach(function (name) {
      form.elements[name].value = f[name] || '';
      if (form.elements[name].selectedIndex < 0) form.elements[name].value = '';
    });
    var radios = Array.prototype.slice.call(form.querySelectorAll('[name="hours"]'));
    (radios.filter(function (r) { return r.value === (f.hours || ''); })[0] || radios[0]).checked = true;
    sort.value = f.sort || '';
    if (sort.selectedIndex < 0) sort.value = '';
  };
  var remove = function (key) {
    set(without(read(), key));
    update();
    count.focus({ preventScroll: true }); // the button that was pressed is gone
  };
  var clearAll = function () {
    set({ sort: sort.value });
    update();
    count.focus({ preventScroll: true });
  };

  // ---- Who accepts us in this state ----
  var showBoard = function (f, any) {
    board.textContent = '';
    if (!any || !f.state || selected('state') === 'Other') { board.hidden = true; return; }
    var name = stateName();
    var info = APPROVALS[f.state];
    var text;
    if (!f.profession) {
      text = 'Choose PT or PTA as well to see what counts in ' + name + '.';
    } else if (f.profession === OT) {
      text = 'Our board approvals are for PTs and PTAs. Check with your OT board before you take a course.';
    } else if (!info) {
      text = 'Check with the ' + name.replace(/^the /, '') + ' board before you take a course. We don’t have an approval on file there.';
    } else {
      text = 'We’re accepted by the ' + info.by.join(' and the ') + '.';
      if (info.limited) text = 'Only certain courses count in ' + name + ', and this list shows only those. ' + text;
      if (info.note) text += ' ' + info.note;
      if (!info.limited && !DATA.lists[f.state] && !ownBoard(f.state, selected('state')) && !info.note) {
        text += ' Confirm with your own board that it takes that approval.';
      }
    }
    board.textContent = text;
    board.hidden = false;
  };

  // ---- Help when nothing matches ----
  var showFixes = function (f, on) {
    fixes.textContent = '';
    var help = on.map(function (a) { return { key: a.key, text: a.text, n: find(without(f, a.key)).length }; })
      .filter(function (a) { return a.n > 0; })
      .sort(function (a, b) { return b.n - a.n; });
    help.forEach(function (a) {
      fixes.appendChild(button('btn btn--outline', 'Remove ' + a.text + ' (' + plural(a.n, 'course') + ')', function () { remove(a.key); }));
    });
    fixes.appendChild(button('btn btn--dark', 'Clear all filters', clearAll));
    document.getElementById('no-results-tip').textContent = help.length
      ? 'Remove one of these to see courses again.'
      : 'No single filter is the cause, so start over and add them back one at a time.';
  };

  // ---- Remember license and state on this device ----
  var remember = function (f) {
    try {
      if (f.profession || f.state) localStorage.setItem(STORE, JSON.stringify({ profession: f.profession, state: f.state }));
      else localStorage.removeItem(STORE);
    } catch (e) { /* private browsing: nothing is remembered */ }
  };
  var recall = function () {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  };

  // ---- Put it on the page ----
  var update = function () {
    var f = read();
    var found = find(f);
    var on = active(f);
    var name = f.state ? selected('state') : '';

    if (tip) hideTip();
    var ordered = courses.slice().sort(function (a, b) { return (ORDER[f.sort] ? ORDER[f.sort](a, b) : 0) || a.order - b.order; });
    ordered.forEach(function (c) {
      var show = found.indexOf(c) > -1;
      c.el.hidden = !show;
      var ok = show && countsIn(c, f, name);
      c.label.hidden = !ok;
      c.label.textContent = ok ? 'Counts in ' + stateName() : '';
      list.appendChild(c.el);
    });

    var hours = found.reduce(function (sum, c) { return sum + c.hours; }, 0);
    count.textContent = plural(found.length, 'course') + (found.length ? ', ' + plural(Math.round(hours), 'hour') : '');

    chips.textContent = '';
    on.forEach(function (a) {
      var chip = button('chip', a.text, function () { remove(a.key); });
      chip.setAttribute('aria-label', 'Remove filter: ' + a.text);
      chip.insertAdjacentHTML('beforeend', CROSS);
      chips.appendChild(chip);
    });
    if (on.length > 1) chips.appendChild(button('chip chip--clear', 'Clear all', clearAll));

    var inPanel = on.filter(function (a) { return a.key !== 'q'; }).length;
    badge.hidden = !inPanel;
    badge.textContent = inPanel;

    showBoard(f, found.length > 0);
    empty.hidden = found.length > 0;
    if (!found.length) showFixes(f, on);

    document.title = on.length ? on.map(function (a) { return a.text; }).join(', ') + ' | ' + pageTitle : pageTitle;
    remember(f);

    // Keep the address in step, so a filtered list can be bookmarked or shared
    var params = new URLSearchParams();
    ['q', 'profession', 'state', 'category', 'hours', 'sort'].forEach(function (k) { if (f[k]) params.set(k, f[k]); });
    var qs = params.toString();
    try { history.replaceState(null, '', qs ? '?' + qs : location.pathname); } catch (e) { /* opened as a file */ }
  };

  // ---- Start: the address wins, then what was remembered ----
  var start = {};
  new URLSearchParams(location.search).forEach(function (v, k) { start[k] = v; });
  if (!('profession' in start) && !('state' in start)) {
    var saved = recall();
    start.profession = saved.profession;
    start.state = saved.state;
  }
  set(start);
  update();

  // The search box updates on input. Its change event fires as you click away, and redrawing then would swallow that click
  form.addEventListener('change', function (e) { if (e.target !== search) update(); });
  var typing;
  search.addEventListener('input', function () { clearTimeout(typing); typing = setTimeout(update, 150); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearTimeout(typing);
    update();
    search.blur(); // closes the phone keyboard
  });

  // ---- Tooltips (CE Broker icon, hours that vary): hover, focus or tap ----
  // On touch the first tap shows the tooltip and a second tap follows the link.
  var tip = document.getElementById('course-tip');
  var tipFor = null;
  var hideTimer;
  var touch = false;
  var showTip = function (link) {
    clearTimeout(hideTimer);
    if (tipFor === link) return;
    if (tipFor) tipFor.removeAttribute('aria-describedby');
    tipFor = link;
    tip.textContent = link.getAttribute('data-tip');
    tip.hidden = false;
    link.setAttribute('aria-describedby', 'course-tip');
    var r = link.getBoundingClientRect();
    var left = r.left + r.width / 2 - tip.offsetWidth / 2;
    left = Math.min(Math.max(16, left), document.documentElement.clientWidth - tip.offsetWidth - 16);
    var top = r.top - tip.offsetHeight - 2;
    if (top < 90) top = r.bottom + 2; // stay clear of the sticky header
    tip.style.left = left + window.scrollX + 'px';
    tip.style.top = top + window.scrollY + 'px';
  };
  var hideTip = function () {
    clearTimeout(hideTimer);
    if (tipFor) tipFor.removeAttribute('aria-describedby');
    tipFor = null;
    tip.hidden = true;
  };
  var hideSoon = function () { clearTimeout(hideTimer); hideTimer = setTimeout(hideTip, 200); };
  Array.prototype.forEach.call(list.querySelectorAll('[data-tip]'), function (link) {
    var wasOpen = false;
    link.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') showTip(link); });
    link.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hideSoon(); });
    link.addEventListener('pointerdown', function (e) { touch = e.pointerType !== 'mouse'; wasOpen = tipFor === link; });
    link.addEventListener('focus', function () { showTip(link); });
    link.addEventListener('blur', hideSoon);
    link.addEventListener('click', function (e) {
      if (touch && !wasOpen) { e.preventDefault(); showTip(link); }
      touch = false;
    });
  });
  tip.addEventListener('pointerenter', function () { clearTimeout(hideTimer); });
  tip.addEventListener('pointerleave', hideSoon);
  document.addEventListener('click', function (e) { if (tipFor && !e.target.closest('[data-tip], .tip')) hideTip(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });

  toggle.addEventListener('click', function () {
    var open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    document.getElementById('filters').classList.toggle('is-open', open);
  });
})();
