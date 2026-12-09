const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const phase = (value, start, end) => ease(clamp((value - start) / (end - start)));
const panoramaWidth = 941;
const panoramaHeight = 632;
const panoramaEdge = .11;

export function mountStory() {
  const section = document.querySelector(".experience");
  const stage = section.querySelector(".hero-stage");
  const scene = section.querySelector(".scene");
  const world = scene.querySelector(".world");
  const background = scene.querySelector(".tree-focus");
  const heading = scene.querySelector(".scene-title");
  const captions = scene.querySelector(".gift-caption-row");
  const gifts = [...scene.querySelectorAll(".animated-gift")].map((gift, index) => ({
    lid: gift.querySelector(".gift-lid"),
    prize: gift.querySelector(".gift-prize"),
    tinsel: gift.querySelector(".gift-tinsel"),
    inside: gift.querySelector(".gift-inside"),
    restingOffset: [2.4, 2.5, 3.7][index],
  }));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 900px)");
  let scheduled = 0;
  world.style.setProperty("--panorama-edge", `${100 * panoramaEdge}%`);

  function draw() {
    scheduled = 0;
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height) return;
    const travel = section.offsetHeight - stage.offsetHeight;
    const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    const progress = !reduced.matches && travel > 0 ? clamp((stickyTop - section.getBoundingClientRect().top) / travel) : 0;
    const zoom = phase(progress, 0, .58);
    const fullWidth = Math.max(panoramaWidth, panoramaHeight * width / height);
    const closeWidth = Math.max(121, 71 * width / height);
    const cropWidth = fullWidth * (closeWidth / fullWidth) ** zoom;
    const position = (fullWidth - cropWidth) / (fullWidth - closeWidth);
    const scale = width / cropWidth;
    const x = (panoramaWidth / 2 - 2 * position) * scale - width / 2;
    const y = position * Math.max(0, 410.8 * scale - height / 2);
    world.style.transform = `translate(${-x}px, ${-y}px) scale(${scale})`;
    // Fill wider screens with the illustrated margins around the original composition.
    world.style.setProperty("--edge-stretch", 1 + (fullWidth / panoramaWidth - 1) / (2 * panoramaEdge));
    background.style.opacity = phase(progress, .065, .215);
    heading.style.opacity = phase(progress, .41, .58);
    section.style.setProperty("--hero-visibility", 1 - phase(progress, .045, .36));

    gifts.forEach(({ lid, prize, tinsel, inside, restingOffset }, index) => {
      const start = .585 + .036 * index;
      const open = phase(progress, start, start + .15);
      const rise = phase(progress, start + .045, start + .185);
      lid.style.transform = `translateY(${-2.8 * open}px) rotate(${-12 * open}deg)`;
      prize.style.transform = `translateY(${20 * (1 - rise) + restingOffset}px)`;
      prize.style.opacity = phase(rise, .02, .35);
      tinsel.style.transform = `translateY(${5 * (1 - open)}px)`;
      tinsel.style.opacity = phase(open, .28, 1);
      inside.style.transform = `scaleY(${open})`;
    });

    const reveal = phase(progress, .79, .91);
    captions.hidden = !reveal || narrow.matches;
    captions.inert = reveal < .95;
    captions.style.opacity = reveal;
    captions.style.setProperty("--row-left", `${410 * scale - x}px`);
    captions.style.setProperty("--row-top", `${422 * scale - y}px`);
    captions.style.setProperty("--row-width", `${117 * scale}px`);
    captions.style.setProperty("--row-height", `${19 * scale}px`);
    captions.style.setProperty("--row-gap", `${3 * scale}px`);
  }

  function requestDraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }

  function applyPreference() {
    section.classList.toggle("story-motion", !reduced.matches);
    document.documentElement.classList.toggle("has-story", !reduced.matches);
    draw();
  }
  scene.classList.add("is-sized");
  reduced.addEventListener("change", applyPreference);
  narrow.addEventListener("change", requestDraw);
  new ResizeObserver(requestDraw).observe(scene);
  addEventListener("scroll", requestDraw, { passive: true });
  applyPreference();
}
