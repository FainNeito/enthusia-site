import "./competitions-admin-flags.js";

const ROOT = "/api/competitions/admin";

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function json(path) {
  const response = await fetch(path, { credentials: "same-origin", headers: { accept: "application/json" } });
  const payload = await response.json().catch(() => ({}));
  return { response, payload };
}

async function waitFor(selector, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const node = document.querySelector(selector);
    if (node) return node;
    await delay(80);
  }
  return null;
}

async function openDeepLinkedReview() {
  const params = new URLSearchParams(window.location.search);
  const competitionId = params.get("competition")?.trim().toLowerCase();
  const submissionId = params.get("submission")?.trim().toLowerCase();
  const section = params.get("section")?.trim().toLowerCase();
  if (!competitionId || section !== "review") return;

  const competitionButton = await waitFor(`#competitionList button[data-competition-id="${CSS.escape(competitionId)}"]`);
  if (!competitionButton) return;
  competitionButton.click();

  const reviewButton = await waitFor('[data-workspace-section="review"]');
  if (!reviewButton) return;
  reviewButton.click();
  if (!submissionId) return;

  let queue;
  try {
    const { response, payload } = await json(`${ROOT}/${encodeURIComponent(competitionId)}/submissions`);
    if (!response.ok) return;
    queue = payload.submissions ?? [];
  } catch {
    return;
  }
  const index = queue.findIndex((submission) => submission.id === submissionId);
  if (index < 0) return;

  const started = Date.now();
  while (Date.now() - started < 8000) {
    const cards = [...document.querySelectorAll(".staff-submission-card")];
    if (cards.length > index) {
      cards[index].click();
      return;
    }
    await delay(80);
  }
}

function init() {
  openDeepLinkedReview();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
else init();
