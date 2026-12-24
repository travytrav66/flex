// Interactive course engine. Nothing here is specific to one course or one site:
// it reads its content from the markup, and <main data-course="..."> names the saved progress.
(function () {
  var main = document.querySelector('[data-course]');
  if (!main) return;
  // data-paged: js/lessons.js shows one lesson at a time and keeps its own progress, so scroll tracking stays off
  var paged = main.hasAttribute('data-paged');

  var body = main.querySelector('.course__body');
  var each = function (sel, fn, root) { Array.prototype.forEach.call((root || main).querySelectorAll(sel), fn); };

  // ---- Saved progress (this browser only) ----
  var KEY = 'course:' + main.getAttribute('data-course');
  var saved = { place: null, read: {}, answers: {}, decisions: {} };
  try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* storage blocked or empty */ }
  var save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* keep working without it */ }
  };

  // ---- Readable blocks: used for progress, saved place and narration ----
  var SKIP = '.check, .decision__label, .decision__q, .decision__options, .decision__status, .stepper, .flips, .sources, [data-noread]';
  var lessons = Array.prototype.slice.call(body.querySelectorAll('[data-lesson]'));
  var blocks = [];
  lessons.forEach(function (lesson) {
    var n = 0;
    each('h2, h3, h4, h5, .prose p, .ptable, .faq summary', function (el) {
      if (el.closest(SKIP)) return;
      blocks.push({ el: el, lesson: lesson, id: lesson.id + ':' + n++, words: el.textContent.trim().split(/\s+/).length });
    }, lesson);
  });
  var visible = function (el) { return el.getClientRects().length > 0; };

  // ---- Outline ----
  var outline = main.querySelector('[data-outline]');
  var toggle = outline.querySelector('.outline__toggle');
  var currentLabel = outline.querySelector('[data-current]');
  var bar = outline.querySelector('[data-progress]');
  var setOutline = function (open) {
    outline.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', function () { setOutline(!outline.classList.contains('is-open')); });
  outline.addEventListener('click', function (e) { if (e.target.closest('a')) setOutline(false); });
  document.addEventListener('click', function (e) { if (!outline.contains(e.target)) setOutline(false); });

  var LINE = 140; // px from the top of the screen that counts as "reading here"

  // The bar and percentage follow the page: 0% where the first section starts, 100% where the last one ends
  var renderProgress = function () {
    if (paged) return;
    var top = lessons[0].getBoundingClientRect().top - LINE;
    var length = lessons[lessons.length - 1].getBoundingClientRect().bottom - window.innerHeight - top;
    var share = Math.min(1, Math.max(0, -top / Math.max(1, length)));
    var pct = Math.round(share * 100);
    bar.firstElementChild.style.setProperty('--p', share);
    if (bar.getAttribute('aria-valuenow') === String(pct)) return;
    bar.setAttribute('aria-valuenow', pct);
    each('[data-pct]', function (el) { el.textContent = pct + '%'; }, outline);
  };

  // A section gets its tick once nearly all of what's showing in it has been on screen, and keeps it between visits
  var renderTicks = function () {
    if (paged) return;
    var perLesson = {};
    blocks.forEach(function (b) {
      if (!saved.read[b.id] && !visible(b.el)) return;
      var l = perLesson[b.lesson.id] = perLesson[b.lesson.id] || { all: 0, read: 0 };
      l.all += b.words;
      if (saved.read[b.id]) l.read += b.words;
    });
    each('[data-for]', function (item) {
      var l = perLesson[item.getAttribute('data-for')];
      item.querySelector('.outline__done').hidden = !(l && l.read / l.all >= 0.9);
    }, outline);
  };

  // Current section and topic
  var topics = Array.prototype.slice.call(body.querySelectorAll('[data-topic]'));
  var lastTopic = null;
  var lastLesson = null;
  var above = function (list) {
    var found = null;
    list.some(function (el) {
      if (el.getBoundingClientRect().top > LINE) return true;
      found = el;
      return false;
    });
    return found;
  };
  var trackPosition = function () {
    if (paged) return;
    var lesson = above(lessons) || lessons[0];
    var topic = above(topics);
    if (topic && !lesson.contains(topic)) topic = null;
    if (lesson === lastLesson && topic === lastTopic) return;
    lastLesson = lesson;
    lastTopic = topic;
    each('[data-for]', function (item) {
      item.classList.toggle('is-current', item.getAttribute('data-for') === lesson.id);
    }, outline);
    each('.outline__topics a, .outline__link', function (a) {
      var id = a.getAttribute('href').slice(1);
      if (id === (topic || lesson).id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }, outline);
    var link = outline.querySelector('[data-for="' + lesson.id + '"] .outline__link');
    var num = link.querySelector('.outline__num').textContent;
    currentLabel.textContent = (num ? num + '. ' : '') + link.children[1].textContent;
  };

  // Mark what scrolls past as read. Jumping ahead with a link doesn't count what was skipped.
  var lastY = window.scrollY;
  var jumping = false;
  var settle;
  var markRead = function () {
    if (paged) return;
    var y = window.scrollY;
    var skipped = Math.abs(y - lastY) > window.innerHeight;
    lastY = y;
    if (jumping || skipped) return;
    var changed = false;
    var place = null;
    blocks.forEach(function (b) {
      if (!visible(b.el)) return;
      var r = b.el.getBoundingClientRect();
      if (r.bottom > 60 && !place) place = b.id;
      if (r.bottom > 60 && r.top < window.innerHeight * 0.85 && !saved.read[b.id]) { saved.read[b.id] = 1; changed = true; }
    });
    var box = body.getBoundingClientRect();
    if (box.top <= window.innerHeight * 0.6 && box.bottom > 0 && place) saved.place = place;
    if (changed) renderTicks();
  };
  document.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) { jumping = true; requestUpdate(); } });

  var ticking = false;
  var update = function () {
    ticking = false;
    renderProgress();
    trackPosition();
    markRead();
  };
  var requestUpdate = function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
    clearTimeout(settle);
    settle = setTimeout(function () { jumping = false; markRead(); save(); }, 200);
  };
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  // Answers, case reasoning and late images change the page's length without a scroll
  if (window.ResizeObserver) new ResizeObserver(requestUpdate).observe(body);

  // ---- Resume ----
  var resume = main.querySelector('[data-resume]');
  var placeBlock = blocks.filter(function (b) { return b.id === saved.place; })[0];
  if (resume && placeBlock && placeBlock !== blocks[0]) {
    resume.firstElementChild.textContent = 'Continue the course';
    var note = main.querySelector('[data-resume-note]');
    var heading = placeBlock.lesson.querySelector('h2');
    each('[data-topic]', function (t) {
      if (t === placeBlock.el || t.compareDocumentPosition(placeBlock.el) & Node.DOCUMENT_POSITION_FOLLOWING) heading = t.querySelector('.case__title') || t;
    }, placeBlock.lesson);
    var lessonTitle = placeBlock.lesson.querySelector('h2').textContent;
    var name = heading.textContent;
    note.textContent = 'You left off in ' + (name === lessonTitle ? name : lessonTitle + ', at “' + name + '.”');
    if (name === lessonTitle) note.textContent += '.';
    note.hidden = false;
    resume.addEventListener('click', function (e) {
      e.preventDefault();
      var el = visible(placeBlock.el) ? placeBlock.el : placeBlock.el.closest('.case') || placeBlock.lesson;
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    });
  }

  // ---- Knowledge checks ----
  each('[data-check]', function (check) {
    var questions = Array.prototype.slice.call(check.querySelectorAll('[data-question]'));
    var foot = check.querySelector('.check__foot');
    var score = check.querySelector('.check__score');
    var reset = check.querySelector('.check__reset');

    var show = function (q) {
      var id = q.getAttribute('data-question');
      var right = Number(q.getAttribute('data-answer'));
      var picked = saved.answers[id];
      var done = picked !== undefined;
      q.classList.toggle('is-correct', picked === right);
      each('.option', function (btn, i) {
        btn.setAttribute('aria-disabled', String(done));
        btn.classList.toggle('is-right', done && i === right);
        btn.classList.toggle('is-wrong', done && i === picked && i !== right);
      }, q);
      q.querySelector('.feedback__verdict').textContent = !done ? '' : picked === right ? 'Correct.' : 'Not quite. The answer is ' + 'ABCD'[right] + '.';
      q.querySelector('.feedback__body').hidden = !done;
    };
    var tally = function () {
      var answered = questions.filter(function (q) { return saved.answers[q.getAttribute('data-question')] !== undefined; });
      var correct = answered.filter(function (q) { return q.classList.contains('is-correct'); });
      var finished = answered.length === questions.length;
      foot.classList.toggle('is-on', finished);
      reset.hidden = !finished;
      score.textContent = finished ? correct.length + ' of ' + questions.length + ' correct' : '';
    };

    questions.forEach(function (q) {
      each('.option', function (btn, i) {
        btn.addEventListener('click', function () {
          if (btn.getAttribute('aria-disabled') === 'true') return;
          saved.answers[q.getAttribute('data-question')] = i;
          save();
          show(q);
          tally();
          q.dispatchEvent(new CustomEvent('course:answer', { bubbles: true, detail: { id: q.getAttribute('data-question'), correct: q.classList.contains('is-correct') } }));
        });
      }, q);
      show(q);
    });
    reset.addEventListener('click', function () {
      questions.forEach(function (q) { delete saved.answers[q.getAttribute('data-question')]; show(q); });
      save();
      tally();
      questions[0].querySelector('.option').focus();
    });
    tally();
  });

  // ---- Case decisions: any choice opens the reasoning, and the others stay open to explore ----
  each('[data-decision]', function (box) {
    var id = box.getAttribute('data-decision');
    var options = Array.prototype.slice.call(box.querySelectorAll('.option'));
    var status = box.querySelector('.decision__status');
    var show = function () {
      var picks = saved.decisions[id] || [];
      options.forEach(function (btn, i) {
        var on = picks.indexOf(i) > -1;
        var best = btn.getAttribute('data-verdict') === 'best';
        btn.classList.toggle('is-right', on && best);
        btn.classList.toggle('is-wrong', on && !best);
        btn.setAttribute('aria-pressed', String(on));
        btn.nextElementSibling.hidden = !on;
      });
      if (picks.length) {
        var last = options[picks[picks.length - 1]];
        status.textContent = last.getAttribute('data-verdict') === 'best' ? 'That matches the course’s approach. Here’s the reasoning.' : 'The course takes a different approach. Here’s the reasoning.';
        box.classList.add('is-decided');
      }
    };
    options.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        var picks = saved.decisions[id] = saved.decisions[id] || [];
        if (picks.indexOf(i) === -1) picks.push(i);
        save();
        show();
      });
    });
    show();
  });

  // ---- Flip cards ----
  each('[data-flip]', function (card) {
    card.addEventListener('click', function () {
      card.setAttribute('aria-expanded', String(card.getAttribute('aria-expanded') !== 'true'));
    });
  });

  // ---- Study decks: key term cards, one at a time ----
  each('[data-deck]', function (deck) {
    var cards = Array.prototype.slice.call(deck.querySelectorAll('.flips li'));
    var at = 0;
    var controls = document.createElement('div');
    controls.className = 'deck__controls';
    controls.innerHTML = '<button type="button" class="btn btn--outline"><span>Back</span></button><span class="deck__count" aria-live="polite"></span><button type="button" class="btn btn--dark"><span>Next term</span></button>';
    deck.appendChild(controls);
    var back = controls.firstElementChild;
    var next = controls.lastElementChild;
    var go = function (i) {
      at = i;
      cards.forEach(function (card, n) {
        card.classList.toggle('is-on', n === at);
        card.inert = n !== at;
        card.querySelector('[data-flip]').setAttribute('aria-expanded', 'false');
      });
      controls.children[1].textContent = (at + 1) + ' of ' + cards.length;
      back.disabled = at === 0;
      next.firstElementChild.textContent = at === cards.length - 1 ? 'Start over' : 'Next term';
    };
    back.addEventListener('click', function () { go(at - 1); if (back.disabled) next.focus(); });
    next.addEventListener('click', function () { go(at === cards.length - 1 ? 0 : at + 1); });
    deck.classList.add('is-live');
    go(0);
  });

  // ---- Term definitions: hover, focus or tap ----
  var tip = document.getElementById('term-tip');
  var tipFor = null;
  var hideTimer;
  var showTip = function (link) {
    clearTimeout(hideTimer);
    if (tipFor === link) return;
    var id = link.getAttribute('data-term');
    var card = document.getElementById('term-' + id);
    if (tipFor) tipFor.removeAttribute('aria-describedby');
    tipFor = link;
    tip.textContent = '';
    var name = document.createElement('strong');
    name.textContent = card.querySelector('.flip__name').textContent;
    tip.appendChild(name);
    tip.appendChild(document.createTextNode(card.querySelector('.flip__back').textContent));
    tip.hidden = false;
    link.setAttribute('aria-describedby', 'term-tip');
    var r = link.getClientRects()[0];
    var left = Math.min(Math.max(16, r.left), document.documentElement.clientWidth - tip.offsetWidth - 16);
    var top = r.bottom + 10;
    if (top + tip.offsetHeight > window.innerHeight && r.top - tip.offsetHeight > 70) top = r.top - tip.offsetHeight - 10;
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
  each('[data-term]', function (link) {
    link.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') showTip(link); });
    link.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hideSoon(); });
    link.addEventListener('focus', function () { showTip(link); });
    link.addEventListener('blur', hideSoon);
    link.addEventListener('click', function (e) { e.preventDefault(); showTip(link); });
  });
  tip.addEventListener('pointerenter', function () { clearTimeout(hideTimer); });
  tip.addEventListener('pointerleave', hideSoon);
  document.addEventListener('click', function (e) { if (tipFor && !e.target.closest('[data-term], .tip')) hideTip(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    hideTip();
    if (outline.classList.contains('is-open')) { setOutline(false); toggle.focus(); }
  });

  // ---- Step-by-step diagrams ----
  each('[data-stepper]', function (fig) {
    var steps = Array.prototype.slice.call(fig.querySelectorAll('.stepper__step'));
    var at = 0;
    var controls = document.createElement('div');
    controls.className = 'stepper__controls';
    controls.innerHTML = '<button type="button" class="btn btn--outline"><span>Back</span></button><span class="stepper__count"></span><button type="button" class="btn btn--dark"><span>Next step</span></button>';
    fig.querySelector('.stepper__steps').after(controls);
    fig.querySelector('.stepper__steps').setAttribute('aria-live', 'polite');
    var back = controls.firstElementChild;
    var next = controls.lastElementChild;
    var go = function (i) {
      at = i;
      steps.forEach(function (s, n) { s.classList.toggle('is-on', n === at); });
      each('[data-show]', function (el) {
        el.classList.toggle('is-on', el.getAttribute('data-show').split(' ').indexOf(String(at + 1)) > -1);
      }, fig);
      controls.children[1].textContent = 'Step ' + (at + 1) + ' of ' + steps.length;
      back.disabled = at === 0;
      next.firstElementChild.textContent = at === steps.length - 1 ? 'Start over' : 'Next step';
    };
    back.addEventListener('click', function () { go(at - 1); if (back.disabled) next.focus(); });
    next.addEventListener('click', function () { go(at === steps.length - 1 ? 0 : at + 1); });
    fig.classList.add('is-live');
    go(0);
  });

  // ---- References live in a closed <details>, so open it before jumping to one ----
  var openReference = function (hash) {
    if (/^#ref-\d+$/.test(hash)) document.getElementById('references').open = true;
  };
  main.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#ref-"]');
    if (a) openReference(a.getAttribute('href'));
  });
  openReference(location.hash);

  // ---- Narration: the browser's built-in text-to-speech ----
  var synth = window.speechSynthesis;
  if (synth && window.SpeechSynthesisUtterance) {
    var player = document.querySelector('[data-player]');
    var now = player.querySelector('[data-now]');
    var main_btn = player.querySelector('[data-act="toggle"]');
    var index = -1;   // block being read
    var part = 0;     // sentence within it
    var parts = [];
    var paused = false;
    var run = 0;      // bumps on every jump, so stale "end" events are ignored

    // Always Samantha, the voice built into Apple devices. Anywhere else, the device's own English voice reads instead.
    var getVoice = function () {
      var voices = synth.getVoices();
      return voices.filter(function (v) { return /^Samantha\b/.test(v.name); })[0] || null;
    };
    getVoice(); // some browsers only start loading voices once they're asked for

    // Say ranges and symbols the way a clinician would
    var speakable = function (el) {
      if (el.matches('.ptable')) {
        var heads = el.querySelectorAll('thead th');
        return el.caption.textContent + '. ' + Array.prototype.map.call(el.tBodies[0].rows, function (row) {
          return row.cells[0].textContent + ': ' + heads[1].textContent + ', ' + row.cells[1].textContent + '. ' + heads[2].textContent + ', ' + row.cells[2].textContent + '.';
        }).join(' ').replace(/(\d)\s*[-–]\s*(\d)/g, '$1 to $2');
      }
      var copy = el.cloneNode(true);
      each('sup', function (s) { s.remove(); }, copy);
      return copy.textContent.replace(/\s+/g, ' ').trim()
        .replace(/30-15-15-15/g, '30, 15, 15, 15')
        .replace(/(\d)\s*[-–]\s*(\d)/g, '$1 to $2')
        .replace(/(\d)\/(\d)/g, '$1 out of $2')
        .replace(/1RM/g, 'one rep max')
        .replace(/≥\s?/g, 'at least ').replace(/>\s?/g, 'over ').replace(/<\s?/g, 'under ')
        .replace(/mmHg/g, 'millimeters of mercury')
        .replace(/κ/g, ' kappa ').replace(/1α/g, '1 alpha').replace(/VO₂/g, 'V O 2');
    };
    var split = function (text) { return text.match(/[^.!?]+(?:[.!?]+(?!\s|$)[^.!?]*)*[.!?]*\s*/g) || [text]; };

    var mark = function (el) {
      each('.is-speaking', function (x) { x.classList.remove('is-speaking'); });
      if (el) el.classList.add('is-speaking');
    };
    var setPaused = function (p) {
      paused = p;
      player.classList.toggle('is-paused', p);
      main_btn.setAttribute('aria-label', p ? 'Play' : 'Pause');
    };
    var speak = function () {
      if (part >= parts.length) return step(1);
      var mine = ++run;
      var u = new SpeechSynthesisUtterance(parts[part]);
      var voice = getVoice();
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.onend = function () { if (mine === run && !paused) { part++; speak(); } };
      u.onerror = function (e) { if (mine === run && e.error !== 'interrupted' && e.error !== 'canceled') setPaused(true); };
      synth.speak(u);
    };
    var halt = function () { run++; synth.cancel(); };
    var play = function (i) {
      halt();
      index = i;
      var b = blocks[i];
      parts = split(speakable(b.el));
      part = 0;
      player.hidden = false;
      document.body.classList.add('has-player');
      setPaused(false);
      now.textContent = b.lesson.querySelector('h2').textContent;
      mark(b.el);
      var r = b.el.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight - 110) window.scrollTo({ top: r.top + window.scrollY - 120 });
      saved.read[b.id] = 1;
      saved.place = b.id;
      save();
      renderTicks();
      speak();
    };
    // Skips anything hidden, such as case reasoning the reader hasn't opened yet
    var step = function (dir) {
      var i = index + dir;
      while (blocks[i] && !visible(blocks[i].el)) i += dir;
      if (blocks[i]) play(i);
      else if (dir > 0) stop();
    };
    var stop = function () {
      halt();
      mark(null);
      player.hidden = true;
      document.body.classList.remove('has-player');
    };

    player.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act === 'back') step(-1);
      if (act === 'next') step(1);
      if (act === 'close') stop();
      // Restarting the sentence is more dependable across browsers than synth.pause()
      if (act === 'toggle') { if (paused) { setPaused(false); speak(); } else { setPaused(true); halt(); } }
    });
    window.addEventListener('pagehide', halt);

    each('[data-listen]', function (btn) {
      btn.hidden = false;
      var lesson = btn.closest('[data-lesson]');
      btn.addEventListener('click', function () {
        play(blocks.findIndex(function (b) { return b.lesson === lesson; }));
      });
    });
    var start = main.querySelector('[data-listen-start]');
    if (start) {
      start.hidden = false;
      start.addEventListener('click', function () {
        var i = blocks.findIndex(function (b) { return b.id === saved.place && visible(b.el); });
        play(Math.max(0, i));
      });
    }
  }

  renderProgress();
  renderTicks();
  trackPosition();
})();
