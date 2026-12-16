import { describe, it, expect } from "vitest";
import { NotFoundError, ParsingError } from "@prismicio/client";
import { getFrozenPageDoc, FROZEN_PAGE_TYPE } from "./frozen-page-doc";

describe("getFrozenPageDoc", () => {
  it("returns the frozen_page doc queried by type + uid", async () => {
    const doc = { uid: "home", data: { title: "T", slots: [] } };
    let sawType = "";
    let sawUid = "";
    const client = {
      getByUID: async (type: string, uid: string) => {
        sawType = type;
        sawUid = uid;
        return doc;
      },
    };
    expect(await getFrozenPageDoc(client, "home")).toBe(doc);
    expect(sawType).toBe(FROZEN_PAGE_TYPE);
    expect(sawUid).toBe("home");
  });

  it("returns null when the doc is absent", async () => {
    const client = {
      getByUID: async () => {
        throw new NotFoundError("No documents were returned", "https://x", undefined);
      },
    };
    expect(await getFrozenPageDoc(client, "home")).toBeNull();
  });

  it("returns null when no frozen_page was ever published", async () => {
    const client = {
      getByUID: async () => {
        throw new ParsingError(
          "[function at(..)] unexpected field 'my.frozen_page.uid' on line:1 col:6",
          "https://x",
          undefined,
        );
      },
    };
    expect(await getFrozenPageDoc(client, "home")).toBeNull();
  });

  it("rejects on an outage instead of reading it as no frozen page", async () => {
    const boom = new Error("ECONNRESET");
    const client = {
      getByUID: async () => {
        throw boom;
      },
    };
    await expect(getFrozenPageDoc(client, "home")).rejects.toBe(boom);
  });
});
