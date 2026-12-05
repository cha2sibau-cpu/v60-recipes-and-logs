// Loads the DOM-free <script id="core"> block from index.html into a vm
// context so its pure functions can be tested under `node --test`.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function loadCore() {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('core script block not found in index.html');
  const ctx = vm.createContext({});
  // `var`/function declarations become context properties; consts are exposed explicitly by the block.
  vm.runInContext(m[1], ctx);
  return ctx;
}
