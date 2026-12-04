// Keys and clicks, translated into plain actions the boot loop drains
// once per frame. Arrows or WASD move the cursor across the chart; the
// letter keys are the ship's verbs. S moves the cursor down, so scanning
// lives on C (chart) and the deep probe lives on X.
export const ACTION = {
  confirm: 'confirm',
  up: 'up',
  down: 'down',
  left: 'left',
  right: 'right',
  chart: 'chart',
  deepscan: 'deepscan',
  dock: 'dock',
  pause: 'pause',
  restart: 'restart',
  land1: 'land1',
  land2: 'land2',
  land3: 'land3',
};

const BINDINGS = [
  ['Enter', ACTION.confirm],
  ['Space', ACTION.confirm],
  ['ArrowUp', ACTION.up],
  ['KeyW', ACTION.up],
  ['ArrowDown', ACTION.down],
  ['KeyS', ACTION.down],
  ['ArrowLeft', ACTION.left],
  ['KeyA', ACTION.left],
  ['ArrowRight', ACTION.right],
  ['KeyD', ACTION.right],
  ['KeyC', ACTION.chart],
  ['KeyX', ACTION.deepscan],
  ['KeyF', ACTION.dock],
  ['KeyP', ACTION.pause],
  ['Escape', ACTION.pause],
  ['KeyR', ACTION.restart],
  ['Digit1', ACTION.land1],
  ['Digit2', ACTION.land2],
  ['Digit3', ACTION.land3],
];
const KEYS = new Map(BINDINGS);

export function bindControls(canvas, onTap) {
  const pending = [];
  window.addEventListener('keydown', (event) => {
    // Let browser and OS shortcuts through untouched.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const action = KEYS.get(event.code);
    if (!action || event.repeat) return;
    pending.push(action);
    event.preventDefault();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onTap(event.clientX - rect.left, event.clientY - rect.top);
  });
  return {
    drain() {
      return pending.splice(0, pending.length);
    },
  };
}
