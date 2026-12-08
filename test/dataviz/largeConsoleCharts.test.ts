import { stripVTControlCharacters } from "node:util";
import { expect, test, vi } from "vite-plus/test";
import { logBarChart, logDotChart, logLineChart } from "../../src/index.ts";

const rowCount = 200_000;

for (const chart of [logDotChart, logLineChart]) {
  test(`${chart.name} renders large datasets with the full x-axis range`, () => {
    const data = Array.from({ length: rowCount }, (_, index) => ({ x: index, value: index % 100 }));
    const output = captureChart(() => chart(data, "x", "value"));
    const axis = stripVTControlCharacters(output).trimEnd().split("\n").at(-1);
    expect(axis?.trim()).toMatch(/^0 +199999$/);
  });
}

for (const fixedScales of [false, true]) {
  test(`logLineChart renders large Date panels with fixed scales ${fixedScales}`, () => {
    const start = Date.UTC(2024, 0, 1);
    const data = Array.from({ length: rowCount }, (_, index) => ({
      date: new Date(start + index * 1000),
      value: index % 100,
      panel: "large panel",
    }));
    data.push({ date: new Date("2024-01-04"), value: 10, panel: "small panel" });
    const output = captureChart(() => {
      logLineChart(data, "date", "value", { smallMultiples: "panel", fixedScales });
    });
    const chart = stripVTControlCharacters(output);
    expect(chart).toContain("large panel");
    expect(chart).toContain("small panel");
    expect(chart.match(/\b2024-01-01\b/g)).toHaveLength(fixedScales ? 2 : 1);
    expect(chart.includes("2024-01-03")).toBe(!fixedScales);
    expect(chart.match(/\b2024-01-04\b/g)).toHaveLength(2);
  });
}

test("logBarChart renders the first and last bars of a large dataset", () => {
  const data = Array.from({ length: rowCount }, (_, index) => ({
    label: `bar-${index}`,
    value: (index % 100) + 1,
  }));
  const bars = captureChart(() => {
    logBarChart(data, "label", "value", { compact: true, width: 1 });
  });
  expect(bars).toContain("bar-0\x1b");
  expect(bars).toContain("bar-199999\x1b");
});

function captureChart(render: () => void): string {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    render();
    const output: unknown = log.mock.lastCall?.[0];
    if (typeof output !== "string") throw new Error("Expected a rendered chart");
    return output;
  } finally {
    log.mockRestore();
  }
}
