import { expect, it } from "vitest";
import {
  applyPatches,
  convertPatchesToStandard as convert,
  produceWithPatches,
} from "../..";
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
    const result = produce([1] as (number | undefined)[], (draft) => {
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

// undo with both the internal and the standard (JSON) inverse patches
function undoBoth<T>(state: T, producer: (draft: any) => void) {
  const [result, , inverse] = produceWithPatches(state, producer);
  return [
    applyPatches(result, inverse),
    applyPatches(result, convert(inverse)),
  ] as unknown[];
}

runMultiple("inverse patches restore the previous state exactly", () => {
  it("restores the length after a sparse write past the end of an array", async () => {
    for (const undone of undoBoth([1], (d) => {
      d[2] = 5;
    })) {
      expect(undone).toEqual([1]);
      expect((undone as number[]).length).toBe(1);
    }
  });
  it("restores the length after several writes past the end of an array", async () => {
    for (const undone of undoBoth([1], (d) => {
      d[3] = 5;
      d[5] = 6;
      d[1] = 7;
    })) {
      expect(undone).toEqual([1]);
      expect((undone as number[]).length).toBe(1);
    }
  });
  it("keeps holes inside the array when undoing", async () => {
    // eslint-disable-next-line no-sparse-arrays
    for (const undone of undoBoth([1, , 3], (d) => {
      d[1] = 2;
    })) {
      expect((undone as number[]).length).toBe(3);
      expect(1 in (undone as number[])).toBe(false);
    }
  });
  it("removes non index keys set on an array when undoing", async () => {
    for (const undone of undoBoth([1], (d) => {
      d["1.5"] = 2;
      d.foo = 3;
    })) {
      expect(Object.keys(undone as object)).toEqual(["0"]);
      expect((undone as number[]).length).toBe(1);
    }
  });
  it("restores an existing object key whose value was undefined", async () => {
    for (const undone of undoBoth({ a: undefined } as { a?: number }, (d) => {
      d.a = 5;
    })) {
      expect("a" in (undone as object)).toBe(true);
      expect((undone as { a?: number }).a).toBe(undefined);
    }
  });
  it("restores an existing array index whose value was undefined", async () => {
    for (const undone of undoBoth([undefined, 1] as (number | undefined)[], (d) => {
      d[0] = 5;
    })) {
      expect(0 in (undone as unknown[])).toBe(true);
      expect((undone as unknown[])[0]).toBe(undefined);
    }
  });
  it("restores an existing map key whose value was undefined", async () => {
    for (const undone of undoBoth(new Map([["k", undefined as number | undefined]]), (d) => {
      d.set("k", 5);
    })) {
      expect((undone as Map<string, unknown>).has("k")).toBe(true);
      expect((undone as Map<string, unknown>).get("k")).toBe(undefined);
    }
  });
});
