// Ridge Runner — keyboard and mouse input.
// Arrow keys fly the plane (Up climbs, Down descends, Left/Right roll),
// A/D work the rudder, W/S and Shift/Ctrl work the throttle, Space is the
// airbrake, C swaps the camera, R restarts the sortie, P pauses.
// Dragging the mouse looks around without touching the flight controls.

export function createInput() {
  const keys = new Set();
  const input = {
    pitch: 0, // +1 climb, -1 descend
    roll: 0, // +1 roll right, -1 roll left
    yaw: 0, // +1 yaw right, -1 yaw left
    throttleDelta: 0, // per second
    brake: false,
    lookX: 0, // mouse-look orbit, radians
    lookY: 0,
    dragging: false,
    pressed: {}, // edge-triggered keys, cleared by the game each frame
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    input.pressed[e.code] = true;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouseDown(e) {
    if (e.button === 0) input.dragging = true;
  }
  function onMouseUp() {
    input.dragging = false;
  }
  function onMouseMove(e) {
    if (!input.dragging) return;
    input.lookX = Math.max(-1.2, Math.min(1.2, input.lookX - e.movementX * 0.004));
    input.lookY = Math.max(-0.5, Math.min(0.6, input.lookY + e.movementY * 0.003));
  }
  function onBlur() {
    keys.clear();
    input.dragging = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('blur', onBlur);

  // Recompute the held axes from the current key set.
  input.update = function update() {
    const down = (c) => keys.has(c);
    input.pitch = (down('ArrowUp') ? 1 : 0) + (down('ArrowDown') ? -1 : 0);
    input.roll = (down('ArrowRight') ? 1 : 0) + (down('ArrowLeft') ? -1 : 0);
    input.yaw = (down('KeyD') ? 1 : 0) + (down('KeyA') ? -1 : 0);
    let td = 0;
    if (down('KeyW')) td += 0.6;
    if (down('KeyS')) td -= 0.6;
    if (down('ShiftLeft') || down('ShiftRight')) td += 0.9;
    if (down('ControlLeft') || down('ControlRight')) td -= 0.9;
    input.throttleDelta = td;
    input.brake = down('Space');
  };

  input.consume = function consume(code) {
    const hit = !!input.pressed[code];
    delete input.pressed[code];
    return hit;
  };

  input.dispose = function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('blur', onBlur);
  };

  return input;
}
