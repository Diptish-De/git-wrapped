import { describe, expect, it } from "vitest";
import { LRU } from "./cache";

describe("LRU", () => {
  it("expires entries after their TTL", () => {
    let now = 0;
    const c = new LRU<string>(10, () => now);
    c.set("a", "x", 1000);
    expect(c.get("a")).toBe("x");
    now = 1000;
    expect(c.get("a")).toBeUndefined();
  });

  it("evicts the least recently used entry", () => {
    const c = new LRU<number>(2);
    c.set("a", 1, 1e9);
    c.set("b", 2, 1e9);
    c.get("a"); // a is now fresher than b
    c.set("c", 3, 1e9);
    expect(c.get("b")).toBeUndefined();
    expect(c.get("a")).toBe(1);
    expect(c.get("c")).toBe(3);
  });
});
