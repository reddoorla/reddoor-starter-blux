// @vitest-environment node
//
// SvelteKit 3 moved its configuration out of svelte.config.js and into the
// `sveltekit(...)` Vite plugin (reddoor-maintenance P1-45). These tests hold
// the three places that move can go wrong without a build failing:
//   - the config object never reaching the plugin (the CSP would just vanish);
//   - a svelte.config.js coming back beside it (kit 3 refuses to start);
//   - an environment variable read in src/ but not declared in src/env.ts,
//     which kit 3 turns into `undefined` with only a build warning.
// Node, not jsdom, for the same reason as csp-policy.test.ts: the config pulls
// in the adapter.
import { afterEach, describe, it, expect, vi } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfigFromFile, type Plugin, type PluginOption } from "vite";
import { SVELTE_EVENT_REPLAY_HASH } from "@reddoorla/maintenance/configs/svelte";
import { variables } from "../src/env.ts";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// The frozen layer is detected by listing src/lib/blux-frozen/frozen beside the
// config. The repo's copy holds only a .gitkeep, so that one listing is stubbed
// here rather than staging an .html on disk. Every other read passes through.
const frozen = vi.hoisted(() => ({ on: false }));
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  const readdirSync = ((path: Parameters<typeof actual.readdirSync>[0], ...rest: unknown[]) => {
    if (frozen.on && String(path).endsWith("blux-frozen/frozen")) return ["page.html"];
    return (actual.readdirSync as (...args: unknown[]) => unknown)(path, ...rest);
  }) as typeof actual.readdirSync;
  return { ...actual, readdirSync, default: { ...actual, readdirSync } };
});

async function flatten(option: PluginOption): Promise<Plugin[]> {
  const value = await option;
  if (!value) return [];
  if (Array.isArray(value)) return (await Promise.all(value.map(flatten))).flat();
  return [value as Plugin];
}

/** The options SvelteKit itself validated, read off its own plugin: what kit
 *  will actually use, not what a config file says. */
async function kitOptions(): Promise<Record<string, unknown>> {
  const loaded = await loadConfigFromFile(
    { command: "build", mode: "production" },
    join(repoRoot, "vite.config.ts"),
    repoRoot,
  );
  if (!loaded) throw new Error("vite.config.ts did not load");
  const plugins = await flatten(loaded.config.plugins ?? []);
  const setup = plugins.find((p) => p.name === "vite-plugin-sveltekit-setup");
  if (!setup) throw new Error("vite.config.ts does not register the sveltekit() plugin");
  return (setup.api as { options: Record<string, unknown> }).options;
}

describe("the SvelteKit config reaches the sveltekit() plugin", () => {
  it("has no svelte.config.js or svelte.config.ts, which kit 3 refuses to start beside", () => {
    expect(existsSync(join(repoRoot, "svelte.config.js"))).toBe(false);
    expect(existsSync(join(repoRoot, "svelte.config.ts"))).toBe(false);
  });

  it("hands kit the CSP baseline, with the event-replay allowance", async () => {
    const options = await kitOptions();
    const csp = options.csp as { mode: string; directives: Record<string, string[]> };
    expect(csp.mode).toBe("auto");
    expect(csp.directives["script-src"]).toContain(SVELTE_EVENT_REPLAY_HASH);
    expect(csp.directives["report-uri"]).toEqual(["/api/csp-report"]);
  });

  it("keeps `$lib` resolving: kit 3 no longer provides it", async () => {
    const options = await kitOptions();
    expect(options.alias).toMatchObject({ $lib: "src/lib", "$lib/*": "src/lib/*" });
  });

  it("hands kit the prerender policy (the placeholder-repo 404 rule)", async () => {
    const options = await kitOptions();
    const prerender = options.prerender as { handleHttpError: unknown; handleInvalidUrl: unknown };
    expect(typeof prerender.handleHttpError).toBe("function");
    expect(typeof prerender.handleInvalidUrl).toBe("function");
  });
});

/** Import sveltekit.config.js in a child Node under exactly these Netlify
 *  variables, so the parent's environment cannot leak into the control. */
