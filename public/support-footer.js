const widget = document.querySelector("#site-support");
const accent = getComputedStyle(document.documentElement).getPropertyValue("--green-ink").trim();

widget.setAttribute("header-color", accent);
customElements.whenDefined("megapolis-support").then(() => {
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
  widget.shadowRoot.adoptedStyleSheets = [...widget.shadowRoot.adoptedStyleSheets, layout];
  widget.hidden = false;
});
