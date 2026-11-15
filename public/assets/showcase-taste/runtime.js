// Framework adapter. The motion and moment implementations are unmodified kit modules.
import { refresh } from './motion/motion.js';
import { mountAll, unmountAll } from './moments/moments.js';
let mountedHosts = [];
function unmount() {
  // React can remove a section before passive effect cleanup. Keep those hosts
  // reachable so the kit can disconnect its scroll and resize observers.
  unmountAll({ querySelectorAll: () => mountedHosts });
  mountedHosts = [];
}
function mount() {
  const root = document.querySelector('[data-showcase-page]');
  if (!root) return;
  unmount();
  refresh();
  const hosts = [...root.querySelectorAll('[data-moment]')];
  mountedHosts = hosts;
  mountAll(root).then(() => {
    for (const host of hosts) {
      if (!mountedHosts.includes(host))
        unmountAll({ querySelectorAll: () => [host] });
    }
  });
}
window.addEventListener('showcase:mount', mount);
window.addEventListener('showcase:unmount', unmount);
mount();
