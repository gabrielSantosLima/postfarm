import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { collectAssetIds } from "../images/repository";
import type {
  AssetRecord,
  CanvasSize,
  Deck,
  Slide,
  SlideElement,
  ThemeId,
} from "../model/types";
import { getAsset } from "../persistence/assets";
import { isThemeId } from "../themes/themes";

const FORMAT = "postfarm";
const VERSION = 1;
const GENERATOR = { name: "Postfarm", version: "0.1.0" };

const ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
const ASSET_PATH_PATTERN = /^assets\/[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp)$/;
const HEX6_PATTERN = /^#[0-9A-Fa-f]{6}$/;
const HEX64_PATTERN = /^[a-f0-9]{64}$/;
const MAX_ASSET_BYTES = 50 * 1024 * 1024;
const MAX_ARCHIVE_BYTES = 300 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 5 * 1024 * 1024;
const COLOR_ROLES = new Set(["text", "accent", "accent2", "muted", "ink", "mist"]);

type ManifestAsset = {
  id: string;
  path: string;
  name: string;
  mime: "image/png" | "image/jpeg" | "image/webp";
  size: number;
  sha256?: string;
};

type PostfarmManifest = {
  format: typeof FORMAT;
  version: typeof VERSION;
  exportedAt: string;
  generator?: { name: string; version: string };
  deck: Deck;
  assets: ManifestAsset[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(message: string): never {
  throw new Error(message);
}

function checkKeys(
  value: Record<string, unknown>,
  where: string,
  required: string[],
  allowed: string[],
): void {
  for (const key of required) {
    if (!(key in value)) fail(`${where} is missing required field "${key}".`);
  }
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(value)) {
    if (!allowedSet.has(key)) fail(`${where} contains unknown field "${key}".`);
  }
}

function checkString(value: unknown, where: string, min = 0, max = Infinity): string {
  if (typeof value !== "string") fail(`${where} must be a string.`);
  if (value.length < min || value.length > max) {
    fail(`${where} must be between ${min} and ${max} characters.`);
  }
  return value;
}

function checkNumber(
  value: unknown,
  where: string,
  min: number,
  max: number,
  exclusiveMin = false,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(`${where} must be a finite number.`);
  }
  if (exclusiveMin ? value <= min : value < min || value > max) {
    fail(`${where} is outside the allowed range.`);
  }
  return value;
}

function checkBoolean(value: unknown, where: string): boolean {
  if (typeof value !== "boolean") fail(`${where} must be a boolean.`);
  return value;
}

function checkId(value: unknown, where: string, seen: Set<string>): string {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    fail(`${where} is not a valid id.`);
  }
  if (seen.has(value)) fail(`Duplicate id "${value}" in ${where}.`);
  seen.add(value);
  return value;
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function checkColor(value: unknown, where: string): string {
  if (typeof value !== "string" || (!COLOR_ROLES.has(value) && !HEX6_PATTERN.test(value))) {
    fail(`${where} must be a theme color role or a #RRGGBB value.`);
  }
  return value;
}

function checkBaseElement(
  raw: Record<string, unknown>,
  where: string,
  seenElementIds: Set<string>,
): void {
  checkId(raw.id, where, seenElementIds);
  checkNumber(raw.x, `${where}.x`, 0, 100);
  checkNumber(raw.y, `${where}.y`, 0, 100);
  checkNumber(raw.w, `${where}.w`, 0, 100, true);
  checkNumber(raw.h, `${where}.h`, 0, 100, true);
  if ("rotation" in raw) checkNumber(raw.rotation, `${where}.rotation`, -360, 360);
  if ("opacity" in raw) checkNumber(raw.opacity, `${where}.opacity`, 0, 1);
  if ("locked" in raw) checkBoolean(raw.locked, `${where}.locked`);
  if ("visible" in raw) checkBoolean(raw.visible, `${where}.visible`);
}

const BASE_KEYS = ["id", "type", "x", "y", "w", "h", "rotation", "opacity", "locked", "visible"];
const BASE_REQUIRED = ["id", "type", "x", "y", "w", "h"];
const TEXT_PRESETS = new Set([
  "kicker",
  "title",
  "subtitle",
  "body",
  "quote",
  "caption",
  "stat",
  "page",
  "pill",
]);

