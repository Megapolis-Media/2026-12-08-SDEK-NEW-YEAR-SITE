(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches || document.hidden || window.scrollY || location.hash) return;

  const root = document.documentElement;
  const listeners = new AbortController();
  const { signal } = listeners;
  let timeout;

  function finish() {
    clearTimeout(timeout);
    root.classList.remove("postcard-pending", "postcard-arriving");
    listeners.abort();
  }

  async function arrive() {
    const artwork = document.querySelectorAll(".panorama, .panorama-detail, .announcement img");
    await Promise.all([...artwork].map(image => image.decode()));
    if (signal.aborted || window.scrollY) return finish();

    clearTimeout(timeout);
    root.classList.replace("postcard-pending", "postcard-arriving");
    document.querySelector(".postcard").addEventListener("animationend", finish, { once: true, signal });
    timeout = setTimeout(finish, 3300);
  }

  root.classList.add("postcard-pending");
  timeout = setTimeout(finish, 3000);
  for (const event of ["scroll", "wheel", "touchmove", "pagehide"]) {
    window.addEventListener(event, finish, { passive: true, signal });
  }
  reducedMotion.addEventListener("change", finish, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); }, { signal });
  window.addEventListener("load", () => { arrive().catch(finish); }, { once: true, signal });
})();
