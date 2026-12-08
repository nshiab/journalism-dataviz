import { stripVTControlCharacters } from "node:util";
import { expect, test, vi } from "vite-plus/test";
import { logDotChart, logLineChart } from "../../src/index.ts";

for (const chart of [logDotChart, logLineChart]) {
  test(`${chart.name} preserves numeric categories and Date formatting with fixed scales`, () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const data = [
      { date: new Date("2024-01-01"), value: 10, category: 1 },
      { date: new Date("2024-01-02"), value: 20, category: 1 },
      { date: new Date("2024-01-02"), value: 15, category: 2 },
      { date: new Date("2024-01-03"), value: 25, category: 2 },
    ];
    const original = structuredClone(data);
    const labels: string[] = [];
    try {
      chart(data, "date", "value", {
        smallMultiples: "category",
        fixedScales: true,
        formatX: (date) => {
          const label = date.toISOString().slice(0, 10);
          labels.push(label);
          date.setFullYear(2000);
          return label;
        },
      });
      expect(data).toEqual(original);
      expect(labels).toEqual(["2024-01-01", "2024-01-03", "2024-01-01", "2024-01-03"]);
      const output = log.mock.calls.flat().join("\n");
      expect(stripVTControlCharacters(output)).toContain("2024-01-01");
      expect(stripVTControlCharacters(output)).toContain("2024-01-03");
      expect(output).toContain("\u001b[2m1\u001b[0m");
      expect(output).toContain("\u001b[2m2\u001b[0m");
    } finally {
      log.mockRestore();
    }
  });
}

test("logDotChart reads each category once and keeps panels in first-seen order", () => {
  let categoryReads = 0;
  const data = [3, NaN, 2, 3].map((category, x) => ({
    x,
    y: x,
    get category() {
      categoryReads++;
      return category;
    },
  }));

  const output = captureChart(() => {
    logDotChart(data, "x", "y", {
      smallMultiples: "category",
      smallMultiplesPerRow: 1,
      fixedScales: true,
      width: 30,
      height: 3,
    });
  });

  const panels = output.trim().split("\n\n");
  expect(panels).toHaveLength(3);
  expect(panels[0]).toMatch(/^3 /);
  expect(panels[1]).not.toContain("•");
  expect(panels[2]).toMatch(/^2 /);
  expect(panels[2]).toContain("•");
  expect(categoryReads).toBe(data.length);
});

test.each([
  {
    name: "multiple points in the same column",
    values: [0, 9, 0, 9, 0, 9, 0],
    width: 5,
    lines: [" ┌────┐", "9│┌┐  │", " │││┌─│", " ││││ │", "0│┘└┘ │", " └────┘", "  0   6"],
  },
  {
    name: "empty columns",
    values: [1, 0],
    width: 6,
    lines: [" ┌─────┐", "1│────┐│", " │    ││", " │    ││", "0│    └│", " └─────┘", "  0    1"],
  },
  {
    name: "a single point",
    values: [1],
    width: 5,
    lines: [" ┌────┐", "1│    │", " │    │", " │    │", "1│    │", " └────┘", "  0   0"],
  },
])("logLineChart preserves the line with $name", ({ values, width, lines }) => {
  const data = values.map((y, x) => ({ x, y }));
  const output = captureChart(() => logLineChart(data, "x", "y", { width, height: 4 }));
  expect(output).toBe(lines.join("\n"));
});

function captureChart(render: () => void): string {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    render();
    return stripVTControlCharacters(log.mock.lastCall?.join(" ") ?? "");
  } finally {
    log.mockRestore();
  }
}
