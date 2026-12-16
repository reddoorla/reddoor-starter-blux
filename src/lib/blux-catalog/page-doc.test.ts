import { describe, expect, it } from "vitest";
import { NotFoundError, ParsingError, RepositoryNotFoundError } from "@prismicio/client";
import type { PageDocument } from "../../../prismicio-types";
import {
  getAllPageDocs,
  getPageDoc,
  isMissingDoc,
  PAGE_DOC_TYPES,
  pageMeta,
  toPrerenderEntries,
} from "./page-doc";

/** A getByUID mock backed by a {type -> {uid -> doc}} table: throws (like the
 * real client) when the type has no such uid. getAllByType returns the type's
 * docs, or [] when the type has none — the real client's behaviour for a
 * document-type value with zero matches. */
function uidClient(table: Record<string, Record<string, unknown>>) {
  const calls: string[] = [];
  return {
    calls,
    client: {
      getByUID(type: string, uid: string) {
        calls.push(`${type}:${uid}`);
        const doc = table[type]?.[uid];
        if (doc === undefined) {
          return Promise.reject(
            new NotFoundError("No documents were returned", "https://x", undefined),
          );
        }
        return Promise.resolve(doc);
      },
      getAllByType(type: string) {
        return Promise.resolve(Object.values(table[type] ?? {}));
      },
    },
  };
}

describe("PAGE_DOC_TYPES", () => {
  it("queries native `page` before the Blux `catalog_page`", () => {
    expect(PAGE_DOC_TYPES).toEqual(["page", "catalog_page"]);
  });
});

describe("getPageDoc", () => {
  it("returns the native `page` doc and never queries catalog_page when it exists", async () => {
    const { client, calls } = uidClient({
      page: { home: { uid: "home", data: { slices: [{ n: 1 }] } } },
    });
    const doc = await getPageDoc(client, "home");
    expect(doc).toEqual({ uid: "home", data: { slices: [{ n: 1 }] } });
    expect(calls).toEqual(["page:home"]); // catalog_page never touched
  });

  it("falls back to catalog_page when the native page type has no such uid", async () => {
    const { client, calls } = uidClient({
      catalog_page: { about: { uid: "about", data: { slices: [] } } },
    });
    const doc = await getPageDoc(client, "about");
    expect(doc?.uid).toBe("about");
    expect(calls).toEqual(["page:about", "catalog_page:about"]); // order: page first
  });

  it("attempts EVERY page type before answering null (loader turns this into a 404)", async () => {
    const { client, calls } = uidClient({});
    await expect(getPageDoc(client, "ghost")).resolves.toBeNull();
    // Both types probed — a mutation that stopped after `page` would fail here.
    expect(calls).toEqual(["page:ghost", "catalog_page:ghost"]);
  });

  it("reads a never-published `page` type as a miss and tries catalog_page", async () => {
    const calls: string[] = [];
    const client = {
      getByUID(type: string, uid: string) {
        calls.push(type);
        if (type === "page") return Promise.reject(unpublished("page", uid));
        return Promise.resolve({ uid, data: { slices: [] } });
      },
      getAllByType: () => Promise.resolve([]),
    };
    await expect(getPageDoc(client, "about")).resolves.toMatchObject({ uid: "about" });
    expect(calls).toEqual(["page", "catalog_page"]);
  });

  it("rejects on an outage at once, so it is never read as a 404", async () => {
    const calls: string[] = [];
    const boom = new Error("ECONNRESET");
    const client = {
      getByUID(type: string) {
        calls.push(type);
        return Promise.reject(boom);
      },
      getAllByType: () => Promise.resolve([]),
    };
    await expect(getPageDoc(client, "about")).rejects.toBe(boom);
    expect(calls).toEqual(["page"]);
  });

  it("answers null for a uid no Prismic query can carry, without querying", async () => {
    // `\` is not escaped by the client: `foo\` broke the query with
    // ParsingError "']' expected" (measured 2026-12-16), which is not a miss.
    const { client, calls } = uidClient({});
    for (const uid of ["foo\\", '\\"', "a\nb"]) {
      await expect(getPageDoc(client, uid)).resolves.toBeNull();
    }
    expect(calls).toEqual([]);
  });

  it("rejects on an outage on catalog_page after a `page` miss", async () => {
    const boom = new Error("Prismic 503");
    const client = {
      getByUID(type: string, uid: string) {
        if (type === "page") return Promise.reject(unpublished("page", uid));
        return Promise.reject(boom);
      },
      getAllByType: () => Promise.resolve([]),
    };
    await expect(getPageDoc(client, "about")).rejects.toBe(boom);
  });
});

// Prismic's own wording, measured against the-pointe-burbank (no `page` or
// `catalog_page` documents published), 2026-12-16.
function unpublished(type: string, uid: string) {
  return new ParsingError(
    `[function at(..)] unexpected field 'my.${type}.uid' on line:1 col:6 in query '[[at(my.${type}.uid, "${uid}")]]'`,
    "https://x",
    undefined,
  );
}

