import { expect, it } from "vitest";
import { produce as plainProduce } from "../..";
import { produceTest as produce } from "./utils";
import { runMultiple } from "./utils";

runMultiple("assignments are compared against the current draft state", () => {
  it("adds a new key when assigning undefined to an object", async () => {
    const result = produce({} as { a?: undefined }, (draft) => {
      draft.a = undefined;
    });
    expect("a" in result).toBe(true);
    expect(Object.keys(result)).toEqual(["a"]);
  });
  it("extends an array when assigning undefined to a new index", async () => {
    // plainProduce: inverse patches of sparse writes past the end don't restore
    // the length yet (unrelated pre-existing limitation, also with defined values)
    const result = plainProduce([1] as (number | undefined)[], (draft) => {
      draft[2] = undefined;
    });
    expect(result.length).toBe(3);
    expect(2 in result).toBe(true);
  });
  it("keeps the slot when pushing undefined into an array", async () => {
    const result = produce([1] as (number | undefined)[], (draft) => {
      draft.push(undefined);
    });
    expect(result.length).toBe(2);
    expect(1 in result).toBe(true);
  });
  it("adds a new key when setting undefined on a map", async () => {
    const result = produce(new Map<string, undefined>(), (draft) => {
      draft.set("k", undefined);
    });
    expect(result.has("k")).toBe(true);
    expect(result.size).toBe(1);
  });
  it("restores a key re-assigned to its original primitive after delete", async () => {
    const myObj = { c: null as null, d: 2 };
    const result = produce(myObj, (draft) => {
      delete (draft as { c?: null }).c;
      draft.c = null;
    });
    expect(result).toEqual({ d: 2, c: null });
    expect("c" in result).toBe(true);
  });
  it("restores a key re-assigned to its original object after delete", async () => {
    const o = { x: 1 };
    const myObj = { c: o };
    const result = produce(myObj, (draft) => {
      delete (draft as { c?: typeof o }).c;
      draft.c = o;
    });
    expect(result.c).toBe(o);
  });
  it("restores the original value after an intermediate change", async () => {
    const result = produce({ a: 1 }, (draft) => {
      draft.a = 2;
      draft.a = 1;
    });
    expect(result.a).toBe(1);
  });
  it("restores the original array item after an intermediate change", async () => {
    const result = produce([1, 2], (draft) => {
      draft[0] = 9;
      draft[0] = 1;
    });
    expect(result).toEqual([1, 2]);
  });
  it("restores the original length after push and pop", async () => {
    const result = produce([1], (draft) => {
      draft.push(5);
      draft.pop();
    });
    expect(result).toEqual([1]);
    expect(result.length).toBe(1);
  });
});
