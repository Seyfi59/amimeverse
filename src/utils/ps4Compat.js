export const isPS4 = /PlayStation 4/i.test(navigator.userAgent || '');

export function initGamepadBridge() {
  const prevButtons = {};
  const prevAxes = { left: false, right: false, up: false, down: false };

  function emitKey(code, type) {
    window.dispatchEvent(new KeyboardEvent(type, { code, key: code }));
  }

  function pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[0];
    if (gp) {
      // Sol Analog & D-Pad Yönleri
      const axX = gp.axes[0] || 0;
      const axY = gp.axes[1] || 0;
      const left = axX < -0.35 || (gp.buttons[14] && gp.buttons[14].pressed);
      const right = axX > 0.35 || (gp.buttons[15] && gp.buttons[15].pressed);
      const up = axY < -0.35 || (gp.buttons[12] && gp.buttons[12].pressed);
      const down = axY > 0.35 || (gp.buttons[13] && gp.buttons[13].pressed);

      if (left !== prevAxes.left) { emitKey('ArrowLeft', left ? 'keydown' : 'keyup'); prevAxes.left = left; }
      if (right !== prevAxes.right) { emitKey('ArrowRight', right ? 'keydown' : 'keyup'); prevAxes.right = right; }
      if (up !== prevAxes.up) { emitKey('ArrowUp', up ? 'keydown' : 'keyup'); prevAxes.up = up; }
      if (down !== prevAxes.down) { emitKey('ArrowDown', down ? 'keydown' : 'keyup'); prevAxes.down = down; }

      // X (0) veya Kare (2) -> Saldırı / Zıplama (Space)
      const actionPressed = (gp.buttons[0] && gp.buttons[0].pressed) || (gp.buttons[2] && gp.buttons[2].pressed);
      if (actionPressed && !prevButtons.action) emitKey('Space', 'keydown');
      if (!actionPressed && prevButtons.action) emitKey('Space', 'keyup');
      prevButtons.action = actionPressed;

      // Üçgen (3) veya R1 (5) -> Özel Yetenek (KeyE)
      const skillPressed = (gp.buttons[3] && gp.buttons[3].pressed) || (gp.buttons[5] && gp.buttons[5].pressed);
      if (skillPressed && !prevButtons.skill) emitKey('KeyE', 'keydown');
      if (!skillPressed && prevButtons.skill) emitKey('KeyE', 'keyup');
      prevButtons.skill = skillPressed;
    }
    requestAnimationFrame(pollGamepads);
  }

  requestAnimationFrame(pollGamepads);
}
