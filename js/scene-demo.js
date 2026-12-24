// How it works mockup: one big scene. Marks the step being read and swaps the large picture.
(function () {
  var scene = document.querySelector('[data-scene]');
  if (!scene || !('IntersectionObserver' in window)) return;
  var steps = scene.querySelectorAll('.scene-step');
  var count = scene.querySelector('.scene__count');

  function set(n) {
    scene.dataset.step = n;
    scene.style.setProperty('--step', n);
    steps.forEach(function (s, i) { s.classList.toggle('is-active', i + 1 === n); });
    if (count) count.textContent = '0' + n + ' / 03';
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) set(Number(e.target.dataset.n));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });

  steps.forEach(function (s) { io.observe(s); });
  set(1);
})();
