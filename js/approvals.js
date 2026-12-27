// Board approval check: shows the answer inside <form data-approval> instead of leaving the page.
// Without JS, the form still opens the site's own lookup page.
//
// SNAPSHOT: these answers were copied from /index_new3.php on December 27, 2026, and don't update on their own.
// When the page is served by PHP, print this object from the approvals database so it can't go out of date.
//
// Keys are the site's state ids. PT and PTA answers are the same in every state.
//   by       who accepts the courses
//   note     shown under the answer
//   limited  only listed courses are accepted. A course page names the limited states that list it in data-approved-in
// States that aren't here have no answer, so the reader is told to check with their board.
(function () {
  var CE = '(CE Provider #50-14120)';
  var CA = { by: ['California Physical Therapy Board'] };
  var TX = 'Texas Physical Therapy Association (2712047TX)';
  var STATES = {
    1: CA, 5: CA, 6: CA, 7: CA, 12: CA, 15: CA, 16: CA, 20: CA, 26: CA, 27: CA, 28: CA, 30: CA, 34: CA, 38: CA,
    40: CA, 42: CA, 45: CA, 46: CA, 48: CA, 50: CA, 51: CA,
    2: {
      by: ['Alabama Board of Physical Therapy'],
      note: 'Alabama doesn’t pre-approve continuing education providers. It accepts courses that relate directly to your practice of physical therapy and meet its general guidelines, and it’s your responsibility to decide whether a course does.'
    },
    3: { by: ['Arizona State Board of Physical Therapy ' + CE, TX] },
    4: { by: ['Arkansas State Board of Physical Therapy ' + CE] },
    8: { by: ['Delaware Examining Board of Physical Therapists and Athletic Trainers'], limited: true },
    9: { by: ['District of Columbia Board of Physical Therapy'], limited: true },
    10: { by: ['Florida Board of Physical Therapy Practice ' + CE] },
    11: { by: ['Georgia State Board of Physical Therapy ' + CE], note: 'Georgia counts no more than 10 continuing education hours per calendar day.' },
    13: { by: [TX] },
    14: { by: ['Illinois Department of Financial & Professional Regulation (License No. 216.000269)'] },
    17: { by: ['Kansas Board of Healing Arts, Physical Therapy ' + CE, TX] },
    18: { by: [TX], note: 'The Kentucky Board of Physical Therapy accepts courses approved by the Texas Physical Therapy Association. Courses of 3 hours or more are category 1, and shorter ones are category 2.' },
    19: { by: ['Louisiana Physical Therapy Board'], limited: true },
    21: { by: ['Maryland Board of Physical Therapy Examiners'], limited: true },
    22: { by: [TX] },
    23: { by: ['Michigan Board of Physical Therapy ' + CE] },
    25: { by: ['Mississippi State Board of Physical Therapy ' + CE] },
    29: { by: ['Nevada Physical Therapy Board'], limited: true },
    31: { by: ['New Jersey State Board of Physical Therapy Examiners'], limited: true },
    32: { by: ['New Mexico Physical Therapy Board'], limited: true },
    33: { by: ['New York State Education Department'] },
    35: { by: ['North Dakota Board of Physical Therapy ' + CE] },
    36: { by: ['Ohio Physical Therapy Association'], limited: true },
    37: { by: ['Oklahoma Board of Medical Licensure and Supervision ' + CE] },
    39: { by: ['Pennsylvania Board of Physical Therapy, approved per section 40.67(1)(i)(H)'], note: 'We’re not approved for the Pennsylvania Child Abuse Act 31 requirement.' },
    41: { by: ['South Carolina Board of Physical Therapy ' + CE] },
    43: { by: ['American Physical Therapy Association of Tennessee (APTA TN)', 'Tennessee Board of Physical Therapy ' + CE], limited: true },
    44: { by: [TX] },
    47: { by: [TX, 'Virginia Board of Physical Therapy ' + CE] },
    49: { by: ['West Virginia Board of Physical Therapy'], limited: true },
    52: { by: ['US Virgin Islands Board of Physical Therapy ' + CE] }
  };
  window.FLEX_APPROVALS = STATES; // js/course-search.js uses the same answers
  var OT = '3';

  Array.prototype.forEach.call(document.querySelectorAll('[data-approval]'), function (form) {
    var license = form.elements.id;
    var state = form.elements.state;
    var box = form.querySelector('[data-approval-answer]');
    var listedIn = (form.getAttribute('data-approved-in') || '').split(' ');

    var add = function (tag, text, parent) {
      var el = document.createElement(tag);
      el.textContent = text;
      (parent || box).appendChild(el);
      return el;
    };
    var link = function (text, href) { add('a', text, add('p', '')).href = href; };
    var clear = function () { box.textContent = ''; box.className = 'approval'; };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clear();
      var name = state.options[state.selectedIndex].text.replace(/^(District|US)/, 'the $1');
      var info = STATES[state.value];

      if (license.value === OT) {
        add('strong', 'This course is for PTs and PTAs.');
        add('p', 'For occupational therapy, see OT Mastery. It’s accepted by the American Occupational Therapy Association (CE Provider #50-36416).');
        link('See OT courses', 'https://www.otmastery.com/');
      } else if (!info) {
        add('strong', state.options[state.selectedIndex].text === 'Other' ? 'Check with your board first.' : 'Check with the ' + name + ' board first.');
        add('p', 'Ask whether it will accept one of our other state board approvals. We have many, including California, Florida and New York.');
      } else if (info.limited && listedIn.indexOf(state.value) === -1) {
        add('strong', 'This course isn’t on the accepted list for ' + name + '.');
        add('p', 'Some of our other courses are.');
        link('See the courses accepted in ' + name, form.action + '?id=' + license.value + '&state=' + state.value);
      } else {
        box.classList.add('approval--yes');
        add('strong', info.limited ? 'Yes, this course is accepted in ' + name + '.' : 'Yes, you can take our courses in ' + name + '.');
        add('p', 'We’re accepted by the ' + info.by.join(' and the ') + '.');
        if (info.note) add('p', info.note);
      }
    });
    form.addEventListener('change', clear);
  });
})();
