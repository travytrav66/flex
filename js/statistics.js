// Category bar on physical-therapy-statistics.html: marks the section being read
(function () {
  var nav = document.querySelector('.stat-nav');
  if (!nav) return;
  var list = nav.querySelector('ul');
  var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
  var sections = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var current = null;
  var queued = false;

  var update = function () {
    queued = false;
    var line = nav.offsetHeight + window.innerHeight * 0.25;
    var active = null;
    sections.forEach(function (section, i) {
      if (section && section.getBoundingClientRect().top <= line) active = links[i];
    });
    if (active === current) return;
    if (current) current.removeAttribute('aria-current');
    if (active) {
      active.setAttribute('aria-current', 'true');
      // On phones the bar scrolls sideways: keep the marked category in view
      list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
    }
    current = active;
  };
  var queue = function () {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();
