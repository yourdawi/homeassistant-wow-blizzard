// Building blocks shared by all cards: section titles, tiles, label/value rows
// and bars in the style of the in-game UI.

import { css, html, nothing, type TemplateResult } from "lit";
import { numericState } from "./data";
import type { StringKey } from "./i18n";
import type { HassEntityState } from "./types";

/** What the building blocks need from a card. */
export interface BlockContext {
  /** Entity states of the card's device, keyed by translation key */
  entities: Map<string, HassEntityState>;
  /** UI language, e.g. "de" */
  lang: string;
  t(key: StringKey): string;
  num(value: number | undefined, digits?: number): string;
  date(value: unknown, withTime?: boolean): string;
  moreInfo(state?: HassEntityState): void;
  copy(text: string): void;
  sectionState?: { collapsed: boolean; toggle(): void };
}

export type Content = TemplateResult | typeof nothing;

/** A URL as a CSS url() value; quotes and backslashes in it cannot end the string. */
export function cssUrl(url: string): string {
  return `url("${String(url).replace(/["\\\n]/g, encodeURIComponent)}")`;
}

/** A titled section; the title is a text key, or { text } for names from the API. */
export function section(ctx: BlockContext, title: StringKey | { text: string }, body: Content, extra?: string): Content {
  if (body === nothing) return nothing;
  const heading = html`<span>${typeof title === "string" ? ctx.t(title) : title.text}${extra ? html` <small>${extra}</small>` : nothing}</span>`;
  return html`
    <section>
      <h3 class="section-title heading">
        ${ctx.sectionState
          ? html`<button class="section-toggle" aria-expanded=${!ctx.sectionState.collapsed} @click=${ctx.sectionState.toggle}>
              ${heading}<span class="section-chevron" aria-hidden="true"></span>
            </button>`
          : heading}
      </h3>
      ${ctx.sectionState
        ? html`<div
            class="section-content${ctx.sectionState.collapsed ? " collapsed" : ""}"
            aria-hidden=${ctx.sectionState.collapsed}
            ?inert=${ctx.sectionState.collapsed}
          >
            <div class="section-content-inner">${body}</div>
          </div>`
        : body}
    </section>
  `;
}

export interface Tile {
  label: string;
  value: string;
  state?: HassEntityState;
  accent?: string;
}

export function tiles(ctx: BlockContext, items: Array<Tile | undefined>): Content {
  const shown = items.filter((t): t is Tile => !!t);
  if (!shown.length) return nothing;
  return html`
    <div class="chips">
      ${shown.map(
        (tile) => html`
          <div class="chip" style=${tile.accent ? `--accent: ${tile.accent}` : ""} @click=${() => ctx.moreInfo(tile.state)}>
            <span class="value">${tile.value}</span>
            <span class="label">${tile.label}</span>
          </div>
        `,
      )}
    </div>
  `;
}

/**
 * A tile from an entity's numeric state; undefined when it is missing or below min.
 * With ofTotal, collections show "47 / 141" when the integration knows the total.
 */
export function tile(
  ctx: BlockContext,
  key: string,
  label: StringKey,
  opts: { min?: number; prefix?: string; digits?: number; accent?: string; ofTotal?: boolean } = {},
): Tile | undefined {
  const state = ctx.entities.get(key);
  const value = numericState(state);
  if (value === undefined || value < (opts.min ?? 0)) return undefined;
  const total = opts.ofTotal ? state?.attributes.total : undefined;
  const shown = `${opts.prefix ?? ""}${ctx.num(value, opts.digits)}`;
  return {
    label: ctx.t(label),
    value: typeof total === "number" && total > 0 ? `${shown} / ${ctx.num(total)}` : shown,
    state,
    accent: opts.accent,
  };
}

export interface Row {
  label: string;
  value: string | TemplateResult;
  state?: HassEntityState;
}

export function rows(ctx: BlockContext, items: Array<Row | undefined>): Content {
  const shown = items.filter((r): r is Row => !!r && r.value !== "" && r.value !== undefined);
  if (!shown.length) return nothing;
  return html`
    <dl class="rows">
      ${shown.map(
        (row) => html`
          <div class="row" @click=${() => ctx.moreInfo(row.state)}>
            <dt>${row.label}</dt>
            <dd>${row.value}</dd>
          </div>
        `,
      )}
    </dl>
  `;
}

