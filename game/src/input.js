// LANTERN POST — input.js : keyboard + mouse state, click routing to game buttons
LP.Input = (() => {
  const keys = {}, mouse = { x: -100, y: -100, down: false, seen: false };
  let clickHandler = null, keyHandler = null;
  function attach(canvas) {
    const pos = e => { const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 720 / r.height }; };
    canvas.addEventListener("mousemove", e => { const p = pos(e); mouse.x = p.x; mouse.y = p.y; mouse.seen = true; });
    canvas.addEventListener("mousedown", e => { const p = pos(e); mouse.down = true; mouse.x = p.x; mouse.y = p.y;
      if (clickHandler) clickHandler(p.x, p.y); });
    window.addEventListener("mouseup", () => mouse.down = false);
    canvas.addEventListener("wheel", e => { e.preventDefault(); if (keyHandler) keyHandler(e.deltaY < 0 ? "wheelup" : "wheeldown"); }, { passive: false });
    window.addEventListener("keydown", e => {
      if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code)) e.preventDefault();
      if (!keys[e.code] && keyHandler) keyHandler(e.code);
      keys[e.code] = true;
    });
    window.addEventListener("keyup", e => keys[e.code] = false);
  }
  return { keys, mouse, attach,
    onClick: f => clickHandler = f, onKey: f => keyHandler = f,
    down: (...codes) => codes.some(c => keys[c]) };
})();
