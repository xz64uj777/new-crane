import type { CamView } from "../game/world.ts";

export const CAMERA_OPTIONS: { id: CamView; label: string }[] = [
  { id: "chase", label: "Chase" },
  { id: "wide", label: "Wide" },
  { id: "hook", label: "Hook" },
  { id: "high", label: "Site" },
];

export function cameraLabel(view: CamView): string {
  return CAMERA_OPTIONS.find((option) => option.id === view)?.label ?? "Chase";
}
