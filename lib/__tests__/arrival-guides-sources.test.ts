import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { arrivalCities } from "../arrival-guides";

it("uses terminal-specific airport sources instead of the superseded Shanghai overview", () => {
  const shanghai = arrivalCities.find(city => city.slug === "shanghai");
  expect(shanghai?.airports.map(a => [a.code, a.source])).toEqual([
    ["PVG", "https://www.shairport.com/enpd/dimianjiaotong/index.html"],
    ["SHA", "https://www.shairport.com/enhq/gdjt/index.html"],
  ]);
});
it("gives readers a fare lookup and keeps the paper metro ticket distinct from Airport Link", () => {
  const page = readFileSync("app/china-arrival-guide/[city]/page.tsx", "utf8");
  expect(page).toContain("https://www.shairport.com/pudong/czc/");
  expect(page).not.toContain("/enpd/czc/index.html");
  expect(page).toContain("Tap the language icon and select your starting and destination stations");
  expect(page).toContain("Keep and rescan your paper QR metro ticket");
  expect(page).toContain("buy a separate Airport Link ticket");
});
