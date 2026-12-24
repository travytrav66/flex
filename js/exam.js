/* Exam start page and exam page.
 *
 * The countdown here is only what the test-taker sees. The server has to record the
 * start time, reject late submissions and do the grading: anything in a browser can be changed.
 *
 * Settings, on <form class="exam-form">:
 *   data-minutes="30"          length of the exam
 *   data-seconds-left="1423"   optional: time left according to the server. Used instead of the browser's own record.
 *                              After Save & Finish Later, print the time that was left when the exam was saved.
 *   data-on-timeout="stop"     "stop" locks the answers and offers a restart; "submit" sends whatever is filled in
 *   data-preview               remove when the server is connected, so the buttons really send the form
 */
(function () {
  var root = document.querySelector('[data-exam-id]');
  if (!root) return;
  var KEY = 'exam-deadline-' + root.getAttribute('data-exam-id');
  var store = {
    get: function () { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch (e) { return 0; } },
    set: function (v) { try { sessionStorage.setItem(KEY, v); } catch (e) { /* private mode: clock restarts on reload */ } },
    clear: function () { try { sessionStorage.removeItem(KEY); } catch (e) { /* nothing stored */ } }
  };

  // ---- Start page: Begin always starts a fresh clock ----
  var begin = document.querySelector('[data-begin]');
  if (begin) begin.addEventListener('click', store.clear);

  var form = document.querySelector('.exam-form');
  if (!form) return;

  var rail = document.querySelector('.exam-rail');
  var toggle = rail.querySelector('.exam-rail__toggle');
  var digits = rail.querySelectorAll('.clock__digits span:not(.clock__colon)');
  var ticks = rail.querySelectorAll('.clock__ticks i');
  var warning = rail.querySelector('.exam-rail__warning');
  var live = document.querySelector('[data-live]');
  var missing = document.querySelector('.exam-missing');
  var timeUp = document.getElementById('time-up');
  var preview = document.getElementById('preview-note');

  var total = Number(form.getAttribute('data-minutes')) * 60;
  var leaving = false; // true once the form is sent or time is up, so the browser doesn't warn
  var over = false;

  // ---- Countdown ----
  var serverLeft = form.getAttribute('data-seconds-left');
  var deadline = serverLeft ? Date.now() + Number(serverLeft) * 1000 : store.get();
  if (!deadline) {
    deadline = Date.now() + total * 1000;
    store.set(deadline);
  }

  var NOTICES = [[60, '1 minute left'], [300, '5 minutes left'], [600, '10 minutes left']];
  var lastNotice = null;

  function tick() {
    if (over) return;
    var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    var text = String(Math.floor(left / 60)).padStart(2, '0') + String(left % 60).padStart(2, '0');
    digits.forEach(function (d, i) { if (d.textContent !== text[i]) d.textContent = text[i]; });

    var lit = Math.ceil(left / total * ticks.length);
    ticks.forEach(function (t, i) { t.classList.toggle('is-spent', i >= lit); });

    rail.classList.toggle('is-low', left <= 300 && left > 60);
    rail.classList.toggle('is-last', left <= 60);

    var notice = NOTICES.find(function (n) { return left <= n[0]; });
    if (left > 0 && notice && notice !== lastNotice) {
      lastNotice = notice;
      live.textContent = notice[1];
      warning.textContent = notice[0] === 60 ? 'Last minute. Submit now to keep your answers.' : notice[0] === 300 ? 'Under 5 minutes left' : '';
    }
    if (left === 0) finish();
  }

  function finish() {
    over = true;
    leaving = true;
    clearInterval(timer);
    warning.textContent = 'Time is up';
    if (form.getAttribute('data-on-timeout') === 'submit') {
      var field = document.createElement('input');
      field.type = 'hidden';
      field.name = 'action';
      field.value = 'timeout';
      form.appendChild(field);
      send('timeout');
      return;
    }
    form.querySelectorAll('input, textarea, button').forEach(function (el) { el.disabled = true; });
    if (preview.open) preview.close();
    timeUp.showModal();
  }

  var timer = setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);
  timeUp.addEventListener('cancel', function (e) { e.preventDefault(); });
  timeUp.addEventListener('close', function () { timeUp.showModal(); }); // a second Escape closes it anyway

  // ---- Progress ----
  var groups = Array.prototype.slice.call(form.querySelectorAll('fieldset.exam-q'));
  var questions = groups.filter(function (g) { return !g.classList.contains('exam-rate'); });
  var ratings = groups.filter(function (g) { return g.classList.contains('exam-rate'); });
  var attest = form.querySelector('[name="attest"]');
  var isDone = function (g) { return !!g.querySelector('input:checked'); };

  function update() {
    var done = questions.filter(isDone).length;
    document.querySelectorAll('[data-count-questions]').forEach(function (el) { el.textContent = done + ' of ' + questions.length + ' answered'; });
    questions.forEach(function (q) {
      var link = rail.querySelector('a[href="#' + q.id + '"]');
      var on = isDone(q);
      link.classList.toggle('is-done', on);
      link.setAttribute('aria-label', 'Question ' + link.textContent + (on ? ', answered' : ', not answered'));
    });
  }

  form.addEventListener('change', function (e) {
    var group = e.target.closest('fieldset.exam-q');
    var error = group && group.querySelector('.exam-q__error');
    if (error) {
      error.remove();
      group.removeAttribute('aria-describedby');
      var link = rail.querySelector('a[href="#' + group.id + '"]');
      if (link) link.classList.remove('is-missed');
    }
    update();
    if (!missing.hidden && !findMissing().length) missing.hidden = true;
  });

  // ---- Question map on phones ----
  function setMap(open) {
    toggle.setAttribute('aria-expanded', String(open));
    rail.classList.toggle('is-open', open);
  }
  toggle.addEventListener('click', function () { setMap(toggle.getAttribute('aria-expanded') !== 'true'); });
  rail.addEventListener('click', function (e) { if (e.target.closest('a')) setMap(false); });
  document.addEventListener('click', function (e) { if (!rail.contains(e.target)) setMap(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && rail.classList.contains('is-open')) { setMap(false); toggle.focus(); }
  });

  // ---- Submit and save ----
  function findMissing() {
    var list = groups.filter(function (g) { return !isDone(g); }).map(function (g) { return { id: g.id, label: g.getAttribute('data-label') }; });
    if (!attest.checked) list.push({ id: 'statement', label: 'Statement' });
    return list;
  }

  function showMissing(list) {
    var ul = missing.querySelector('ul');
    ul.textContent = '';
    list.forEach(function (item) {
      var a = document.createElement('a');
      a.href = '#' + item.id;
      a.textContent = item.label.replace('Question ', '');
      a.setAttribute('aria-label', item.label);
      var li = document.createElement('li');
      li.appendChild(a);
      ul.appendChild(li);

      var group = document.getElementById(item.id);
      if (!group.matches('fieldset') || group.querySelector('.exam-q__error')) return;
      var p = document.createElement('p');
      p.className = 'exam-q__error';
      p.id = item.id + '-error';
      p.textContent = 'Choose an answer.';
      group.appendChild(p);
      group.setAttribute('aria-describedby', p.id);
      var link = rail.querySelector('a[href="#' + item.id + '"]');
      if (link) link.classList.add('is-missed');
    });
    var q = questions.filter(function (g) { return !isDone(g); }).length;
    var r = ratings.filter(function (g) { return !isDone(g); }).length;
    var parts = [];
    if (q) parts.push(q + (q === 1 ? ' question' : ' questions'));
    if (r) parts.push(r + (r === 1 ? ' evaluation rating' : ' evaluation ratings'));
    if (!attest.checked) parts.push('the statement');
    var last = parts.pop();
    missing.querySelector('p').textContent = 'Before you can submit, you still need to complete ' + (parts.length ? parts.join(', ') + ' and ' + last : last) + '.';
    missing.hidden = false;
    missing.focus();
  }

  function send(action) {
    if (form.hasAttribute('data-preview')) {
      preview.querySelector('[data-preview-text]').textContent = {
        submit: 'Everything is filled in. On the live site, this is where the exam is sent for grading.',
        save: 'On the live site, this is where your answers are saved and the clock is paused, so you can finish later.',
        timeout: 'Time is up. On the live site, this is where the answers so far are sent automatically.'
      }[action];
      preview.showModal();
      return false;
    }
    leaving = true;
    store.clear();
    if (action === 'timeout') form.submit();
    return true;
  }

  form.addEventListener('submit', function (e) {
    var action = e.submitter && e.submitter.value === 'save' ? 'save' : 'submit';
    if (action === 'submit') {
      var list = findMissing();
      if (list.length) { e.preventDefault(); showMissing(list); return; }
    }
    if (!send(action)) e.preventDefault();
  });

  window.addEventListener('beforeunload', function (e) {
    if (leaving || !form.querySelector('input:checked')) return;
    e.preventDefault();
    e.returnValue = '';
  });

  update();
  tick();
})();
