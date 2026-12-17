/** The site each level is staged on. Scenery builds one dressing set per theme. */
export type SiteTheme =
  | "yard"
  | "warehouse"
  | "steel"
  | "tower"
  | "downtown"
  | "port"
  | "harbor"
  | "residential"
  | "windFarm"
  | "solarField"
  | "railyard";

export const SITE_THEME_LABEL: Record<SiteTheme, string> = {
  yard: "YARD",
  warehouse: "WAREHOUSE",
  steel: "STEEL YARD",
  tower: "HIGH-RISE",
  downtown: "DOWNTOWN",
  port: "DOCKS",
  harbor: "HARBOR",
  residential: "BACKYARD",
  windFarm: "WIND FARM",
  solarField: "SOLAR FIELD",
  railyard: "RAIL YARD",
};