function validateElement(
  raw: unknown,
  where: string,
  seenElementIds: Set<string>,
): SlideElement {
  if (!isObject(raw)) fail(`${where} must be an object.`);
  const type = raw.type;
  if (type === "text") {
    checkKeys(raw, where, [...BASE_REQUIRED, "preset", "text", "fontSize", "align"], [
      ...BASE_KEYS,
      "preset",
      "text",
      "fontSize",
      "align",
      "color",
    ]);
    checkBaseElement(raw, where, seenElementIds);
    if (typeof raw.preset !== "string" || !TEXT_PRESETS.has(raw.preset)) {
      fail(`${where}.preset is not supported.`);
    }
    checkString(raw.text, `${where}.text`, 0, 5000);
    checkNumber(raw.fontSize, `${where}.fontSize`, 0, 0.5, true);
    if (raw.align !== "left" && raw.align !== "center" && raw.align !== "right") {
      fail(`${where}.align is not supported.`);
    }
    if ("color" in raw) checkColor(raw.color, `${where}.color`);
    return raw as unknown as SlideElement;
  }
  if (type === "image") {
    checkKeys(
      raw,
      where,
      [...BASE_REQUIRED, "assetId", "source", "fit", "alt"],
      [...BASE_KEYS, "assetId", "source", "fit", "focalPoint", "radius", "alt", "attribution"],
    );
    checkBaseElement(raw, where, seenElementIds);
    checkString(raw.assetId, `${where}.assetId`, 1, 100);
    if (typeof raw.assetId !== "string" || !ID_PATTERN.test(raw.assetId)) {
      fail(`${where}.assetId is not a valid id.`);
    }
    if (raw.source !== "upload" && raw.source !== "unsplash") {
      fail(`${where}.source is not supported.`);
    }
    if (raw.fit !== "cover" && raw.fit !== "contain") fail(`${where}.fit is not supported.`);
    if ("focalPoint" in raw) {
      if (!isObject(raw.focalPoint)) fail(`${where}.focalPoint must be an object.`);
      checkKeys(raw.focalPoint, `${where}.focalPoint`, ["x", "y"], ["x", "y"]);
      checkNumber(raw.focalPoint.x, `${where}.focalPoint.x`, 0, 1);
      checkNumber(raw.focalPoint.y, `${where}.focalPoint.y`, 0, 1);
    }
    if ("radius" in raw) checkNumber(raw.radius, `${where}.radius`, 0, 50);
    checkString(raw.alt, `${where}.alt`, 0, 500);
    if ("attribution" in raw) {
      if (!isObject(raw.attribution)) fail(`${where}.attribution must be an object.`);
      checkKeys(raw.attribution, `${where}.attribution`, ["name", "url"], ["name", "url"]);
      checkString(raw.attribution.name, `${where}.attribution.name`, 1, 200);
      const url = checkString(raw.attribution.url, `${where}.attribution.url`, 1, 2000);
      try {
        const parsedUrl = new URL(url);
        if (parsedUrl.protocol !== "https:") fail(`${where}.attribution.url must be an https URL.`);
      } catch {
        fail(`${where}.attribution.url must be a valid https URL.`);
      }
    }
    return raw as unknown as SlideElement;
  }
  if (type === "chart") {
    checkKeys(raw, where, [...BASE_REQUIRED, "chart", "title", "labels", "values"], [
      ...BASE_KEYS,
      "chart",
      "title",
      "labels",
      "values",
      "colorMode",
      "colors",
    ]);
    checkBaseElement(raw, where, seenElementIds);
    if (!["bar", "line", "donut", "stat"].includes(String(raw.chart))) {
      fail(`${where}.chart is not supported.`);
    }
    checkString(raw.title, `${where}.title`, 0, 200);
    if (!Array.isArray(raw.labels) || raw.labels.length > 40) {
      fail(`${where}.labels must be an array with at most 40 entries.`);
    }
    raw.labels.forEach((label, index) => checkString(label, `${where}.labels[${index}]`, 0, 80));
    if (!Array.isArray(raw.values) || raw.values.length > 40) {
      fail(`${where}.values must be an array with at most 40 entries.`);
    }
    raw.values.forEach((value, index) => {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        fail(`${where}.values[${index}] must be a finite number.`);
      }
    });
    if (raw.chart !== "stat" && (raw.labels.length === 0 || raw.values.length === 0)) {
      fail(`${where} requires at least one label and one value.`);
    }
    if ("colorMode" in raw && raw.colorMode !== "theme" && raw.colorMode !== "custom") {
      fail(`${where}.colorMode is not supported.`);
    }
    if ("colors" in raw) {
      if (!Array.isArray(raw.colors) || raw.colors.length > 40) {
        fail(`${where}.colors must be an array with at most 40 entries.`);
      }
      raw.colors.forEach((color, index) => {
        if (typeof color !== "string" || !HEX6_PATTERN.test(color)) {
          fail(`${where}.colors[${index}] must be a #RRGGBB value.`);
        }
      });
    }
    return raw as unknown as SlideElement;
  }
  if (type === "shape") {
    checkKeys(raw, where, [...BASE_REQUIRED, "shape", "fill"], [
      ...BASE_KEYS,
      "shape",
      "fill",
      "radius",
    ]);
    checkBaseElement(raw, where, seenElementIds);
    if (raw.shape !== "rect" && raw.shape !== "circle") {
      fail(`${where}.shape is not supported.`);
    }
    checkColor(raw.fill, `${where}.fill`);
    if ("radius" in raw) checkNumber(raw.radius, `${where}.radius`, 0, 100);
    return raw as unknown as SlideElement;
  }
  return fail(`${where}.type is not supported.`);
}

