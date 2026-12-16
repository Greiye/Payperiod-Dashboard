// Uses src/data/local.js when it exists (your real, gitignored data),
// otherwise the synthetic sample set that ships with the repo.
import * as sample from "./sample.js";

const local = import.meta.glob("./local.js", { eager: true })["./local.js"];
const data = local ?? sample;

export const TXNS = data.TXNS;
export const PERIODS_META = data.PERIODS_META;
export const ALL_CATS = data.ALL_CATS;
export const IS_SAMPLE = !local;
