// Keyboard + mouse input. Arrows or WASD drive, Space brakes, P pauses,
// R restarts, M mutes. Clicking a button (start, restart) works with the
// mouse; the renderer reports which buttons are on screen.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let pointer = { x: 0, y: 0, clicked: false };

  function code(e) {
    return e.code;
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(code(e));
    if (e.code === 'Enter' || e.code === 'Space') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
    if (e.code === 'KeyR') actions |= ACTION_RESTART;
    if (e.code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (e) => keys.delete(code(e)));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top, clicked: true };
  });

  return {
    // -1 left, +1 right; -1 brake/reverse, +1 throttle (as a pair).
    steer() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
      const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
      return right - left;
    },
    throttle() {
      return keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0;
    },
    brake() {
      return keys.has('ArrowDown') || keys.has('KeyS') || keys.has('Space') ? 1 : 0;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const click = pointer.clicked ? { x: pointer.x, y: pointer.y } : null;
      pointer.clicked = false;
      return click;
    },
  };
}