function validateAsset(raw: unknown, where: string, seenAssetIds: Set<string>): ManifestAsset {
  if (!isObject(raw)) fail(`${where} must be an object.`);
  checkKeys(raw, where, ["id", "path", "name", "mime", "size"], [
    "id",
    "path",
    "name",
    "mime",
    "size",
    "sha256",
  ]);
  const id = checkId(raw.id, `${where}.id`, seenAssetIds);
  if (typeof raw.path !== "string" || !ASSET_PATH_PATTERN.test(raw.path)) {
    fail(`${where}.path must be under assets/ with a png, jpg, jpeg or webp extension.`);
  }
  if (raw.path.includes("..") || raw.path.startsWith("/")) {
    fail(`${where}.path contains a traversal segment.`);
  }
  const name = checkString(raw.name, `${where}.name`, 1, 255);
  if (raw.mime !== "image/png" && raw.mime !== "image/jpeg" && raw.mime !== "image/webp") {
    fail(`${where}.mime is not supported.`);
  }
  if (typeof raw.size !== "number" || !Number.isInteger(raw.size) || raw.size < 1 || raw.size > MAX_ASSET_BYTES) {
    fail(`${where}.size must be an integer between 1 and ${MAX_ASSET_BYTES}.`);
  }
  if ("sha256" in raw && (typeof raw.sha256 !== "string" || !HEX64_PATTERN.test(raw.sha256))) {
    fail(`${where}.sha256 must be a lowercase 64-character hex digest.`);
  }
  return {
    id,
    path: raw.path,
    name,
    mime: raw.mime,
    size: raw.size,
    ...(typeof raw.sha256 === "string" ? { sha256: raw.sha256 } : {}),
  };
}

