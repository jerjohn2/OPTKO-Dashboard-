/**
 * Run with TZ=America/Los_Angeles so a UTC date-only parse would land on the previous day.
 * `npm test` sets that timezone before starting Node.
 */
import { parseLocalDate } from "../client/src/lib/dates.ts";

const local = parseLocalDate("2026-07-04");
if (
  local === null ||
  local.getFullYear() !== 2026 ||
  local.getMonth() !== 6 ||
  local.getDate() !== 4 ||
  local.getHours() !== 0
) {
  console.error("parseLocalDate did not keep 2026-07-04 as a local calendar day.");
  process.exit(1);
}

const parsedAsUtc = new Date("2026-07-04");
if (parsedAsUtc.getDate() === 4 && parsedAsUtc.getHours() === 0) {
  console.error("America/Los_Angeles did not shift a UTC date-only parse. Start Node with TZ=America/Los_Angeles.");
  process.exit(2);
}

console.log("local date check ok");
