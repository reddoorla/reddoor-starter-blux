import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError } from "@prismicio/client";

// The loader's own contract: a miss is a 404, anything else propagates (an
// outage is a 5xx, not "Page not found"), and the placeholder repo answers
// 404 without asking Prismic. The client is a stub; the miss rules
// themselves are tested in $lib/blux-catalog/page-doc.test.ts.
const prismic = vi.hoisted(() => ({
  isPlaceholderRepo: false,
  getByUID: vi.fn(),
}));
vi.mock("$lib/prismicio", () => ({
  get isPlaceholderRepo() {
    return prismic.isPlaceholderRepo;
  },
  isFrozenSite: false,
  createClient: () => ({
    getByUID: prismic.getByUID,
    getAllByType: async () => [],
  }),
}));

const { load } = await import("./+page.server");

const run = (uid: string) =>
  load({ params: { uid }, fetch, cookies: {} } as unknown as Parameters<typeof load>[0]);

const miss = () => new NotFoundError("No documents were returned", "https://x", undefined);

describe("[uid] load", () => {
  beforeEach(() => {
    prismic.isPlaceholderRepo = false;
    prismic.getByUID.mockReset();
  });

  it("renders a page that exists", async () => {
    prismic.getByUID.mockResolvedValue({ uid: "about", data: { title: [], slices: [] } });
    await expect(run("about")).resolves.toMatchObject({ page: { uid: "about" } });
  });

  it("answers 404 when no page type has the uid", async () => {
    prismic.getByUID.mockRejectedValue(miss());
    await expect(run("ghost")).rejects.toMatchObject({ status: 404 });
  });

  it("lets an outage through instead of answering 404", async () => {
    const boom = new Error("ECONNRESET");
    prismic.getByUID.mockRejectedValue(boom);
    await expect(run("about")).rejects.toBe(boom);
  });

  it("answers 404 for a uid with a backslash without asking Prismic", async () => {
    await expect(run("foo\\")).rejects.toMatchObject({ status: 404 });
    expect(prismic.getByUID).not.toHaveBeenCalled();
  });

  it("answers 404 on the placeholder repo without asking Prismic", async () => {
    prismic.isPlaceholderRepo = true;
    await expect(run("about")).rejects.toMatchObject({ status: 404 });
    expect(prismic.getByUID).not.toHaveBeenCalled();
  });
});
