(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches || document.hidden || window.scrollY || location.hash) return;

  const root = document.documentElement;
  const listeners = new AbortController();
  const { signal } = listeners;
  let timeout;
  let wash;
  let washFrame;

  // Centre and final size in the panorama, then delay, duration and rotation.
  const blooms = [
    [.49, .43, .48, .82, 0, 1110, -.16],
    [.16, .43, .55, .81, 115, 1230, .24],
    [.80, .27, .49, .75, 235, 1190, -.18],
    [.84, .74, .55, .78, 380, 1250, .15],
    [.35, .10, .53, .64, 525, 1030, -.14],
    [.36, .86, .65, .60, 565, 1230, -.20],
    [.02, .10, .48, .64, 665, 1120, .23],
    [.10, .90, .60, .63, 755, 1130, -.13],
    [.99, .11, .49, .56, 795, 1090, .22],
    [.65, .95, .63, .56, 865, 990, .18],
    [.54, .12, .043, .070, 90, 430, .60],
    [.28, .53, .040, .084, 240, 560, -.42],
    [.93, .49, .043, .054, 375, 580, .21],
    [.68, .69, .046, .072, 515, 520, .44],
    [.23, .79, .038, .068, 520, 460, -.18],
  ];

  const clamp = value => Math.min(1, Math.max(0, value));
  const soften = value => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };

  function makeBloom(seed) {
    const stamp = document.createElement("canvas");
    stamp.width = stamp.height = 192;
    const context = stamp.getContext("2d");
    const texture = context.createImageData(stamp.width, stamp.height);
    let grain = seed + 1;
    for (let y = 0; y < stamp.height; y++) {
      for (let x = 0; x < stamp.width; x++) {
        const u = (x + .5) / stamp.width * 2 - 1;
        const v = (y + .5) / stamp.height * 2 - 1;
        const angle = Math.atan2(v, u);
        const edge = .73 + .096 * Math.sin(angle * 3 + seed * 1.3)
          + .064 * Math.cos(angle * 5 - seed)
          + .042 * Math.sin(angle * 9 + seed * .5)
          + .021 * Math.cos(angle * 21 - seed * 1.7);
        grain = (Math.imul(grain, 1664525) + 1013904223) >>> 0;
        const flecks = (grain / 4294967296 - .5) * .065;
        const pools = .06 * Math.sin(u * 15 + v * 10 + seed) * Math.sin(v * 18 - u * 9);
        const wetEdge = edge - Math.hypot(u, v) + flecks + pools;
        const diffusion = soften((wetEdge + .095) / .31);
        const rim = .16 * soften(1 - Math.abs(wetEdge - .025) / .064);
        texture.data[(y * stamp.width + x) * 4 + 3] = 255 * clamp(diffusion + rim);
      }
    }
    context.putImageData(texture, 0, 0);
    return stamp;
  }

  function paintPanorama() {
    const view = document.querySelector(".panorama-view");
    if (!view.clientWidth || !view.clientHeight) return;
    wash = document.createElement("canvas");
    wash.className = "panorama-wash";
    wash.setAttribute("aria-hidden", "true");
    const scale = Math.min(1, 960 / view.clientWidth);
    const width = wash.width = Math.round(view.clientWidth * scale);
    const height = wash.height = Math.round(view.clientHeight * scale);
    const context = wash.getContext("2d");
    if (!context) { wash = undefined; return; }
    const paperColor = getComputedStyle(view).getPropertyValue("--wash-paper").trim();
    context.fillStyle = paperColor;
    context.fillRect(0, 0, width, height);
    const textures = [0, 1, 2].map(makeBloom);
    view.append(wash);

    const started = performance.now();
    const fadeStart = 1640;
    const fadeDuration = 560;

    function paint(now) {
      const elapsed = now - started;
      context.globalCompositeOperation = "source-over";
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = "destination-out";
      blooms.forEach(([x, y, finalWidth, finalHeight, delay, duration, angle], index) => {
        const progress = clamp((elapsed - delay) / duration);
        if (!progress) return;
        const spread = 1 - (1 - progress) ** 2;
        const blotWidth = width * finalWidth * spread;
        const blotHeight = height * finalHeight * spread;
        context.save();
        context.globalAlpha = soften(progress * 2.6);
        context.translate(width * x, height * y);
        context.rotate(angle);
        context.drawImage(textures[index % textures.length], -blotWidth / 2, -blotHeight / 2, blotWidth, blotHeight);
        context.restore();
      });

      if (elapsed < fadeStart + fadeDuration) {
        wash.style.opacity = 1 - soften((elapsed - fadeStart) / fadeDuration);
        washFrame = requestAnimationFrame(paint);
        return;
      }
      wash.remove();
      wash = undefined;
    }

    washFrame = requestAnimationFrame(paint);
  }

  function finish() {
    clearTimeout(timeout);
    cancelAnimationFrame(washFrame);
    wash?.remove();
    root.classList.remove("postcard-pending", "postcard-arriving");
    listeners.abort();
  }

  async function arrive() {
    const artwork = document.querySelectorAll(".panorama, .envelope-paper, .postcard-art");
    await Promise.all([...artwork].map(image => image.decode()));
    if (signal.aborted || window.scrollY) return finish();

    clearTimeout(timeout);
    paintPanorama();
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
  document.addEventListener("DOMContentLoaded", () => { arrive().catch(finish); }, { once: true, signal });
})();