function configUnder(env: Record<string, string>) {
  const child = { ...process.env };
  for (const name of ["URL", "DEPLOY_URL", "DEPLOY_PRIME_URL", "SITE_NAME", "CI", "NETLIFY"]) {
    delete child[name];
  }
  delete child.VITE_PRISMIC_ENVIRONMENT;
  const r = spawnSync(
    process.execPath,
    [
      "-e",
      `import("./sveltekit.config.js").then((m) => console.log(JSON.stringify({ origin: m.productionOrigin, paths: m.default.paths ?? null, csrf: m.default.csrf ?? null })))`,
    ],
    { cwd: repoRoot, env: { ...child, ...env }, encoding: "utf-8" },
  );
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout) as { origin: string | null; paths: unknown; csrf: unknown };
}

async function withNetlifyEnv<T>(run: () => Promise<T>): Promise<T> {
  const names = ["URL", "DEPLOY_URL", "DEPLOY_PRIME_URL", "SITE_NAME"] as const;
  const saved = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  Object.assign(process.env, {
    URL: "https://www.example.com",
    DEPLOY_URL: "https://6123abc--example-site.netlify.app",
    DEPLOY_PRIME_URL: "https://deploy-preview-4--example-site.netlify.app",
    SITE_NAME: "example-site",
  });
  try {
    return await run();
  } finally {
    for (const n of names) {
      if (saved[n] === undefined) delete process.env[n];
      else process.env[n] = saved[n];
    }
  }
}

