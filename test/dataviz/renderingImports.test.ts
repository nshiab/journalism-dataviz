import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vite-plus/test";
import { getDataDW, logBarChart, saveChart } from "../../src/index.ts";

const loaded = vi.hoisted(() => new Set<string>());
vi.mock(import("@napi-rs/canvas"), (original) => {
  loaded.add("canvas");
  return original();
});
vi.mock(import("linkedom"), (original) => {
  loaded.add("linkedom");
  return original();
});
vi.mock(import("@resvg/resvg-js"), (original) => {
  loaded.add("resvg");
  return original();
});

test("loads rendering libraries on the first save and resvg on the first PNG", async () => {
  const directory = await mkdtemp(join(tmpdir(), "rendering-imports-"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubEnv("DATAWRAPPER_KEY", "test-token");
  vi.stubGlobal("fetch", async () => new Response("value\n1"));
  try {
    logBarChart([{ name: "A", value: 1 }], "name", "value");
    await getDataDW("chart");
    expect(loaded.size).toBe(0);

    const chart = () => document.createElementNS("http://www.w3.org/2000/svg", "svg");
    await saveChart([], chart, join(directory, "chart.svg"));
    expect(loaded).toEqual(new Set(["canvas", "linkedom"]));

    await saveChart([], chart, join(directory, "chart.png"));
    expect(loaded.has("resvg")).toBe(true);
  } finally {
    log.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});