function validateDeck(raw: unknown): Deck {
  if (!isObject(raw)) fail("manifest.deck must be an object.");
  checkKeys(raw, "manifest.deck", ["id", "name", "canvas", "themeId", "createdAt", "updatedAt", "slides"], [
    "id",
    "name",
    "canvas",
    "themeId",
    "createdAt",
    "updatedAt",
    "slides",
  ]);
  const deckIds = new Set<string>();
  const id = checkId(raw.id, "manifest.deck.id", deckIds);
  const name = checkString(raw.name, "manifest.deck.name", 1, 200);
  if (!isObject(raw.canvas)) fail("manifest.deck.canvas must be an object.");
  checkKeys(raw.canvas, "manifest.deck.canvas", ["width", "height"], ["width", "height"]);
  if (raw.canvas.width !== 1080) fail("manifest.deck.canvas.width must be 1080.");
  if (raw.canvas.height !== 1080 && raw.canvas.height !== 1350) {
    fail("manifest.deck.canvas.height must be 1080 or 1350.");
  }
  if (!isThemeId(raw.themeId)) fail("manifest.deck.themeId is not a supported theme.");
  if (!isDateString(raw.createdAt)) fail("manifest.deck.createdAt is not a valid date.");
  if (!isDateString(raw.updatedAt)) fail("manifest.deck.updatedAt is not a valid date.");
  if (!Array.isArray(raw.slides) || raw.slides.length < 1 || raw.slides.length > 100) {
    fail("manifest.deck.slides must contain between 1 and 100 slides.");
  }
  const seenSlideIds = new Set<string>();
  const seenElementIds = new Set<string>();
  const slides: Slide[] = raw.slides.map((slideRaw, slideIndex) => {
    const where = `manifest.deck.slides[${slideIndex}]`;
    if (!isObject(slideRaw)) fail(`${where} must be an object.`);
    checkKeys(slideRaw, where, ["id", "elements"], ["id", "elements"]);
    const slideId = checkId(slideRaw.id, `${where}.id`, seenSlideIds);
    if (!Array.isArray(slideRaw.elements) || slideRaw.elements.length > 200) {
      fail(`${where}.elements must be an array with at most 200 elements.`);
    }
    const elements = slideRaw.elements.map((elementRaw, elementIndex) =>
      validateElement(elementRaw, `${where}.elements[${elementIndex}]`, seenElementIds),
    );
    return { id: slideId, elements };
  });

  return {
    id,
    name,
    canvas: raw.canvas as CanvasSize,
    themeId: raw.themeId as ThemeId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    slides,
  };
}

function validateManifest(raw: unknown): PostfarmManifest {
  if (!isObject(raw)) fail("manifest.json must contain a JSON object.");
  if (raw.format !== FORMAT) fail('manifest.json format must be "postfarm".');
  if (typeof raw.version !== "number" || !Number.isInteger(raw.version)) {
    fail("manifest.json version must be an integer.");
  }
  if (raw.version > VERSION) {
    fail(`This file uses .postfarm version ${raw.version}, which is newer than the supported version 1.`);
  }
  if (raw.version !== VERSION) fail(`Unsupported .postfarm version ${raw.version}.`);
  checkKeys(raw, "manifest.json", ["format", "version", "exportedAt", "deck", "assets"], [
    "format",
    "version",
    "exportedAt",
    "generator",
    "deck",
    "assets",
  ]);
  if (!isDateString(raw.exportedAt)) fail("manifest.json exportedAt is not a valid date.");
  if ("generator" in raw) {
    if (!isObject(raw.generator)) fail("manifest.json generator must be an object.");
    checkKeys(raw.generator, "manifest.json generator", ["name", "version"], ["name", "version"]);
    checkString(raw.generator.name, "manifest.json generator.name", 1, 80);
    checkString(raw.generator.version, "manifest.json generator.version", 1, 32);
  }
  if (!Array.isArray(raw.assets) || raw.assets.length > 500) {
    fail("manifest.json assets must be an array with at most 500 entries.");
  }
  const seenAssetIds = new Set<string>();
  const seenAssetPaths = new Set<string>();
  const assets = raw.assets.map((assetRaw, index) => {
    const asset = validateAsset(assetRaw, `manifest.assets[${index}]`, seenAssetIds);
    if (seenAssetPaths.has(asset.path)) fail(`Duplicate asset path "${asset.path}".`);
    seenAssetPaths.add(asset.path);
    return asset;
  });
  const deck = validateDeck(raw.deck);
  const declaredAssetIds = new Set(assets.map((asset) => asset.id));
  for (const slide of deck.slides) {
    for (const element of slide.elements) {
      if (element.type === "image" && !declaredAssetIds.has(element.assetId)) {
        fail(`Image element "${element.id}" references missing asset "${element.assetId}".`);
      }
    }
  }
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: raw.exportedAt,
    ...(isObject(raw.generator)
      ? {
          generator: {
            name: String(raw.generator.name),
            version: String(raw.generator.version),
          },
        }
      : {}),
    deck,
    assets,
  };
}

