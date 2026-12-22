import { expect, test } from "bun:test";
import { plainUrl, readmeName, readmeSite, repoFrom, slugify, title } from "@/lib/product-folder";

const config = (url: string) => `[core]\n\tbare = false\n[remote "upstream"]\n\turl = https://x.test/no\n[remote "origin"]\n\turl = ${url}\n\tfetch = +refs\n[branch "main"]\n`;

test("repo comes from the origin remote, without tokens", () => {
  expect(repoFrom(config("git@github.com:me/app.git"), "other/repo")).toBe("https://github.com/me/app");
  expect(repoFrom(config("https://user:ghp_secret@github.com/me/app.git"), null)).toBe("https://github.com/me/app");
  expect(repoFrom(config("ssh://git@github.com:22/me/app.git"), null)).toBe("https://github.com/me/app");
  expect(repoFrom("", { url: "git+https://github.com/me/app.git" })).toBe("https://github.com/me/app");
  expect(repoFrom("", "github:me/app")).toBe("https://github.com/me/app");
  expect(repoFrom("", 4)).toBeNull();
});

test("name and site come from the README", () => {
  expect(readmeName("![logo](a.png)\n\n# **Meowchi** 🐱: a cat that sends mail\n")).toBe("Meowchi");
  expect(readmeName("no heading")).toBe("");
  expect(readmeSite("See the [website](https://meowchi.test/).")).toBe("https://meowchi.test");
  expect(readmeSite("[docs](https://docs.test)")).toBeNull();
});

test("slugs are safe in an address", () => {
  expect(slugify("Mèo Đi Học!")).toBe("meo-di-hoc");
  expect(slugify("../../etc")).toBe("etc");
  expect(slugify("日本")).toBe("product");
  expect(title("my-cool_app")).toBe("My cool app");
  expect(plainUrl("javascript:alert(1)")).toBeNull();
});
