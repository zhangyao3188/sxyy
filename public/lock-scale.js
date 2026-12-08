(function () {
  function isMobileLock() {
    try {
      return window.matchMedia("(max-width: 980px), (pointer: coarse)").matches;
    } catch (error) {
      return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    }
  }

  if (!isMobileLock()) return;

  var meta = document.querySelector('meta[name="viewport"]');
  if (meta) {
    meta.setAttribute(
      "content",
      "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
    );
  }

  function block(event) {
    event.preventDefault();
  }

  document.addEventListener("gesturestart", block, { passive: false });
  document.addEventListener("gesturechange", block, { passive: false });
  document.addEventListener("gestureend", block, { passive: false });
  document.addEventListener("touchstart", function (event) {
    if (event.touches.length > 1) block(event);
  }, { passive: false });
  document.addEventListener("touchmove", function (event) {
    if (event.touches.length > 1) block(event);
  }, { passive: false });
  document.addEventListener("wheel", function (event) {
    if (event.ctrlKey) block(event);
  }, { passive: false });

  var lastTouchEnd = 0;
  document.addEventListener("touchend", function (event) {
    var now = Date.now();
    if (now - lastTouchEnd <= 300) block(event);
    lastTouchEnd = now;
  }, { passive: false });
})();
