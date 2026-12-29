// Wowhead connections and functionality



// Integration game_version -> Wowhead URL path prefix / data-wowhead domain.
// Retail has no path prefix or domain parameter.
const WOWHEAD_DOMAINS: Record<string, string> = {
  retail: "",
  classic: "mop-classic",
  classic1x: "classic",
  classicann: "tbc",
  forever: "forever",
};
export function wowheadDomain(gameVersion: string): string {
  return WOWHEAD_DOMAINS[gameVersion.trim().toLowerCase()] ?? "";
}

// Wowhead has its own pages for these languages; others use the English one
const WOWHEAD_LANGUAGES = ["de", "es", "fr", "it", "pt", "ru", "ko", "cn"];

/** Wowhead's talent calculator with a loadout code, the same code the game exports. */
// moved out of sections.ts for consistency with other Wowhead-related stuff
export function wowheadTalents(code: string, language: string): string {
  const lang = language.split("-")[0];
  const prefix = WOWHEAD_LANGUAGES.includes(lang) ? `/${lang}` : "";
  return `https://www.wowhead.com${prefix}/talent-calc/blizzard/${encodeURIComponent(code)}`;
}

// Get bonus enchants (aka random enchantments) used in some versions
export function wowheadBonusList(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids = value.flatMap((v) =>
    typeof v === "number" && Number.isInteger(v) && v > 0 ? [v] : []
  );  
  return ids.length ? ids : undefined;
}

/** Wowhead item page, using a localized site when available. */
export function wowheadItem(
  itemId: number,
  language: string,
  domain: string,
  enchantmentId?: number,
  bonus?: number[],
  randId?: number,
  transmogId?: number,
): string {
  const lang = language.split("-")[0];
  const localePrefix = WOWHEAD_LANGUAGES.includes(lang) ? `/${lang}` : "";
  const versionPrefix = domain ? `/${domain}` : "";
  const query = [
    enchantmentId === undefined ? "" : `ench=${enchantmentId}`,
    bonus === undefined ? "" : `bonus=${bonus.join(":")}`,
    randId === undefined ? "" : `rand=${randId}`,
    transmogId === undefined ? "" : `transmog=${transmogId}`,
  ]
    .filter(Boolean)
    .join("&");
  return `https://www.wowhead.com${versionPrefix}${localePrefix}/item=${itemId}${query ? `?${query}` : ""}`;
  }
  
interface WowheadTooltipsApi {
  triggerTooltip?: (target: HTMLAnchorElement, event: MouseEvent) => void;
  clearTouchTooltip?: () => void;
}

declare global {
  interface Window {
    whTooltips?: {
      colorLinks?: boolean;
      iconizeLinks?: boolean;
      renameLinks?: boolean;
      [key: string]: unknown;
    };
    WH?: {
      Tooltips?: WowheadTooltipsApi;
    };
    _whScriptLoaded?: boolean;
  }
}

const SCRIPT_URL = "https://" + "wow.zamimg.com/js/tooltips.js";
const STYLE_ID = "wow-card-wh-tooltip-style";

let loadPromise: Promise<boolean> | undefined;
let activeAnchor: HTMLAnchorElement | undefined;
let activeProxy: HTMLAnchorElement | undefined;

function isReady(): boolean {
  return typeof window.WH?.Tooltips?.triggerTooltip === "function";
}

