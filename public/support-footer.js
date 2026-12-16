const widget = document.querySelector("#site-support");
const fallback = document.querySelector("#support-activation");
const status = document.querySelector("#support-status");
let loading;
let attempts = 0;
let styled = false;
let openWhenReady = false;
const accent = getComputedStyle(document.documentElement).getPropertyValue("--green-ink").trim();

widget.setAttribute("header-color", accent);
const layout = new CSSStyleSheet();
layout.replaceSync(`
    :host { --green: var(--green-ink); }
    .launcher, .primary, .chat-head { color: #fff; }
    .text-action { color: var(--green); }
    :focus-visible { outline-color: var(--green); }
    .chat-head :focus-visible { outline-color: #fff; }

    @supports (color: color-mix(in srgb, black, white)) {
      .message.visitor, .recovery {
        background: color-mix(in srgb, var(--green) 16%, white);
        border-color: color-mix(in srgb, var(--green) 40%, white);
      }
    }

    .widget { display: block; position: static; width: auto; }
    .chat-panel {
      position: fixed;
      z-index: 1000;
      inset-inline-end: max(24px, env(safe-area-inset-right));
      bottom: max(24px, env(safe-area-inset-bottom));
      width: min(404px, calc(100% - 48px));
      max-height: calc(100dvh - 48px);
    }

    @media (max-width: 600px) {
      .chat-panel {
        inset-inline-end: max(10px, env(safe-area-inset-right));
        bottom: max(12px, env(safe-area-inset-bottom));
        width: calc(100% - max(10px, env(safe-area-inset-right)) - max(10px, env(safe-area-inset-left)));
        max-height: calc(100dvh - 24px);
      }
    }

    @media (max-height: 420px) {
      .widget:has(.chat-panel--thread) .launcher { display: inline-flex; }
    }
`);

function launcherReady(surface) {
  const existing = surface.querySelector(".launcher");
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver(() => {
      const launcher = surface.querySelector(".launcher");
      if (!launcher) return;
      clearTimeout(timeout);
      observer.disconnect();
      resolve(launcher);
    });
    const timeout = setTimeout(() => {
      observer.disconnect();
      reject(new Error("Support launcher did not render"));
    }, 5000);
    observer.observe(surface, { childList: true, subtree: true });
  });
}

function connectWidget() {
  if (loading) return;
  const retry = attempts++;
  const script = retry ? "/support-widget/v1.js?retry=" + retry : "/support-widget/v1.js";
  loading = import(script).then(async () => {
    const surface = widget.shadowRoot;
    if (!surface) throw new Error("Support widget did not register");
    if (!styled) {
      surface.adoptedStyleSheets = [...surface.adoptedStyleSheets, layout];
      styled = true;
    }
    const launcher = await launcherReady(surface);
    const hadFocus = document.activeElement === fallback;
    widget.hidden = false;
    fallback.hidden = true;
    status.hidden = true;
    if (hadFocus || openWhenReady) launcher.focus();
    if (openWhenReady) launcher.click();
  }).catch(() => {
    loading = undefined;
    openWhenReady = false;
    status.textContent = "Чат не загрузился. Нажмите «Поддержка», чтобы повторить.";
    status.hidden = false;
  });
}

fallback.addEventListener("click", () => {
  openWhenReady = true;
  status.textContent = "Загружаем чат…";
  status.hidden = false;
  connectWidget();
});

connectWidget();
