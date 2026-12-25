import assert from "node:assert/strict";
import test from "node:test";
import { d1, migratedDatabase } from "./support/d1-sqlite.mjs";
import { createIdentitySession } from "../functions/lib/competitions/identity.js";
import { initialCompetitionConfig } from "../functions/lib/competitions/config.js";
import { prepareCompetitionImage } from "../functions/lib/competitions/media-storage.js";
import { moderateText, staffReviewEnabled } from "../functions/lib/competitions/moderation.js";
import { getPublicSubmissionImage, listPublicSubmissionImages } from "../functions/lib/competitions/public-submission-media.js";
import { buildStatusSnapshot } from "../functions/api/competitions/admin/status.js";
import { onRequestPost as createEntry } from "../functions/api/competitions/[slug]/submissions.js";
import { onRequestPost as uploadImage } from "../functions/api/competitions/[slug]/submissions/[id]/images/index.js";
import { onRequestPost as submitEntry } from "../functions/api/competitions/[slug]/submissions/[id].js";
import { onRequestPost as reviewEntry } from "../functions/api/competitions/admin/[id]/submissions/[submissionId].js";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=", "base64");
const ID = "20000000-0000-4000-8000-000000000002";
const STAFF_ENV = { COMPETITIONS_STAFF_REVIEW: "true" };

test("staff review only stands in for a missing key", async () => {
  assert.equal(staffReviewEnabled(STAFF_ENV), true);
  assert.equal(staffReviewEnabled({}), false);
  assert.equal(staffReviewEnabled({ ...STAFF_ENV, OPENAI_API_KEY: "synthetic" }), false);
  assert.equal((await moderateText("Hello", STAFF_ENV)).outcome, "REVIEW");
  assert.equal((await moderateText("Hello", {})).outcome, "ERROR");
  const down = async () => { throw new Error("offline"); };
  const keyed = { ...STAFF_ENV, OPENAI_API_KEY: "synthetic" };
  assert.equal((await moderateText("Hello", keyed, down)).outcome, "ERROR");
  const image = { data: PNG, competitionId: ID, mediaId: ID };
  assert.equal((await prepareCompetitionImage({ ...image, env: keyed, staffUpload: true, fetchImpl: down })).status, "ERROR");
  assert.equal((await prepareCompetitionImage({ ...image, env: {}, staffUpload: true })).status, "ERROR");
});

test("player images wait for review while staff uploads do not", async () => {
  const image = { data: PNG, competitionId: ID, mediaId: ID, env: STAFF_ENV };
  assert.equal((await prepareCompetitionImage(image)).moderation.outcome, "REVIEW");
  assert.equal((await prepareCompetitionImage({ ...image, staffUpload: true })).moderation.outcome, "PASSED");
  assert.equal((await prepareCompetitionImage({ ...image, data: new Uint8Array([1, 2, 3]) })).status, "REJECTED");
});

test("status reports staff review without claiming automatic screening", () => {
  const { moderation } = buildStatusSnapshot(STAFF_ENV, true);
  assert.equal(moderation.configured, false);
  assert.equal(moderation.staffReview, true);
});