function ensureTooltipStyles(): void {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .wowhead-tooltip .whtt-tooltip-icon {
      display: none !important;
    }
  `;
  document.head.append(style);
}

/** Load the public Wowhead tooltip widget once for all character cards. */
export function loadWowheadTooltips(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  ensureTooltipStyles();
  if (isReady()) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  // Preserve any existing global whTooltips settings from other cards/scripts
  window.whTooltips = {
    colorLinks: true,
    iconizeLinks: false,
    renameLinks: false,
    ...window.whTooltips,
  };

  if (window._whScriptLoaded) return Promise.resolve(false);
  window._whScriptLoaded = true;

  const script = document.createElement("script");
  script.src = SCRIPT_URL;
  script.async = true;

  loadPromise = new Promise((resolve) => {
    script.addEventListener(
      "load",
      () => {
        if (isReady()) {
          resolve(true);
          return;
        }
        console.warn("Wowhead's tooltip script loaded without a supported tooltip API; using built-in equipment tooltips.");
        window._whScriptLoaded = false;
        loadPromise = undefined;
        resolve(false);
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => {
        console.warn("Could not load Wowhead's tooltip script; using built-in equipment tooltips.");
        window._whScriptLoaded = false;
        script.remove();
        loadPromise = undefined;
        resolve(false);
      },
      { once: true },
    );
    document.head.append(script);
  });
  return loadPromise;
}

function notifyFallback(target: EventTarget | null | undefined, error?: unknown): void {
  console.warn("Could not show the Wowhead equipment tooltip; using the built-in tooltip.", error);
  if (target instanceof Element) {
    target.dispatchEvent(new CustomEvent("wowhead-tooltip-unavailable", { bubbles: true, composed: true }));
  }
}

/**
 * Create a lightweight mirror <a> in document.body positioned identically to the
 * Shadow DOM anchor. This prevents Wowhead's MutationObserver (`document.body.contains(V.element)`)
 * from immediately closing the tooltip when Home Assistant updates DOM nodes elsewhere on the page.
 */
function syncLightDomProxy(source: HTMLAnchorElement): HTMLAnchorElement {
  if (!activeProxy) {
    activeProxy = document.createElement("a");
    activeProxy.style.position = "fixed";
    activeProxy.style.pointerEvents = "none";
    activeProxy.style.opacity = "0";
    activeProxy.style.zIndex = "-1";
    activeProxy.setAttribute("aria-hidden", "true");
    activeProxy.tabIndex = -1;
    document.body.appendChild(activeProxy);
  }

  const rect = source.getBoundingClientRect();
  activeProxy.href = source.href;
  activeProxy.dataset.whtticon = "false";
  if (source.dataset.wowhead) {
    activeProxy.dataset.wowhead = source.dataset.wowhead;
  } else {
    delete activeProxy.dataset.wowhead;
  }
  activeProxy.style.left = `${rect.left}px`;
  activeProxy.style.top = `${rect.top}px`;
  activeProxy.style.width = `${rect.width}px`;
  activeProxy.style.height = `${rect.height}px`;

  return activeProxy;
}

function cleanupProxy(): void {
  if (activeProxy) {
    activeProxy.dispatchEvent(new MouseEvent("mouseout", { bubbles: false }));
    activeProxy.remove();
    activeProxy = undefined;
  }
  if (activeAnchor) {
    activeAnchor.dispatchEvent(new MouseEvent("mouseout", { bubbles: false }));
    activeAnchor = undefined;
  }
}

/** Bridge mouse events from the card's Shadow DOM to Wowhead's document-level tooltip API. */
export function showWowheadTooltip(event: MouseEvent): void {
  const target = event.currentTarget;
  showWowheadTooltipForTarget(event, target instanceof HTMLAnchorElement ? target : undefined);
}

function showWowheadTooltipForTarget(event: MouseEvent, target: HTMLAnchorElement | undefined): void {
  const tooltip = target?.dataset.wowhead;
  const triggerTooltip = window.WH?.Tooltips?.triggerTooltip;
  if (!target || (!tooltip && !target.href) || !triggerTooltip) {
    notifyFallback(target);
    return;
  }
  try {
    activeAnchor = target;
    const proxy = syncLightDomProxy(target);
    triggerTooltip(proxy, event);
  } catch (error) {
    cleanupProxy();
    notifyFallback(target, error);
  }
}

export function moveWowheadTooltip(event: MouseEvent): void {
  try {
    if (activeProxy) {
      activeProxy.dispatchEvent(
        new MouseEvent("mousemove", {
          bubbles: false,
          clientX: event.clientX,
          clientY: event.clientY,
          screenX: event.screenX,
          screenY: event.screenY,
          view: window,
        }),
      );
    }
  } catch (error) {
    notifyFallback(event.currentTarget, error);
  }
}

export function hideWowheadTooltip(event: Event): void {
  try {
    cleanupProxy();
    window.WH?.Tooltips?.clearTouchTooltip?.();
  } catch (error) {
    notifyFallback(event.currentTarget, error);
  }
}

/** Show the tooltip on the first tap; a second tap follows the item's Wowhead link. */
export function touchWowheadTooltip(event: TouchEvent): void {
  const target = event.currentTarget;
  if (!(target instanceof HTMLAnchorElement)) return;

  const lastTouch = Number(target.dataset.whTouchAt);
  if (lastTouch && Date.now() - lastTouch < 4000) {
    delete target.dataset.whTouchAt;
    cleanupProxy();
    return;
  }

  event.preventDefault();
  target.dataset.whTouchAt = String(Date.now());
  const touch = event.changedTouches[0];
  if (!touch) return;

  const pointer = new MouseEvent("mouseover", {
    bubbles: false,
    clientX: touch.clientX,
    clientY: touch.clientY,
    screenX: touch.screenX,
    screenY: touch.screenY,
    view: window,
  });

  // Ensure pageX/pageY are populated for Wowhead's cursor positioning
  Object.defineProperties(pointer, {
    pageX: { value: touch.pageX },
    pageY: { value: touch.pageY },
  });

  showWowheadTooltipForTarget(pointer, target);
}