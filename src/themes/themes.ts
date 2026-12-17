import type { ThemeId } from "../model/types";

export type ThemeTokens = {
  id: ThemeId;
  name: string;
  description: string;
  swatches: [string, string, string];
  bg: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accent2: string;
  display: "sans" | "serif";
  chart: [string, string, string, string, string];
};

export const THEMES: Record<ThemeId, ThemeTokens> = {
  "field-notes": {
    id: "field-notes",
    name: "Field Notes",
    description: "Paper · Field · Ripe",
    swatches: ["#F7F5F0", "#146B5A", "#E0A64B"],
    bg: "#F7F5F0",
    text: "#101418",
    muted: "#5E665F",
    border: "#D9E4DF",
    accent: "#146B5A",
    accent2: "#E0A64B",
    display: "sans",
    chart: ["#146B5A", "#E0A64B", "#7FA99B", "#C9B79C", "#101418"],
  },
  ripe: {
    id: "ripe",
    name: "Ripe",
    description: "Amber · Field · Clay",
    swatches: ["#F0C77E", "#146B5A", "#7A4B12"],
    bg: "#F0C77E",
    text: "#101418",
    muted: "#5B421F",
    border: "#D3A64E",
    accent: "#146B5A",
    accent2: "#7A4B12",
    display: "sans",
    chart: ["#146B5A", "#7A4B12", "#101418", "#F7F5F0", "#5B421F"],
  },
  mint: {
    id: "mint",
    name: "Mint Grid",
    description: "Mist · Green · Grid",
    swatches: ["#D9E4DF", "#146B5A", "#E0A64B"],
    bg: "#D9E4DF",
    text: "#101418",
    muted: "#4F5F58",
    border: "#B9CCC4",
    accent: "#146B5A",
    accent2: "#E0A64B",
    display: "sans",
    chart: ["#146B5A", "#E0A64B", "#4F5F58", "#F2F7F4", "#101418"],
  },
  night: {
    id: "night",
    name: "Night Field",
    description: "Night · Mint · Amber",
    swatches: ["#0B0F0E", "#5FD3B4", "#F0BE72"],
    bg: "#0B0F0E",
    text: "#F2EFE8",
    muted: "#9AA29C",
    border: "#2A332F",
    accent: "#5FD3B4",
    accent2: "#F0BE72",
    display: "sans",
    chart: ["#5FD3B4", "#F0BE72", "#9AA29C", "#3A4A45", "#F2EFE8"],
  },
  editorial: {
    id: "editorial",
    name: "Editorial",
    description: "Paper · Ink · Serif",
    swatches: ["#F7F5F0", "#101418", "#146B5A"],
    bg: "#F7F5F0",
    text: "#101418",
    muted: "#5E665F",
    border: "#D9D6CE",
    accent: "#101418",
    accent2: "#146B5A",
    display: "serif",
    chart: ["#101418", "#146B5A", "#A89F91", "#E0A64B", "#5E665F"],
  },
  signal: {
    id: "signal",
    name: "Signal",
    description: "White · Field · Data",
    swatches: ["#FFFFFF", "#146B5A", "#E0A64B"],
    bg: "#FFFFFF",
    text: "#101418",
    muted: "#5E665F",
    border: "#E1E5E2",
    accent: "#146B5A",
    accent2: "#E0A64B",
    display: "sans",
    chart: ["#146B5A", "#E0A64B", "#5B6172", "#9AC7B7", "#101418"],
  },
};

export const THEME_LIST: ThemeTokens[] = Object.values(THEMES);

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && value in THEMES;
}
