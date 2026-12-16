import type { SetReport } from "./sim.ts";

export type ResultState = {
  shiftId: string;
  elapsed: number;
  report: SetReport;
  newBest: boolean;
};