test("an unscreened entry stays private until staff approve the revision they saw", async (t) => {
  const database = await migratedDatabase();
  t.after(() => database.close());
  const db = d1(database);
  const player = { id: "111111111111111111", uuid: "10000000-0000-4000-8000-000000000001", name: "Builder" };
  const staff = { id: "222222222222222222", uuid: "10000000-0000-4000-8000-000000000003", name: "Reviewer" };
  const adminRole = "333333333333333333";
  const now = new Date().toISOString();
  const cookies = {};
  for (const [user, roleIds] of [[player, []], [staff, [adminRole]]]) {
    const identity = await createIdentitySession(db, { id: user.id, username: user.name, guildMember: true, roleIds });
    cookies[user.name] = `__Host-enthusia_competition_session=${identity.token}`;
    database.prepare("INSERT INTO competition_minecraft_links VALUES (?, ?, ?, ?, ?)").run(user.uuid, user.id, user.name, now, now);
  }
  database.prepare(`INSERT INTO competitions (id, slug, title, category, lifecycle_state, current_config_version,
    created_by_subject, created_by_uuid, created_at, updated_at, published_at, visibility)
    VALUES (?, 'test-entry', 'Test entry', 'Build', 'SUBMISSIONS_OPEN', 1, 'test', ?, ?, ?, ?, 'PUBLIC')`)
    .run(ID, staff.uuid, now, now, now);
  database.prepare(`INSERT INTO competition_config_versions (competition_id, version, config_json,
    created_by_subject, created_by_uuid, created_at, change_note) VALUES (?, 1, ?, 'test', ?, ?, 'test')`)
    .run(ID, JSON.stringify(initialCompetitionConfig()), staff.uuid, now);
  const env = {
    ...STAFF_ENV, COMPETITIONS_ENABLED: "true", COMPETITIONS_PUBLIC_ACCESS: "true", COMPETITIONS_DB: db,
    COMPETITIONS_MEDIA: { async get() {}, async put(_, bytes) { return { size: bytes.byteLength }; }, async delete() {} },
    DISCORD_ADMIN_ROLE_IDS: adminRole, COMPETITION_BRIDGE_ORIGIN: "https://bridge.example",
    COMPETITION_BRIDGE_BEARER_TOKEN: "b".repeat(40), COMPETITION_BRIDGE_HMAC_SECRET: "h".repeat(40)
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.match(String(url), /bridge\.example/);
    return Response.json({ linkedMinecraftAccounts: [], activeMinutes: 100, guilds: [] });
  });
  const post = (user, body, headers = { "content-type": "application/json" }) => new Request("https://example.test/api", {
    method: "POST", headers: { origin: "https://example.test", cookie: cookies[user.name], ...headers },
    body: Buffer.isBuffer(body) ? body : JSON.stringify(body)
  });
  const slug = "test-entry";
  const created = await createEntry({ env, params: { slug }, request: post(player, {
    entryType: "SOLO", title: "Garden", description: "A garden", ownerUuid: player.uuid
  }) });
  const { submission } = await created.json();
  const uploaded = await uploadImage({ env, params: { slug, id: submission.id }, request: post(player, PNG, {
    "content-type": "image/png", "x-submission-revision": "1"
  }) });
  assert.equal(uploaded.status, 201, await uploaded.clone().text());
  const upload = await uploaded.json();
  assert.equal(upload.image.moderationState, "REVIEW");
  const submitted = await submitEntry({ env, params: { slug, id: submission.id }, request: post(player, {
    action: "SUBMIT", expectedRevision: upload.revision
  }) });
  assert.equal(submitted.status, 200, await submitted.clone().text());
  const { revision } = await submitted.json();

  const lifecycle = (state) => database.prepare("UPDATE competitions SET lifecycle_state = ? WHERE id = ?").run(state, ID);
  lifecycle("VOTING");
  assert.deepEqual(await listPublicSubmissionImages(db, ID), []);
  assert.equal(await getPublicSubmissionImage(db, upload.image.id) ?? null, null);
  lifecycle("REVIEW");

  const review = (user, body) => reviewEntry({ env, params: { id: ID, submissionId: submission.id }, request: post(user, body) });
  assert.equal((await review(player, { action: "APPROVE", expectedRevision: revision })).status, 401);
  assert.equal((await review(staff, { action: "APPROVE" })).status, 400);
  assert.equal((await review(staff, { action: "APPROVE", expectedRevision: revision - 1 })).status, 409);
  // A queued manual review is still fenced if configuration changes.
  for (const switched of [{ COMPETITIONS_STAFF_REVIEW: "false" }, { OPENAI_API_KEY: "synthetic" }]) {
    const switchedEnv = { ...env, ...switched };
    const response = await reviewEntry({ env: switchedEnv, params: { id: ID, submissionId: submission.id }, request: post(staff, { action: "APPROVE" }) });
    assert.equal(response.status, 400, await response.clone().text());
    assert.equal((await response.json()).error, "expected_revision_required");
  }
  const approved = await review(staff, { action: "APPROVE", expectedRevision: revision });
  assert.equal(approved.status, 200, await approved.clone().text());

  lifecycle("VOTING");
  assert.deepEqual((await listPublicSubmissionImages(db, ID)).map((image) => image.id), [upload.image.id]);
});
