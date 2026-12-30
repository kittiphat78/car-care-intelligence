/**
 * Shows the data of a page as soon as it is here (ADR-31). The server sends the page's frame
 * first and its data a moment later. React then holds the data back until 300 ms after the
 * first paint, so that many parts arriving one by one do not flicker. Our pages have one such
 * part, and it is what the page was opened for.
 *
 * React keeps the time of the first paint in window.$RT and holds nothing back while that is
 * not a number, so this script, in the <head>, makes sure it never is one. There is no setting
 * for it. If React changes how this works, the script does nothing and the wait is back:
 * lib/__tests__/reveal-at-once.test.ts fails then.
 *
 * React then shows the data in the next frame. Safari makes no frame at all while the page has
 * little text and its scripts are still on the way, so the data waited for the scripts behind
 * an empty screen. Until the first frame a timer shows it (React's own $RV, on its list $RB,
 * which it empties: the frame after that finds nothing left to do).
 */
export const revealAtOnceScript = `
  (function() {
    var framed;
    requestAnimationFrame(function() { framed = true; });
    Object.defineProperty(window, '$RT', {
      get: function() { if (!framed) setTimeout(function() { if ($RB.length) $RV($RB); }); },
      set: function() {}
    });
  })();
`