// Kit 3's `paths.origin` is both the prerender origin and the only origin its
// CSRF check accepts a form POST from. Set on Netlify, the contact form
// answered 403 on a domain alias and on a custom domain attached after the
// last build (measured on a built server). So the production origin reaches
// canonical and og:url through vite.config.ts's `define` and $lib/seo instead,
// and kit keeps kit 2's per-host CSRF check.
describe("the origin a Netlify build bakes in", () => {
  it("is null locally (the control): kit keeps its prerender placeholder", () => {
    expect(configUnder({}).origin).toBeNull();
  });

  it("is the production URL's origin on Netlify", () => {
    expect(configUnder({ URL: "https://www.example.com/" }).origin).toBe("https://www.example.com");
  });

  it("ignores a URL that is not an http(s) origin rather than failing the build", () => {
    expect(configUnder({ URL: "not a url" }).origin).toBeNull();
  });

  it("never becomes kit's paths.origin or a CSRF list, so a form posts from any host it is served on", async () => {
    expect(configUnder({ URL: "https://www.example.com" })).toMatchObject({
      paths: null,
      csrf: null,
    });
    const options = await withNetlifyEnv(kitOptions);
    expect((options.paths as { origin?: string }).origin).toBeUndefined();
    expect((options.csrf as { trustedOrigins: string[] }).trustedOrigins).toEqual([]);
  });

  it("reaches the app through vite.config.ts's define", async () => {
    const loaded = await withNetlifyEnv(() =>
      loadConfigFromFile(
        { command: "build", mode: "production" },
        join(repoRoot, "vite.config.ts"),
        repoRoot,
      ),
    );
    expect(loaded?.config.define?.__REDDOOR_SITE_ORIGIN__).toBe(
      JSON.stringify("https://www.example.com"),
    );
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(svelte|ts|js)$/.test(entry) && !/\.(test|spec)\.ts$/.test(entry)) out.push(full);
  }
  return out;
}

// What a source file reads from "$app/env/<type>": through a namespace import
// (`env.NAME`, `env["NAME"]`, `const { NAME } = env`) or a named import. kit 3
// exports only the declared names, so any of these on an undeclared name is
// `undefined` at runtime with at most a build warning.
function envReads(source: string): { type: "public" | "private"; name: string }[] {
  const reads: { type: "public" | "private"; name: string }[] = [];
  const add = (type: string, name: string) =>
    reads.push({ type: type as "public" | "private", name });
  const namespaces = source.matchAll(
    /import\s+\*\s+as\s+(\w+)\s+from\s+["']\$app\/env\/(public|private)["']/g,
  );
  for (const [, binding, type] of namespaces) {
    for (const [, name] of source.matchAll(new RegExp(`\\b${binding}\\.([A-Z][A-Z0-9_]*)`, "g"))) {
      add(type, name);
    }
    for (const [, name] of source.matchAll(
      new RegExp(`\\b${binding}\\[\\s*["'\`]([A-Z][A-Z0-9_]*)["'\`]\\s*\\]`, "g"),
    )) {
      add(type, name);
    }
    for (const [, body] of source.matchAll(
      new RegExp(`\\{([^}]*)\\}\\s*=\\s*${binding}\\b`, "g"),
    )) {
      for (const [, name] of body.matchAll(/(?:^|,)\s*([A-Z][A-Z0-9_]*)\b/g)) add(type, name);
    }
  }
  const named = source.matchAll(
    /import\s*\{([^}]*)\}\s*from\s+["']\$app\/env\/(public|private)["']/g,
  );
  for (const [, body, type] of named) {
    for (const [, name] of body.matchAll(/(?:^|,)\s*([A-Z][A-Z0-9_]*)\b/g)) add(type, name);
  }
  return reads;
}

describe("environment variables (kit 3 exposes only what src/env.ts declares)", () => {
  const files = walk(join(repoRoot, "src"));

  it("finds the reads it is meant to check (the instrument's control)", () => {
    const names = files.flatMap((f) => envReads(readFileSync(f, "utf8")).map((r) => r.name));
    expect(names).toContain("FORMS_INGEST_URL");
    expect(names).toContain("PUBLIC_TURNSTILE_SITE_KEY");
  });

  it("sees every way a file can read one (the instrument's own control)", () => {
    const source = [
      'import * as env from "$app/env/private";',
      'import { NAMED_A, NAMED_B as b } from "$app/env/public";',
      "env.DOTTED;",
      'env["BRACKETED"];',
      "const { DESTRUCTURED, RENAMED: r } = env;",
    ].join("\n");
    expect(
      envReads(source)
        .map((read) => `${read.type}:${read.name}`)
        .sort(),
    ).toEqual(
      [
        "private:BRACKETED",
        "private:DESTRUCTURED",
        "private:DOTTED",
        "private:RENAMED",
        "public:NAMED_A",
        "public:NAMED_B",
      ].sort(),
    );
  });

  it("declares every variable src/ reads, as public exactly when it is read from $app/env/public", () => {
    const declared = variables as Record<string, { public?: boolean }>;
    const missing = files.flatMap((file) =>
      envReads(readFileSync(file, "utf8"))
        .filter(
          ({ type, name }) =>
            !(name in declared) || !!declared[name].public !== (type === "public"),
        )
        .map(({ type, name }) => `${relative(repoRoot, file)}: ${name} from $app/env/${type}`),
    );
    expect(missing).toEqual([]);
  });

  it("imports nothing from $app/stores, whose stores throw app_stores_removed in kit 3", () => {
    const stores = files.filter((file) =>
      /(?:from|import\s*\()\s*["']\$app\/stores["']/.test(readFileSync(file, "utf8")),
    );
    expect(stores.map((f) => relative(repoRoot, f))).toEqual([]);
  });

  it("reads none through $env/*, whose `env` object is now only a view of the declared list", () => {
    const legacy = files.filter((file) =>
      /(?:from|import\s*\()\s*["']\$env\//.test(readFileSync(file, "utf8")),
    );
    expect(legacy.map((f) => relative(repoRoot, f))).toEqual([]);
  });
});

// The four setups the blux-only branches of sveltekit.config.js depend on. The
// Prismic repository is set to a real name: on the placeholder every 404 is
// already tolerated, which would hide the native assertions.
type Setup = { name: string; frozenSite: boolean; mapsKey: boolean };
const setups: Setup[] = [
  { name: "plain", frozenSite: false, mapsKey: false },
  { name: "Maps key", frozenSite: false, mapsKey: true },
  { name: "frozen artifact", frozenSite: true, mapsKey: false },
  { name: "both", frozenSite: true, mapsKey: true },
];

type HttpErrorArgs = { path: string; status: number; message: string; referrer?: string };
type MissingIdArgs = { referrers: string[]; message: string };
type SiteConfig = {
  prerender: {
    handleHttpError: (args: HttpErrorArgs) => void;
    handleMissingId: "warn" | ((args: MissingIdArgs) => void);
  };
  csp: { directives: Record<string, readonly string[] | undefined> };
};

const MAPS_HOSTS = [
  "https://*.ggpht.com",
  "https://*.google.com",
  "https://*.googleapis.com",
  "https://*.googleusercontent.com",
  "https://*.gstatic.com",
];
const MAPS_SOURCES = {
  "script-src": ["blob:", ...MAPS_HOSTS],
  "worker-src": ["blob:", "self"],
  "img-src": MAPS_HOSTS,
  "frame-src": ["https://*.google.com"],
  "connect-src": [
    "blob:",
    "data:",
    "https://*.google.com",
    "https://*.googleapis.com",
    "https://*.gstatic.com",
  ],
};

async function loadSiteConfig({ frozenSite, mapsKey }: Setup): Promise<SiteConfig> {
  frozen.on = frozenSite;
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", mapsKey ? "test-key" : "");
  vi.stubEnv("VITE_PRISMIC_ENVIRONMENT", "example-site");
  vi.resetModules();
  const { default: config } = await import("../sveltekit.config.js");
  return config as unknown as SiteConfig;
}

describe("sveltekit.config.js's blux-only branches", () => {
  afterEach(() => {
    frozen.on = false;
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  for (const setup of setups) {
    describe(`under ${setup.name}`, () => {
      it(`handleHttpError ${setup.frozenSite ? "tolerates" : "throws on"} a /cdn-cgi/ 404`, async () => {
        const { prerender } = await loadSiteConfig(setup);
        const run = () =>
          prerender.handleHttpError({
            path: "/cdn-cgi/l/email-protection",
            status: 404,
            message: "not found",
            referrer: "/about",
          });
        if (setup.frozenSite) expect(run).not.toThrow();
        else expect(run).toThrow(/404 \/cdn-cgi\//);
      });

      it("handleHttpError still throws on any other failure", async () => {
        const { prerender } = await loadSiteConfig(setup);
        expect(() =>
          prerender.handleHttpError({ path: "/gone", status: 404, message: "nf" }),
        ).toThrow(/404 \/gone/);
        // A /cdn-cgi/ path is excused only for being absent.
        expect(() =>
          prerender.handleHttpError({ path: "/cdn-cgi/l/x", status: 500, message: "boom" }),
        ).toThrow(/500 \/cdn-cgi/);
      });

      if (setup.frozenSite) {
        it("handleMissingId is 'warn'", async () => {
          const { prerender } = await loadSiteConfig(setup);
          expect(prerender.handleMissingId).toBe("warn");
        });
      } else {
        it("handleMissingId tolerates a missing id only when every referrer is /dev/", async () => {
          const { prerender } = await loadSiteConfig(setup);
          const handle = prerender.handleMissingId as (args: MissingIdArgs) => void;
          expect(() =>
            handle({ referrers: ["/dev/catalog", "/dev/gate"], message: "#n" }),
          ).not.toThrow();
          expect(() => handle({ referrers: ["/dev/gate", "/about"], message: "#n" })).toThrow("#n");
        });
      }

      const mapsOn = setup.frozenSite || setup.mapsKey;
      it(
        mapsOn ? "admits what Google Maps needs, and only that" : "admits no Maps source",
        async () => {
          const plain = (await loadSiteConfig(setups[0])).csp.directives;
          const { directives } = (await loadSiteConfig(setup)).csp;
          const added = Object.fromEntries(
            Object.entries(directives)
              .map(([name, list]) => [name, list!.filter((s) => !plain[name]?.includes(s)).sort()])
              .filter(([, list]) => list.length > 0),
          );
          expect(added).toEqual(mapsOn ? MAPS_SOURCES : {});
          expect(Object.values(plain).flat()).not.toContain("https://*.googleapis.com");
        },
      );
    });
  }
});
