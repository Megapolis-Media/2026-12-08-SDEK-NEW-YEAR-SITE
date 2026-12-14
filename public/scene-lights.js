// Coordinates use the panorama's 941px drawing space, including the close-up inset.
const wide = [
  [437.3, 239.5, 9], [443.3, 237, 9], [449.3, 234.5, 9], [455.8, 230.8, 9],
  [462.3, 226.5, 9], [467.8, 222.5, 9], [473.5, 218.5, 9],
  [409, 293.5, 10], [416.5, 292.5, 10], [425, 290, 10], [433.5, 288.3, 10],
  [441.5, 286, 10], [449.6, 284.4, 10], [457.4, 282.3, 10], [465.5, 279.2, 10],
  [473.5, 276.3, 10], [480.2, 273.3, 10], [487, 270.2, 10], [493.3, 265.8, 10],
  [394.8, 352.4, 11], [403.5, 349.4, 11], [412, 346.6, 11], [420.6, 343.6, 11],
  [429, 340.1, 11], [437.5, 337, 11], [446.4, 333.2, 11], [455.2, 329, 11],
  [463.8, 324.6, 11], [472, 320.6, 11], [479.7, 316.6, 11], [487, 313, 11], [494, 309, 11],
  [394.8, 391.6, 10], [410.3, 389.5, 10], [426.1, 385.4, 10], [447.7, 379.2, 10],
  [463.4, 374.1, 10], [477.9, 367.8, 10], [492, 361.5, 10],
  [475, 255.5, 26, "ornament"], [425.8, 302.3, 28, "ornament"],
  [499.8, 355, 29, "ornament"], [409, 377.4, 29, "ornament"],
  [95, 312, 39, "lamp"], [343.2, 326.5, 39, "lamp"], [362.4, 350, 16, "lamp"],
  [621, 327, 28, "lamp"], [714, 344, 16, "lamp"], [819.5, 278.5, 40, "lamp"],
  [197.5, 416, 19, "headlight"], [225, 416, 22, "headlight"],
  [460.6, 184.3, 38, "tree-star"], [246.5, 152.5, 29, "greeting-star"],
  [699.6, 148, 48, "moon"],
  [320, 98.5, 9, "star"], [358.5, 111, 7, "star"], [424.5, 59, 8, "star"],
  [470, 140, 8, "star"], [538, 90, 8, "star"], [627, 134, 9, "star"],
  [651.5, 121.5, 8, "star"], [677.5, 135.5, 11, "star"], [714.5, 71.5, 8, "star"],
  [727.5, 99.5, 8, "star"], [743, 138.5, 9, "star"], [757.5, 84.5, 8, "star"],
  [743.5, 212, 12, "star"], [785, 204.5, 9, "star"], [806, 172, 9, "star"],
];

const close = [
  [394.5, 391.5, 9], [402.3, 390.3, 9], [410.3, 388.8, 9], [418, 386.8, 9],
  [425.5, 385, 9], [432.8, 383.5, 9], [439.5, 381.8, 9], [447.8, 379, 9],
  [456, 376.5, 9], [463.5, 374, 9], [470.8, 371.3, 9], [478, 367.8, 9],
  [484.5, 364.8, 9], [491.5, 362, 9],
  [420, 380.5, 24, "ornament"], [472.3, 384.3, 24, "ornament"],
];

// Centre and size of each print, followed by the offset to clean snow beside it.
const footsteps = [
  [323, 528.5, 18, 12, 14, 4], [325, 521.5, 11, 8, 15, 3],
  [334, 520, 15, 9, 7, 6], [344, 510.5, 17, 11, 9, 5],
  [346.5, 501.5, 12, 8, -8, -5], [357.5, 500.5, 17, 11, 11, 5],
  [368.5, 492.7, 15, 9, 7, -5], [377.5, 495.7, 12, 8, 8, 3],
  [379, 483.3, 11, 7, -8, 2], [386.5, 487.2, 13, 9, 9, 5],
  [389, 479.2, 12, 9, -1, -6], [396.5, 482, 12, 8, 9, 4],
  [397, 476.2, 10, 7, 0, 10], [406, 477.1, 13, 8, 9, 6],
  [413.5, 475.2, 11, 7, 10, 6], [419, 473.8, 9, 6, 12, 7],
  [416, 467.8, 9, 7, 9, 4], [414.5, 462.2, 10, 7, 1, -6],
  [425.3, 463.8, 13, 8, 11, 6], [421.7, 458.5, 11, 7, 0, -6],
  [434.8, 457.7, 13, 7, 0, -7], [445.5, 456.8, 13, 7, 0, -8],
  [462, 453.2, 11, 7, -1, -7],
];