function mimeMatchesBytes(mime: string, bytes: Uint8Array): boolean {
  if (mime === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mime === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

async function sha256Hex(bytes: Uint8Array): Promise<string | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) return null;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function extensionForMime(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "bin";
}

export async function exportPostfarmBlob(deck: Deck): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  const manifestAssets: ManifestAsset[] = [];
  const referenced = collectAssetIds(deck);
  for (const assetId of referenced) {
    const asset = await getAsset(assetId);
    if (!asset) {
      fail(`Image asset "${assetId}" is missing. Replace or remove it before exporting.`);
    }
    if (
      asset.mime !== "image/png" &&
      asset.mime !== "image/jpeg" &&
      asset.mime !== "image/webp"
    ) {
      fail(`Image asset "${assetId}" has an unsupported type.`);
    }
    const bytes = new Uint8Array(await asset.blob.arrayBuffer());
    if (bytes.length > MAX_ASSET_BYTES) {
      fail(`Image asset "${asset.name}" is larger than 50 MB.`);
    }
    const ext = extensionForMime(asset.mime);
    const path = `assets/${asset.id}.${ext}`;
    entries[path] = bytes;
    const digest = await sha256Hex(bytes);
    manifestAssets.push({
      id: asset.id,
      path,
      name: asset.name,
      mime: asset.mime,
      size: bytes.length,
      ...(digest ? { sha256: digest } : {}),
    });
  }
  const manifest: PostfarmManifest = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    generator: GENERATOR,
    deck: structuredClone(deck),
    assets: manifestAssets,
  };
  entries["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  const zipped = zipSync(entries);
  return new Blob([zipped], { type: "application/zip" });
}

export async function importPostfarmBlob(
  blob: Blob,
): Promise<{ deck: Deck; assets: AssetRecord[] }> {
  if (blob.size > MAX_ARCHIVE_BYTES) fail("The archive is larger than 300 MB.");
  let unzipped: Record<string, Uint8Array>;
  try {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    unzipped = unzipSync(bytes);
  } catch {
    fail("That file is not a valid .postfarm archive.");
  }
  if (Object.keys(unzipped).length > 600) fail("The archive contains too many files.");
  const manifestBytes = unzipped["manifest.json"];
  if (!manifestBytes) fail("The archive does not contain manifest.json.");
  if (manifestBytes.length > MAX_MANIFEST_BYTES) fail("manifest.json is too large.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(manifestBytes));
  } catch {
    fail("manifest.json is not valid JSON.");
  }
  const manifest = validateManifest(parsed);

  const manifestPaths = new Set(manifest.assets.map((asset) => asset.path));
  for (const key of Object.keys(unzipped)) {
    if (key === "manifest.json" || key === "assets/" || key === "assets") continue;
    if (!ASSET_PATH_PATTERN.test(key)) {
      fail(`The archive contains an unexpected file "${key}".`);
    }
    if (!manifestPaths.has(key)) {
      fail(`The archive contains an undeclared asset file "${key}".`);
    }
  }

  const assetRecords: AssetRecord[] = [];
  for (const asset of manifest.assets) {
    const bytes = unzipped[asset.path];
    if (!bytes) fail(`The archive is missing asset file "${asset.path}".`);
    if (bytes.length > MAX_ASSET_BYTES) fail(`Asset "${asset.path}" exceeds the 50 MB limit.`);
    if (bytes.length !== asset.size) {
      fail(`Asset "${asset.path}" size does not match the manifest.`);
    }
    if (!mimeMatchesBytes(asset.mime, bytes)) {
      fail(`Asset "${asset.path}" content does not match its declared type.`);
    }
    if (asset.sha256) {
      const actual = await sha256Hex(bytes);
      if (!actual) fail("Checksum verification is unavailable in this browser context.");
      if (actual !== asset.sha256) fail(`Asset "${asset.path}" failed its checksum.`);
    }
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const assetBlob = new Blob([copy.buffer], { type: asset.mime });
    assetRecords.push({
      id: asset.id,
      name: asset.name,
      mime: asset.mime,
      size: asset.size,
      blob: assetBlob,
    });
  }

  return { deck: manifest.deck, assets: assetRecords };
}
