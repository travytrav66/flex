// "How it works" demo: one step at a time, a sample question, and a certificate stamp.
(function () {
  var root = document.querySelector('[data-demo]');
  if (!root) return;
  var steps = root.querySelectorAll('.demo-step');
  var panels = root.querySelectorAll('.demo-panel');
  var feedback = root.querySelector('[data-feedback]');
  var toCert = root.querySelector('[data-next="3"]');
  var certCourse = root.querySelector('[data-cert-course]');
  var certDate = root.querySelector('[data-cert-date]');
  var passed = false;

  certDate.textContent = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  function show(n, focus) {
    n = String(n);
    panels.forEach(function (p) {
      var on = p.getAttribute('data-panel') === n;
      p.hidden = !on;
      p.classList.toggle('is-entering', on);
    });
    steps.forEach(function (s) {
      var k = s.getAttribute('data-goto');
      if (k === n) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      s.classList.toggle('is-done', Number(k) < Number(n));
    });
    if (focus) {
      var title = root.querySelector('[data-panel="' + n + '"] .demo-panel__title, [data-panel="' + n + '"] .demo-cert');
      if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); }
    }
  }

  function chosenCourse() {
    var c = root.querySelector('input[name="demo-course"]:checked');
    return c ? c.value : 'Fall Prevention';
  }

  function resetQuiz() {
    passed = false;
    toCert.disabled = true;
    feedback.textContent = '';
    feedback.removeAttribute('data-state');
    root.querySelectorAll('input[name="demo-answer"]').forEach(function (i) {
      i.checked = false;
      i.closest('.demo-choice').classList.remove('is-right', 'is-wrong');
    });
  }

  root.addEventListener('click', function (e) {
    var go = e.target.closest('[data-goto]');
    var next = e.target.closest('[data-next]');
    var target = go ? go.getAttribute('data-goto') : next ? next.getAttribute('data-next') : null;
    if (!target) return;
    if (target === '3' && !passed && go) target = '2'; // the certificate waits until the question is answered
    if (next && target === '1') resetQuiz();
    if (target === '3') certCourse.textContent = chosenCourse();
    show(target, true);
  });

  root.addEventListener('change', function (e) {
    var input = e.target;
    if (input.name !== 'demo-answer') return;
    root.querySelectorAll('input[name="demo-answer"]').forEach(function (i) {
      i.closest('.demo-choice').classList.remove('is-right', 'is-wrong');
    });
    var label = input.closest('.demo-choice');
    if (input.hasAttribute('data-correct')) {
      passed = true;
      label.classList.add('is-right');
      feedback.setAttribute('data-state', 'right');
      feedback.textContent = 'Correct. That\u2019s how the exam works, one question at a time.';
      toCert.disabled = false;
    } else {
      label.classList.remove('is-wrong'); void label.offsetWidth; label.classList.add('is-wrong');
      feedback.setAttribute('data-state', 'wrong');
      feedback.textContent = 'Not quite. Try again, it costs nothing.';
    }
  });

  show(1, false);
})();
