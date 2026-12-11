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
  [343.2, 326.5, 39, "lamp"], [460.6, 184.3, 29],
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
