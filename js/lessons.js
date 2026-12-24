// Lesson-by-lesson mode for a course page. Runs after js/course.js, on <main data-course="..." data-paged>.
// Handles moving between lessons, which ones are done, the opening patient question and bringing back missed questions.
(function () {
  var main = document.querySelector('[data-paged]');
  if (!main) return;

  var all = function (sel, root) { return Array.prototype.slice.call((root || main).querySelectorAll(sel)); };
  var KEY = 'course:' + main.getAttribute('data-course') + ':lessons';
  var saved = { at: null, done: {}, hunch: {}, missed: {}, first: {} };
  try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* storage blocked or empty */ }
  var save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* keep working without it */ }
  };

  var views = all('[data-view]');
  var lessons = all('[data-lesson]');
  var shell = main.querySelector('[data-lessons]');
  var outline = main.querySelector('[data-outline]');
  var bar = main.querySelector('[data-progress]');
  var lessonOf = function (id) { return lessons.indexOf(document.getElementById(id).closest('[data-lesson]')); };

  // ---- Progress: lessons finished, not distance scrolled ----
  var renderDone = function () {
    var count = lessons.filter(function (l) { return saved.done[l.id]; }).length;
    bar.setAttribute('aria-valuenow', count);
    bar.firstElementChild.style.setProperty('--p', count / lessons.length);
    all('[data-count-done]').forEach(function (el) { el.textContent = count + ' of ' + lessons.length; });
    all('[data-for]').forEach(function (item) { item.querySelector('.outline__done').hidden = !saved.done[item.getAttribute('data-for')]; });
    all('[data-status]').forEach(function (el) { el.textContent = saved.done[el.getAttribute('data-status')] ? 'Done' : el.getAttribute('data-time'); });

    var next = lessons.filter(function (l) { return l.id === saved.at && !saved.done[l.id]; })[0] || lessons.filter(function (l) { return !saved.done[l.id]; })[0];
    var link = main.querySelector('[data-continue]');
    link.setAttribute('href', '#' + (next || lessons[lessons.length - 1]).id);
    link.firstElementChild.textContent = next ? (saved.at ? 'Continue with lesson ' : 'Start lesson ') + (lessons.indexOf(next) + 1) : 'Review the last lesson';
  };

  var renderScore = function () {
    var ids = Object.keys(saved.first);
    if (!ids.length) return;
    var right = ids.filter(function (id) { return saved.first[id]; }).length;
    main.querySelector('[data-finish-score]').textContent = 'You got ' + right + ' of ' + ids.length + (ids.length === 1 ? ' question' : ' questions') + ' right the first time. Section 2 looks at what happens inside the muscle.';
  };

  // ---- Missed questions come back in later lessons, then all together in the review ----
  var bringBack = function (view) {
    var slot = view.querySelector('[data-again]');
    if (!slot) return;
    var here = lessons.indexOf(view);
    var review = slot.getAttribute('data-again') === 'all';
    var ids = Object.keys(saved.missed).filter(function (id) { return document.getElementById(id) && lessonOf(id) < here; });
    if (!review) ids = ids.slice(0, 2);
    slot.textContent = '';
    slot.className = 'check check--again';
    slot.hidden = !ids.length;
    if (!ids.length) return;

    var head = document.createElement('header');
    head.className = 'check__head';
    head.innerHTML = '<h3></h3><p></p>';
    head.firstChild.textContent = ids.length === 1 ? 'Try this one again' : 'Try these again';
    head.lastChild.textContent = 'You missed ' + (ids.length === 1 ? 'it' : 'them') + ' earlier in this section.';
    slot.appendChild(head);
    var list = document.createElement('ol');
    list.className = 'check__list';
    slot.appendChild(list);
    ids.forEach(function (id) { list.appendChild(repeat(id)); });
  };

  // A fresh copy of a question, with its answers in a different order
  var repeat = function (id) {
    var from = main.querySelector('[data-question="' + id + '"]');
    var answer = Number(from.getAttribute('data-answer'));
    var q = from.cloneNode(true);
    q.classList.remove('is-correct');
    ['data-question', 'data-answer'].forEach(function (a) { q.removeAttribute(a); });
    q.querySelector('.question__text').id = 'again-' + id;
    var group = q.querySelector('.question__options');
    group.setAttribute('aria-labelledby', 'again-' + id);
    var options = all('.option', q);
    var right = options[answer];
    options = options.slice(2).concat(options.slice(0, 2));
    var body = q.querySelector('.feedback__body');
    body.hidden = true;
    options.forEach(function (btn, i) {
      btn.classList.remove('is-right', 'is-wrong');
      btn.setAttribute('aria-disabled', 'false');
      btn.querySelector('.option__key').textContent = 'ABCD'[i];
      group.appendChild(btn);
      btn.addEventListener('click', function () {
        if (btn.getAttribute('aria-disabled') === 'true') return;
        options.forEach(function (o) { o.setAttribute('aria-disabled', 'true'); });
        right.classList.add('is-right');
        if (btn === right) { q.classList.add('is-correct'); delete saved.missed[id]; save(); } else btn.classList.add('is-wrong');
        q.querySelector('.feedback__verdict').textContent = btn === right ? 'Correct.' : 'Not quite. The answer is ' + 'ABCD'[options.indexOf(right)] + '.';
        body.hidden = false;
      });
    });
    return q;
  };

  main.addEventListener('course:answer', function (e) {
    var id = e.detail.id;
    if (!(id in saved.first)) saved.first[id] = e.detail.correct;
    if (!e.detail.correct) saved.missed[id] = 1; // answering again right away doesn't clear it, a later lesson does
    save();
    renderScore();
  });

  // ---- The opening patient question: no right or wrong yet, just a first answer to come back to ----
  all('[data-hunch]').forEach(function (box) {
    var id = box.getAttribute('data-hunch');
    var options = all('.option', box);
    var recall = main.querySelector('[data-hunch-recall="' + id + '"]');
    var show = function () {
      var pick = saved.hunch[id];
      options.forEach(function (btn, i) {
        btn.classList.toggle('is-picked', i === pick);
        btn.setAttribute('aria-pressed', String(i === pick));
      });
      if (pick === undefined) return;
      box.querySelector('[data-hunch-status]').textContent = 'Got it. You’ll come back to this patient at the end of the section.';
      recall.textContent = 'Your first answer was “' + options[pick].querySelector('.option__text').textContent + '.”';
      recall.hidden = false;
    };
    options.forEach(function (btn, i) { btn.addEventListener('click', function () { saved.hunch[id] = i; save(); show(); }); });
    show();
  });

  // ---- Moving between lessons ----
  var current = null;
  var show = function (view, moveFocus) {
    if (view === current) return;
    var close = document.querySelector('[data-player]:not([hidden]) [data-act="close"]');
    if (close) close.click();
    current = view;
    var isLesson = lessons.indexOf(view) > -1;
    views.forEach(function (v) { v.classList.toggle('is-open', v === view); });
    shell.classList.toggle('is-open', isLesson);
    if (isLesson) {
      bringBack(view);
      saved.at = view.id;
      save();
      main.querySelector('[data-current]').textContent = (lessons.indexOf(view) + 1) + '. ' + view.querySelector('h2').textContent;
      all('[data-for]').forEach(function (item) {
        var on = item.getAttribute('data-for') === view.id;
        item.classList.toggle('is-current', on);
        if (on) item.firstElementChild.setAttribute('aria-current', 'true');
        else item.firstElementChild.removeAttribute('aria-current');
      });
    }
    renderDone();
    if (!moveFocus) return;
    window.scrollTo({ top: isLesson ? shell.getBoundingClientRect().top + window.scrollY : 0, behavior: 'instant' });
    view.querySelector('h1, h2').focus({ preventScroll: true });
  };
  // Links to anything that isn't a lesson, such as a reference, leave the current lesson open
  var route = function (moveFocus) {
    var view = views.filter(function (v) { return '#' + v.id === location.hash; })[0];
    if (view || !current || !location.hash) show(view || views[0], moveFocus);
  };
  window.addEventListener('hashchange', function () { route(true); });

  all('[data-finish]').forEach(function (link) {
    link.addEventListener('click', function () {
      saved.done[link.closest('[data-lesson]').id] = 1;
      save();
      renderDone();
    });
  });

  main.querySelector('[data-restart]').addEventListener('click', function () {
    try { [KEY, KEY.replace(/:lessons$/, '')].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* nothing saved */ }
    location.replace(location.pathname + location.search);
  });

  // Listening opens the folded details first, so nothing in the lesson is skipped
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-listen]');
    if (btn) all('.more', btn.closest('[data-lesson]')).forEach(function (d) { d.open = true; });
  }, true);

  renderScore();
  route(location.hash !== '');
})();
