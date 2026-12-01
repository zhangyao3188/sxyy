(function () {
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
