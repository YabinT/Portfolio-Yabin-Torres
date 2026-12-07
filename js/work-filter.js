// Discipline filter for "Selected work" on the home.
// The buttons are built from the tiles' data-disciplines, labelled with the
// text of each tile's own tag chips, so a new case or a new discipline shows
// up here without touching this file. Without JS every tile stays visible.
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var section = document.getElementById('work');
    if (!section) return;
    var header = section.querySelector('.feed-header');
    var tiles = Array.prototype.slice.call(section.querySelectorAll('.feed-tile[data-disciplines]'));
    if (!header || tiles.length < 2) return;

    var counts = {};
    var labels = {};
    tiles.forEach(function (tile) {
      var keys = tile.getAttribute('data-disciplines').split(/\s+/).filter(Boolean);
      var chips = tile.querySelectorAll('.feed-tags li');
      keys.forEach(function (key) {
        counts[key] = (counts[key] || 0) + 1;
        // A chip may spell the discipline out ("Product design" for product),
        // so an exact match wins and a chip that starts with the key is next.
        Array.prototype.forEach.call(chips, function (chip) {
          var text = chip.textContent.trim();
          var lower = text.toLowerCase();
          if (lower === key) labels[key] = text;
          else if (!labels[key] && lower.indexOf(key) === 0) labels[key] = text;
        });
      });
    });

    // Most-used discipline first; ties keep the order they first appear in.
    var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    if (keys.length < 2) return;

    var bar = document.createElement('div');
    bar.className = 'work-filter';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter work by discipline');

    var status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('aria-live', 'polite');

    function makeButton(key, label) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'work-filter-btn';
      btn.setAttribute('data-filter', key);
      btn.setAttribute('aria-pressed', key === 'all' ? 'true' : 'false');
      btn.textContent = label;
      bar.appendChild(btn);
    }

    makeButton('all', 'All');
    keys.forEach(function (key) {
      makeButton(key, labels[key] || key.charAt(0).toUpperCase() + key.slice(1));
    });

    header.appendChild(bar);
    header.appendChild(status);

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('.work-filter-btn');
      if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
      var key = btn.getAttribute('data-filter');

      Array.prototype.forEach.call(bar.children, function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });

      var shown = 0;
      tiles.forEach(function (tile) {
        var match = key === 'all' || tile.getAttribute('data-disciplines').split(/\s+/).indexOf(key) !== -1;
        tile.hidden = !match;
        tile.classList.remove('is-entering');
        if (match) {
          shown++;
          if (!reduceMotion) {
            void tile.offsetWidth; // restart the fade on tiles that stay visible
            tile.classList.add('is-entering');
          }
        }
      });

      status.textContent = key === 'all'
        ? 'Showing all ' + shown + ' projects'
        : 'Showing ' + shown + ' of ' + tiles.length + ' projects: ' + btn.textContent;
    });
  });
})();
