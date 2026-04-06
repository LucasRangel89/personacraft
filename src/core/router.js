/* ═══════════════════════════════════════════
   PersonaCraft — Hash-based SPA Router
   ═══════════════════════════════════════════ */

class Router {
  constructor() {
    this.routes = new Map();
    this.currentRoute = null;
    this.beforeHooks = [];
    window.addEventListener('hashchange', () => this._onHashChange());
  }

  /** Register a route */
  on(path, handler) {
    this.routes.set(path, handler);
    return this;
  }

  /** Add before-navigation hook */
  before(fn) {
    this.beforeHooks.push(fn);
    return this;
  }

  /** Navigate to a route */
  navigate(path) {
    window.location.hash = path;
  }

  /** Start the router */
  start() {
    this._onHashChange();
  }

  /** Get current hash path */
  get path() {
    return window.location.hash.slice(1) || '/';
  }

  /** Internal: handle hash change */
  _onHashChange() {
    const path = this.path;

    // Run before hooks
    for (const hook of this.beforeHooks) {
      if (hook(path, this.currentRoute) === false) return;
    }

    const handler = this.routes.get(path) || this.routes.get('/');
    if (handler) {
      this.currentRoute = path;
      handler(path);
    }
  }
}

export const router = new Router();
export default router;
