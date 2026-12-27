/** テスト用の簡易 localStorage */
export function installLocalStorage() {
  const store = {};
  const methods = {
    getItem: (k) => (Object.hasOwn(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  Object.entries(methods).forEach(([name, value]) => Object.defineProperty(store, name, { value }));
  globalThis.localStorage = store;
}
