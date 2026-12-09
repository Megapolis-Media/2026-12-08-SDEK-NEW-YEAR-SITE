(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches || document.hidden || window.scrollY || location.hash) return;

  const root = document.documentElement;
  const listeners = new AbortController();
  const { signal } = listeners;
  const width = 941;
  const height = 632;
  const duration = 1160;
  const hatchLines = [[-.55, .91], [-.40, 1.05], [.43, .83], [.57, .96]];
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => value * value * (3 - 2 * value);
  let canvas;
  let frame;
  let timeout;

  function finish() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    root.classList.remove("pencil-intro", "pencil-mail");
    canvas?.remove();
    listeners.abort();
  }

  function layer() {
    const surface = document.createElement("canvas");
    surface.width = width;
    surface.height = height;
    return surface.getContext("2d");
  }

  function makeStrokes(seed) {
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const strokes = [];
    for (let row = -1; row < 25; row++) {
      for (let column = -2; column < 16; column++) {
        const x = column * 64 + 31 * random();
        const y = row * 28 + 17 * random();
        const distanceFromTree = Math.hypot(x / width - .49, y / height - .54);
        strokes.push({
          x, y,
          length: 72 + 81 * random(),
          rise: 22 + 33 * random(),
          thickness: 9 + 12 * random(),
          start: .58 * distanceFromTree + .12 * random(),
        });
      }
    }
    return strokes;
  }

  function drawMask(mask, strokes, progress) {
    mask.clearRect(0, 0, width, height);
    mask.lineCap = "butt";
    for (const stroke of strokes) {
      const length = smooth(clamp((progress - stroke.start) / .37));
      if (!length) continue;

      const { x, y, rise, thickness } = stroke;
      const endX = x + stroke.length * length;
      const endY = y - rise * length;
      mask.lineWidth = thickness * .72;
      mask.beginPath();
      mask.moveTo(x, y);
      mask.quadraticCurveTo((x + endX) / 2, (y + endY) / 2 + 3 * length, endX, endY);
      mask.stroke();

      mask.lineWidth = 1.5;
      mask.beginPath();
      for (const [spread, tail] of hatchLines) {
        const offset = thickness * spread;
        mask.moveTo(x, y + offset);
        mask.lineTo(x + (endX - x) * tail, y - rise * length * tail + offset);
      }
      mask.stroke();
    }
    mask.globalAlpha = smooth(clamp((progress - .78) / .2));
    mask.fillRect(0, 0, width, height);
    mask.globalAlpha = 1;
  }

  async function start() {
    const world = document.querySelector(".scene .world");
    const images = [...world.querySelectorAll(".panorama, .panorama-detail")];
    const announcement = document.querySelector(".announcement");
    await Promise.all([...images, ...announcement.querySelectorAll("img")].map(image => image.decode()));
    if (signal.aborted || window.scrollY) return finish();

    const color = layer();
    color.drawImage(images[0], 0, 0, width, height);
    const strip = layer();
    for (const image of images.slice(1)) {
      const left = image.offsetLeft;
      const right = left + image.offsetWidth;
      const from = image.classList.contains("left") ? left : right;
      const to = from === left ? right : left;
      strip.clearRect(0, 0, width, height);
      strip.drawImage(image, left, 0, image.offsetWidth, height);
      const feather = strip.createLinearGradient(from, 0, to, 0);
      feather.addColorStop(.65, "#000");
      feather.addColorStop(1, "transparent");
      strip.globalCompositeOperation = "destination-in";
      strip.fillStyle = feather;
      strip.fillRect(left, 0, image.offsetWidth, height);
      strip.globalCompositeOperation = "source-over";
      color.drawImage(strip.canvas, 0, 0);
    }

    const strokes = makeStrokes(149);
    const mask = layer();
    const display = layer();
    canvas = display.canvas;
    canvas.className = "pencil-canvas";
    world.append(canvas);
    clearTimeout(timeout);

    const started = performance.now();
    function draw(now) {
      const elapsed = now - started;
      if (elapsed >= duration) {
        canvas.remove();
        root.classList.replace("pencil-intro", "pencil-mail");
        announcement.querySelector(".postcard").addEventListener("animationend", finish, { once: true, signal });
        timeout = setTimeout(finish, 850);
        return;
      }
      drawMask(mask, strokes, clamp(elapsed / duration));
      display.globalCompositeOperation = "copy";
      display.drawImage(color.canvas, 0, 0);
      display.globalCompositeOperation = "destination-in";
      display.drawImage(mask.canvas, 0, 0);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  root.classList.add("pencil-intro");
  timeout = setTimeout(finish, 1000);
  for (const event of ["wheel", "touchmove", "scroll", "pagehide"]) {
    window.addEventListener(event, finish, { passive: true, signal });
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); }, { signal });
  reducedMotion.addEventListener("change", finish, { signal });
  document.addEventListener("DOMContentLoaded", () => { start().catch(finish); }, { once: true, signal });
})();