describe("isMissingDoc", () => {
  it("is a miss for no such document", () => {
    expect(
      isMissingDoc(new NotFoundError("No documents were returned", "x", undefined), "page"),
    ).toBe(true);
  });

  it("is a miss for a query on that type before its first publish", () => {
    expect(isMissingDoc(unpublished("catalog_page", "about"), "catalog_page")).toBe(true);
  });

  it("is not a miss for a wrong repository name", () => {
    const wrongRepo = new RepositoryNotFoundError("Prismic repository not found", "x", undefined);
    expect(isMissingDoc(wrongRepo, "page")).toBe(false);
  });

  it("is not a miss for any other parse error, nor one on another type's field", () => {
    const other = new ParsingError("unexpected field 'my.page.titel'", "x", undefined);
    expect(isMissingDoc(other, "page")).toBe(false);
    expect(isMissingDoc(unpublished("page", "about"), "catalog_page")).toBe(false);
  });

  it("is not a miss for an outage", () => {
    expect(isMissingDoc(new Error("ECONNRESET"), "page")).toBe(false);
  });
});

describe("getAllPageDocs", () => {
  it("concatenates docs across every page type (page + catalog_page)", async () => {
    const { client } = uidClient({
      page: { home: { uid: "home", data: { slices: [] } } },
      catalog_page: {
        about: { uid: "about", data: { slices: [] } },
        contact: { uid: "contact", data: { slices: [] } },
      },
    });
    const docs = await getAllPageDocs(client);
    expect(docs.map((d) => d.uid)).toEqual(["home", "about", "contact"]);
  });

  it("returns only the populated type's docs — a repo with no catalog_page docs yields the page docs (empty list, not a throw)", async () => {
    const { client } = uidClient({
      page: {
        home: { uid: "home", data: { slices: [] } },
        about: { uid: "about", data: { slices: [] } },
      },
    });
    const docs = await getAllPageDocs(client);
    expect(docs.map((d) => d.uid)).toEqual(["home", "about"]);
  });

  it("propagates a genuine query failure (fail-loud build, no silent swallow)", async () => {
    // A transient/real getAllByType error must reject — NOT be caught and
    // turned into [], which would ship a prerender missing every /[uid] page.
    const failingClient = {
      getByUID: () => Promise.reject(new Error("unused")),
      getAllByType(type: string) {
        if (type === "page") return Promise.reject(new Error("Prismic 403"));
        return Promise.resolve([]);
      },
    };
    await expect(getAllPageDocs(failingClient)).rejects.toThrow("Prismic 403");
  });

  it("returns an empty list when no page docs exist anywhere", async () => {
    const { client } = uidClient({});
    expect(await getAllPageDocs(client)).toEqual([]);
  });
});

describe("toPrerenderEntries", () => {
  it("emits one entry per doc, excluding home (which renders at the root route)", () => {
    const docs = [{ uid: "home" }, { uid: "about" }, { uid: "contact" }] as PageDocument[];
    expect(toPrerenderEntries(docs)).toEqual([{ uid: "about" }, { uid: "contact" }]);
  });

  it("never emits {uid:'home'} — that would prerender /home as a 308 dup of /", () => {
    const docs = [{ uid: "home" }] as PageDocument[];
    expect(toPrerenderEntries(docs)).toEqual([]);
  });
});

describe("pageMeta", () => {
  it("reads the SEO tab undefined-safely for a catalog_page doc that has none", () => {
    // catalog_page = `page` MINUS the SEO tab: title present (Main tab), all
    // meta_* fields absent. A `.url`/`.alt` read that wasn't optional-chained
    // would throw here — this pins the change's core invariant (invariant 3).
    const catalogDoc = {
      uid: "home",
      data: {
        title: [{ type: "heading1", text: "The Pointe", spans: [] }],
        slices: [],
      },
    } as unknown as PageDocument;

    expect(pageMeta(catalogDoc)).toEqual({
      title: "The Pointe",
      meta_description: undefined,
      meta_title: undefined,
      meta_image: undefined,
      meta_image_alt: undefined,
    });
  });

  it("passes native `page` SEO fields through", () => {
    const pageDoc = {
      uid: "home",
      data: {
        title: [{ type: "heading1", text: "Home", spans: [] }],
        slices: [],
        meta_title: "Meta Home",
        meta_description: "A description",
        meta_image: { url: "https://img.example/og.png", alt: "OG alt" },
      },
    } as unknown as PageDocument;

    expect(pageMeta(pageDoc)).toEqual({
      title: "Home",
      meta_description: "A description",
      meta_title: "Meta Home",
      meta_image: "https://img.example/og.png",
      meta_image_alt: "OG alt",
    });
  });
});
