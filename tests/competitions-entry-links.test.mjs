import assert from "node:assert/strict";
import test from "node:test";
import { entryShareUrl, linkedEntry, openEntry } from "../public/assets/competitions-view.js";

const competition = { slug: "skyline-archives" };
const entries = [{ id: "first" }, { id: "second" }];

test("share links target the entry's competition irrespective of featured round", () => {
  for (const page of ["competitions/", "competitions/index.html", "competitions/detail.html"]) {
    assert.equal(
      entryShareUrl(competition, "second", "https://example.test/" + page + "?competition=other#entry-first"),
      "https://example.test/competitions/detail.html?competition=skyline-archives#entry-second"
    );
  }
});

test("preview entry links stay in preview and encode the entry ID", () => {
  assert.equal(
    entryShareUrl(competition, "a#b", "https://example.test/preview/competitions/index.html"),
    "https://example.test/preview/competitions/detail.html?competition=skyline-archives#entry-a%23b"
  );
});

test("only an exact published entry is resolved, never a hidden or unknown entry", () => {
  assert.equal(linkedEntry({ entriesVisible: true, submissions: entries }, "#entry-second"), entries[1]);
  assert.equal(linkedEntry({ entriesVisible: true, submissions: entries }, "#entry-unknown"), null);
  assert.equal(linkedEntry({ entriesVisible: true, submissions: entries }, "#entry-form"), null);
  assert.equal(linkedEntry({ entriesVisible: false, submissions: entries }, "#entry-second"), null);
  assert.equal(linkedEntry({ entriesVisible: true, submissions: [] }, "#entry-second"), null);
  assert.equal(linkedEntry({ entriesVisible: true, submissions: entries }, "#entry-%"), null);
  assert.doesNotThrow(() => openEntry(competition, entries, "unknown"));
});