export function bar(value: number, max: number, color = "var(--wow-gold)") {
  const width = max > 0 ? Math.min(100, (100 * value) / max) : 0;
  return html`<div class="bar" style="--bar: ${color}"><div style="width: ${width}%"></div></div>`;
}

export function attr(ctx: BlockContext, key: string, name: string): any {
  return ctx.entities.get(key)?.attributes[name];
}

export const blockStyles = css`
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .section-title {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 0.95rem;
    font-weight: normal;
    color: var(--wow-gold);
  }
  .section-title::before,
  .section-title::after {
    content: "";
    flex: 1;
    height: 1px;
    background: linear-gradient(to right, transparent, var(--wow-gold-dim));
  }
  .section-title::after {
    background: linear-gradient(to left, transparent, var(--wow-gold-dim));
  }
  .section-title small {
    font-family: var(--paper-font-body1_-_font-family, sans-serif);
    font-size: 0.75rem;
    color: var(--wow-text-dim);
  }
  .section-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0;
    border: 0;
    color: inherit;
    background: none;
    font: inherit;
    cursor: pointer;
  }
  .section-toggle:focus-visible {
    outline: 2px solid var(--wow-gold);
    outline-offset: 3px;
  }
  .section-chevron {
    width: 7px;
    height: 7px;
    border-right: 1px solid currentColor;
    border-bottom: 1px solid currentColor;
    transform: translateY(-2px) rotate(45deg);
    transition: transform 120ms ease;
  }
  .section-toggle[aria-expanded="false"] .section-chevron {
    transform: translateY(0) rotate(-45deg);
  }
  .section-content {
    display: grid;
    grid-template-rows: 1fr;
    opacity: 1;
    transition: grid-template-rows 220ms ease, opacity 160ms ease;
    overflow: visible;
  }
  .section-content.collapsed {
    grid-template-rows: 0fr;
    opacity: 0;
    overflow: hidden;
  }
  .section-content-inner {
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px; 
  }
  @media (prefers-reduced-motion: reduce) {
  .section-chevron,
  .section-content {
    transition: none;
  }
}
  .section-label {
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--wow-text-dim);
  }
  .dim {
    color: var(--wow-text-dim);
  }

  /* Tiles */
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .chip {
    display: flex;
    flex-direction: column;
    padding: 4px 10px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.07);
    cursor: pointer;
  }
  .chip .value {
    font-weight: 600;
    color: var(--accent, var(--wow-gold));
  }
  .chip .label {
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--wow-text-dim);
  }

  /* Label/value rows, like the in-game character sheet */
  .rows {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 3px 8px;
    border-radius: 4px;
    font-size: 0.875rem;
    cursor: pointer;
  }
  .row:nth-child(odd) {
    background: rgba(255, 255, 255, 0.03);
  }
  .row dt {
    color: var(--wow-text-dim);
  }
  .row dd {
    margin: 0;
    text-align: right;
    color: var(--wow-text);
    font-weight: 600;
  }
  .columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 4px 16px;
  }

  /* Bars */
  .bar {
    height: 5px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }
  .bar > div {
    height: 100%;
    background: var(--bar);
  }
  .meters {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 8px 16px;
  }
  .meter {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 0.85rem;
    cursor: pointer;
    min-width: 0;
  }
  .meter-head {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .meter-head > span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meter-head .value {
    font-weight: 600;
    color: var(--wow-gold);
  }

  /* Lists */
  .list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .list.scroll {
    max-height: 240px;
    overflow-y: auto;
    padding-right: 4px;
    scrollbar-width: thin;
    scrollbar-color: var(--wow-gold-dim) transparent;
  }
  .list-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 0.875rem;
  }
  .list-row.stacked {
    flex-direction: column;
    align-items: stretch;
    gap: 3px;
  }
  .list-row:nth-child(odd) {
    background: rgba(255, 255, 255, 0.03);
  }
  .grow {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .achievement {
    color: #ffd100;
  }
  .key {
    min-width: 34px;
    text-align: center;
    font-weight: 700;
    border-radius: 4px;
    padding: 1px 4px;
  }
  .key.timed {
    color: #ffb066;
    background: rgba(255, 128, 0, 0.15);
  }
  .key.depleted {
    color: var(--wow-text-dim);
    background: rgba(255, 255, 255, 0.06);
  }
  .badge {
    font-size: 0.8rem;
    padding: 1px 6px;
    border-radius: 4px;
    background: rgba(255, 128, 0, 0.15);
    color: #ffb066;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .tag {
    font-size: 0.8rem;
    padding: 2px 8px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.07);
  }
  .tag.glyph {
    color: #69ccf0;
  }
  /* Buttons in the style of the in-game UI */
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .action {
    padding: 4px 12px;
    border: 1px solid var(--wow-gold-dim);
    border-radius: 4px;
    background: linear-gradient(to bottom, #5a1010, #2a0505);
    color: #ffd100;
    font: inherit;
    font-size: 0.8rem;
    text-decoration: none;
    cursor: pointer;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15);
  }
  .action:hover {
    background: linear-gradient(to bottom, #7a1616, #3a0808);
  }

  /* Raid table */
  .grid-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.85rem;
  }
  .grid-table th {
    font-weight: 600;
    padding: 2px 6px;
    text-align: center;
  }
  .grid-table td {
    padding: 3px 6px;
    text-align: center;
    color: var(--wow-text-dim);
  }
  .grid-table td:first-child {
    text-align: left;
    color: var(--wow-text);
  }
  .grid-table tbody tr:nth-child(odd) {
    background: rgba(255, 255, 255, 0.03);
  }
  .grid-table td.complete {
    color: #1eff00;
  }

  /* Guild */
  .guild-head {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .crest {
    width: 56px;
    height: 56px;
    flex: none;
    border-radius: 6px;
    border: 1px solid var(--wow-gold-dim);
    background: #000;
    cursor: pointer;
  }
  .guild-name {
    font-size: 1.1rem;
    color: var(--wow-guild);
  }

  /* Compact progress */
  .progress {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 24px;
    align-items: center;
  }
  .raid {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .difficulty {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 56px;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .mplus {
    display: flex;
    align-items: baseline;
    gap: 8px;
    cursor: pointer;
  }
  .mplus .score {
    font-size: 1.3rem;
    color: #ff8000;
  }

  /* Paper doll */
  .paperdoll {
    display: grid;
    overflow: visible;
    grid-template-columns: auto 1fr auto;
    gap: 6px 10px;
  }
  
  .slots {
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: visible;
  }
  
  /* Renders have wide empty margins; crop them so the figure fills the column */
  .figure {
    min-height: 0;
    background-size: cover;
    background-position: center 25%;
    background-repeat: no-repeat;
    border-radius: 6px;
    mask-image: radial-gradient(75% 85% at 50% 45%, #000 55%, transparent 100%);
  }
  
  .weapons {
    grid-column: 1 / -1;
    display: flex;
    justify-content: center;
    gap: 6px;
    overflow: visible;
  }
  
  .slot {
    position: relative;
    width: 40px;
    height: 40px;
    border-radius: 4px;
    border: 2px solid var(--quality, #333);
    background: #000;
    box-shadow: 0 0 6px color-mix(in srgb, var(--quality, #000) 40%, transparent);
    isolation: isolate;
    overflow: visible;
  }
  
  /* Lift the active slot above sibling slots, .figure, and .weapons */
  .slot:hover,
  .slot:focus-within {
    z-index: 100;
  }
  
  .slot.empty {
    border-color: rgba(255, 255, 255, 0.08);
    background: rgba(0, 0, 0, 0.35);
    box-shadow: none;
  }
  
  .slot img {
    width: 100%;
    height: 100%;
    display: block;
    overflow: hidden;
    border-radius: 2px;
  }
  
  .slot-ilvl {
    position: absolute;
    right: 1px;
    bottom: 0;
    font-size: 0.65rem;
    font-weight: 700;
    color: #fff;
    text-shadow: 0 0 2px #000, 0 0 2px #000, 0 0 2px #000;
  }
  
  /* Gem pips: diamonds centered on the right border */
  .slot-pips {
    position: absolute;
    right: -5px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 3;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    pointer-events: none;
  }

  .slot-pip {
    width: 6px;
    height: 6px;
    border-radius: 1.5px;
    transform: rotate(45deg);
    border: 1.5px solid var(--wow-gold, #c8a95c);
    box-shadow:
      inset 0 0 0 1px var(--quality, #c8a95c),
      0 0 2px rgba(0, 0, 0, 0.95);
    pointer-events: none;
  }

  .slot-pip.filled {
    background: #5ce1e6;
  }

  .slot-pip.empty {
    background: rgba(150, 127, 68, 0.92);
  }

  /* Transmog pill: bottom-left corner, glyph nudged up for optical centering */
  .slot-badges {
    position: absolute;
    left: 0;
    bottom: 0;
    transform: translate(-45%, 45%);
    z-index: 3;
    display: flex;
    align-items: center;
    pointer-events: none;
  }

  .slot-badge.badge-transmog {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 12px;
    height: 12px;
    min-width: 12px;
    padding: 0;
    border-radius: 999px;
    font-size: 0.58rem;
    font-weight: 700;
    line-height: 1;
    color: #d084ff;
    background: rgba(12, 14, 20, 0.95);
    border: 1.5px solid var(--quality, rgba(208, 132, 255, 0.85));
    box-shadow:
      inset 0 0 0 1px var(--wow-gold, #c8a95c),
      0 0 2px rgba(0, 0, 0, 0.95);
    pointer-events: none;
  }

  .badge-transmog-glyph {
    display: inline-block;
    line-height: 1;
    transform: translateY(-0.6px);
  }
  
   /* Subtle, desynced border glint for permanently enchanted items */
  .slot.enchanted::before {
    content: "";
    position: absolute;
    inset: -2px;
    border-radius: 6px;
    padding: 2px;
    z-index: 1;
    pointer-events: none;
    background: linear-gradient(
      120deg,
      transparent 30%,
      rgba(255, 255, 255, 0.08) 44%,
      rgba(215, 255, 225, 0.85) 50%,
      rgba(255, 255, 255, 0.08) 56%,
      transparent 70%
    );
    background-size: 260% 260%;
    -webkit-mask:
      linear-gradient(#000 0 0) content-box,
      linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    animation: enchant-border-glint 4.2s ease-in-out infinite;
  }

  
  .slot.enchant-p0::before { animation-delay: 0s;     animation-duration: 3.7s; }
  .slot.enchant-p1::before { animation-delay: -0.65s; animation-duration: 4.1s; }
  .slot.enchant-p2::before { animation-delay: -1.3s;  animation-duration: 4.5s; }
  .slot.enchant-p3::before { animation-delay: -1.95s; animation-duration: 3.9s; }
  .slot.enchant-p4::before { animation-delay: -2.6s;  animation-duration: 4.8s; }
  .slot.enchant-p5::before { animation-delay: -3.25s; animation-duration: 4.3s; }
  .slot.enchant-p6::before { animation-delay: -3.8s;  animation-duration: 4.6s; }
  .slot.enchant-p7::before { animation-delay: -4.15s; animation-duration: 4.0s; }
  
  @keyframes enchant-border-glint {
    0%, 65% {
      background-position: 130% 130%;
      opacity: 0.25;
    }
    82% {
      opacity: 0.95;
    }
    100% {
      background-position: -30% -30%;
      opacity: 0.25;
    }
  }
  
  @media (prefers-reduced-motion: reduce) {
    .slot.enchanted::before,
    .slot.enchanted::after {
      animation: none;
    }
  }
  
  /* Basic tooltip */
  .slot-tooltip {
    display: none;
    position: absolute;
    z-index: 3;
    left: 50%;
    bottom: calc(100% + 6px);
    transform: translateX(-50%);
    width: max-content;
    max-width: min(240px, 75vw);
    padding: 6px 8px;
    border: 1px solid var(--wow-gold-dim);
    border-radius: 4px;
    background: var(--wow-panel);
    color: var(--wow-text);
    box-shadow: 0 2px 8px #000;
    font-size: 0.8rem;
    line-height: 1.4;
    white-space: pre-line;
    pointer-events: none;
  }
  
  /* Left column: open inward (right) so it stays inside the card */
  .paperdoll > .slots:first-child .slot-tooltip {
    top: 0;
    bottom: auto;
    left: calc(100% + 10px);
    right: auto;
    transform: none;
  }
  
  /* Right column: open inward (left) so it stays inside the card */
  .paperdoll > .slots:nth-of-type(3) .slot-tooltip {
    top: 0;
    bottom: auto;
    left: auto;
    right: calc(100% + 10px);
    transform: none;
  }
  
  /* Weapons row: pop above the icons */
  .paperdoll > .weapons .slot-tooltip {
    top: auto;
    left: 50%;
    bottom: calc(100% + 10px);
    transform: translateX(-50%);
  }
  
  /* Detailed Blizzard-style tooltip */
  .wow-tooltip {
    display: none;
    position: absolute;
    z-index: 10;
    top: 0;
    left: calc(100% + 10px);
    box-sizing: border-box;
    width: max-content;
    min-width: 200px;
    max-width: min(250px, calc(50vw - 48px));
    padding: 10px 12px;
    border: 1px solid #3b3f66;
    border-radius: 4px;
    background: rgba(10, 12, 28, 0.98);
    box-shadow: 0 0 0 1px #05060d, 0 12px 30px rgba(0, 0, 0, 0.85);
    color: #f3f4f6;
    font-size: 13px;
    line-height: 1.35;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: left;
    pointer-events: none;
  }
  
  /* Left column: open inward (right) so it stays inside the card */
  .paperdoll > .slots:first-child .wow-tooltip {
    left: calc(100% + 10px);
    right: auto;
  }
  
  /* Right column: open inward (left) so it stays inside the card */
  .paperdoll > .slots:nth-of-type(3) .wow-tooltip {
    left: auto;
    right: calc(100% + 10px);
  }
  
  /* Weapons row: pop above the icons */
  .paperdoll > .weapons .wow-tooltip {
    top: auto;
    left: 50%;
    bottom: calc(100% + 10px);
    transform: translateX(-50%);
  }
  
  .slot:hover .slot-tooltip,
  .slot:focus-within .slot-tooltip,
  .slot:hover .wow-tooltip,
  .slot:focus-within .wow-tooltip {
    display: block;
  }
  
  .wow-tooltip .tt-title {
    font-size: 15px;
    font-weight: 700;
    margin-bottom: 2px;
    white-space: normal;
  }
  
  .wow-tooltip .tt-row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  
  .wow-tooltip .tt-section {
    margin-top: 8px;
  }
  
  .wow-tooltip .tt-spacer {
    height: 6px;
  }
  
  .wow-tooltip .tt-gold { color: #ffd100; }
  .wow-tooltip .tt-green { color: #1eff00; }
  .wow-tooltip .tt-ench { color: #1eff00; margin-top: 6px; }
  .wow-tooltip .tt-socket { color: #e5e7eb; margin-top: 4px; }
  .wow-tooltip .tt-transmog { color: #e0aaff; white-space: pre-line; margin: 2px 0; }
  .wow-tooltip .tt-set-equipped { color: #d8b4fe; padding-left: 10px; }
  .wow-tooltip .tt-muted { color: #8b8fa3; padding-left: 10px; }
  
  .wow-tooltip .tt-sell {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }
  
  .wow-tooltip .coin-g,
  .wow-tooltip .dot-g { color: #ffd100; }
  .wow-tooltip .coin-s,
  .wow-tooltip .dot-s { color: #c7c7cf; }
  .wow-tooltip .coin-c,
  .wow-tooltip .dot-c { color: #ed7d31; }
  .wow-tooltip .tt-spells { color: #1eff00; }
  .wow-tooltip .tt-spell + .tt-spell { margin-top: 4px; }
  .wow-tooltip .tt-flavor { color: #ffd100; ont-style: italic; }
`;
