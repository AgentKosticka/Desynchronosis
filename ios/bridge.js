const nativeCall = (...args) => window.webkit.messageHandlers.phone.postMessage(args);
window.Phone = {
  monitor: on => nativeCall("monitor", on),
  hider: (code, key, turn) => nativeCall("hider", code, key, turn),
  watchSteps: on => nativeCall("steps", on)
};
window.fetch = async (url, options = {}) => {
  const request = url === "https://switchyard-transit-7df2.bosejyolak.workers.dev"
    ? nativeCall("post", options.body)
    : nativeCall("layer", url);
  const signal = options.signal;
  if (!signal) return new Response(await request);
  signal.throwIfAborted();
  let abort;
  try {
    return new Response(await Promise.race([request, new Promise((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort);
    })]));
  } finally {
    signal.removeEventListener("abort", abort);
  }
};
require("../app/src/main/assets/game.mjs");
require("../app/src/main/assets/route.mjs");
