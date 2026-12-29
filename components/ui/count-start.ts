/**
 * Counts up the amounts of a page the server sent from its first frame, before the app's own
 * scripts have arrived: on a slow phone that is a second or more later. It runs from the <head>
 * (app/layout.tsx), so it stands alone: old syntax, nothing imported. CountUp takes each amount
 * over where it has got to, on the same curve.
 *
 * What the two agree on, all on the amount's own element:
 *   data-count  the amount
 *   data-ms     how long it counts
 *   data-live   "soon", then when this script started it; empty once CountUp has it
 *
 * While it looks, <html data-counting> keeps amounts nobody has started out of sight
 * (globals.css): otherwise the final amount shows for a frame or two, and then goes back to 0.
 */
export const countScript = `
  (function() {
    var root = document.documentElement, until = 0;
    root.setAttribute('data-counting', '');
    function start(el) {
      var to = Number(el.getAttribute('data-count')), ms = Number(el.getAttribute('data-ms')), live = 'soon', t0;
      // Room for the final amount, so nothing beside it moves
      el.style.minWidth = el.offsetWidth + 'px';
      el.setAttribute('data-live', live);
      el.textContent = '\\u0E3F0';
      // The clock starts with the frame after "฿0": the first one can be long in the making
      requestAnimationFrame(function step(now) {
        if (el.getAttribute('data-live') !== live) return;
        if (live === 'soon') el.setAttribute('data-live', (live = String((t0 = now))));
        var p = Math.min(1, (now - t0) / ms), n = Math.round(to * (1 - Math.pow(1 - p, 4)));
        el.textContent = (n < 0 ? '\\u2212' : '') + '\\u0E3F' + Math.abs(n).toLocaleString('en-US');
        if (p < 1) requestAnimationFrame(step);
        else el.style.minWidth = '';
      });
    }
    function look(now) {
      var all = document.querySelectorAll('[data-count]:not([data-live])');
      for (var i = 0; i < all.length; i++) if (all[i].offsetWidth) start(all[i]);
      // Until the whole page is here, and a second more for what React puts in place late
      if (!until || document.readyState !== 'complete') until = now + 1000;
      if (now < until) requestAnimationFrame(look);
      else root.removeAttribute('data-counting');
    }
    requestAnimationFrame(look);
  })();
`
