import { html, nothing, type TemplateResult } from "lit";
import { WowBaseCard } from "./base-card";
import { blockStyles, cssUrl } from "./blocks";
import {
  CHARACTER_MODEL,
  DEFAULT_SECTIONS,
  SECTION_IDS,
  availableSections,
  characterDevices,
  deviceEntities,
  factionOf,
  numericState,
  realmTitle,
  titleOf,
  type CharacterEntities,
  type SectionId,
} from "./data";
import { deviceField, keepOffered, listField } from "./editor";
import type { StringKey } from "./i18n";
import { RENDERERS, type SectionContext } from "./sections";
import { frameStyles, layoutStyles } from "./styles";
import type { HassEntityState, HomeAssistant, LovelaceCardConfig } from "./types";

export const CARD_TYPE = "wow-character-card";

export interface CharacterCardConfig extends LovelaceCardConfig {
  device: string;
  /** Optional explicit card ID for stable per-card collapse persistence across reloads. */
  card_id?: string;
  /** Sections in display order; see SECTIONS in data.ts */
  sections?: SectionId[];
  show_render?: boolean;
  // Options of the first version, still read when sections is not set
  show_stats?: boolean;
  show_progress?: boolean;
  show_equipment?: boolean;
}

const LEGACY_KEYS = ["show_stats", "show_progress", "show_equipment"] as const;
const COLLAPSED_STORAGE_PREFIX = "wow-character-card:collapsed:";
const VALID_SECTION_IDS = new Set<string>(SECTION_IDS);

function createInstanceId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildCollapsedStorageKey(config: CharacterCardConfig, instanceId: string): string {
  const device = config.device?.trim() || "";
  if (!device) return "";
  const explicitCardId = typeof config.card_id === "string" ? config.card_id.trim() : "";
  return `${device}:${explicitCardId || instanceId}`;
}

function readCollapsedSections(storageKey: string): Set<SectionId> {
  if (!storageKey) return new Set();
  try {
    const raw = window.localStorage.getItem(`${COLLAPSED_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is SectionId => typeof id === "string" && VALID_SECTION_IDS.has(id)));
  } catch {
    return new Set();
  }
}

function writeCollapsedSections(storageKey: string, sections: Set<SectionId>): void {
  if (!storageKey) return;
  try {
    const key = `${COLLAPSED_STORAGE_PREFIX}${storageKey}`;
    if (sections.size === 0) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify([...sections]));
  } catch {
    // Ignore storage quota/access errors
  }
}

/** The sections to draw, in order, from the config (or the options of the first version). */
export function configSections(config: Partial<CharacterCardConfig>): SectionId[] {
  if (Array.isArray(config.sections)) return keepOffered(config.sections, SECTION_IDS);
  if (LEGACY_KEYS.every((key) => config[key] === undefined)) return [...DEFAULT_SECTIONS];
  const legacy: SectionId[] = [];
  if (config.show_equipment) legacy.push("equipment");
  if (config.show_stats !== false) legacy.push("overview");
  if (config.show_progress !== false) legacy.push("progress");
  return legacy;
}

export class WowCharacterCard extends WowBaseCard<CharacterCardConfig> {
  private _collapsedSections = new Set<SectionId>();
  private _collapsedStorageKey = "";
  private _instanceId = createInstanceId();

  // --- Card API --------------------------------------------------------------

  static getStubConfig(hass: HomeAssistant) {
    return { device: characterDevices(hass)[0]?.id ?? "", sections: [...DEFAULT_SECTIONS] };
  }

  static editorForm(hass: HomeAssistant, config: CharacterCardConfig, t: (key: StringKey) => string) {
    // Sections the character does not have are