function animateFootsteps(trail) {
  const firstStep = 780;
  const interval = 340;
  const revealTime = 150;
  const fadeStart = firstStep + (footsteps.length - 1) * interval + revealTime + 1700;
  const duration = fadeStart + 1800;
  [...trail.children].forEach((cover, index) => {
    const start = firstStep + index * interval;
    cover.animate?.([
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: start / duration, easing: "ease-out" },
      { opacity: 0, offset: (start + revealTime) / duration },
      { opacity: 0, offset: fadeStart / duration, easing: "ease-in-out" },
      { opacity: 1, offset: 1 },
    ], { duration, iterations: Infinity });
  });
}

export function mountSceneDetails(background, panoramaImage) {
  const trail = document.createElement("div");
  trail.className = "footstep-trail";
  trail.setAttribute("aria-hidden", "true");
  footsteps.forEach(([x, y, width, height, dx, dy]) => {
    const cover = document.createElement("i");
    const left = x - width / 2;
    const top = y - height / 2;
    Object.assign(cover.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
      backgroundPosition: `${-(left + dx)}px ${-(top + dy)}px`,
    });
    trail.append(cover);
  });

  const clock = document.createElement("div");
  clock.className = "tower-clock";
  clock.setAttribute("aria-hidden", "true");
  for (const part of ["face", "hour", "minute", "hub"]) {
    const piece = document.createElement("i");
    piece.className = `tower-clock-${part}`;
    clock.append(piece);
  }
  background.before(trail, clock);
  panoramaImage.decode().then(() => animateFootsteps(trail), () => trail.remove());
}

export function mountSceneLights(background) {
  const layers = [wide, close].map(points => {
    const layer = document.createElement("div");
    layer.className = "scene-lights";
    layer.setAttribute("aria-hidden", "true");
    points.forEach(([x, y, size, kind], index) => {
      const light = document.createElement("i");
      light.className = "scene-light";
      if (kind) light.classList.add(kind);
      light.style.left = `${x}px`;
      light.style.top = `${y}px`;
      light.style.setProperty("--light-size", `${size}px`);
      light.style.setProperty("--light-base-period", `${3.2 + ((index * 7) % 17) / 10}s`);
      light.style.setProperty("--light-delay", `-${((index * 13) % 29) / 10}s`);
      layer.append(light);
    });
    return layer;
  });
  background.before(layers[0]);
  background.after(layers[1]);
  return amount => {
    layers[0].style.opacity = 1 - amount;
    layers[1].style.opacity = amount;
  };
}

export function mountSnowfall(panoramaView) {
  const snowfall = document.createElement("div");
  snowfall.className = "panorama-snowfall";
  snowfall.setAttribute("aria-hidden", "true");

  const count = 97;
  for (let index = 0; index < count; index++) {
    const flake = document.createElement("i");
    const size = 2.6 + (index * 11 % 19) / 5;
    const duration = 10 + (index * 17 % 31) / 3;
    const phase = (index * 37 % count) / count;
    flake.style.setProperty("--flake-x", `${(index * 29 % count + .5) / count * 100}%`);
    flake.style.setProperty("--flake-size", `${size}px`);
    flake.style.setProperty("--flake-sway", `${index * 31 % 65 - 32}px`);
    flake.style.setProperty("--flake-opacity", .50 + (index * 7 % 11) / 22);
    flake.style.setProperty("--flake-duration", `${duration}s`);
    flake.style.setProperty("--flake-delay", `${-duration * phase}s`);
    snowfall.append(flake);
  }
  panoramaView.append(snowfall);
  return snowfall;
}
