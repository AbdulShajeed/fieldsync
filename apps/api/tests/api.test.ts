import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";

const app = createApp();
const PASSWORD = "test-password";
// 8x8 red JPEG.
const TINY_JPEG =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDOooorjPoz/9k=";

let adminToken = "";
let techToken = "";
let otherTechToken = "";
let techId = "";

async function login(email: string) {
  const res = await request(app).post("/auth/login").send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function createJob(overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post("/jobs")
    .set(auth(adminToken))
    .send({
      title: "Install smart lock",
      customerName: "Test Customer",
      address: "1 Test Street, Bengaluru",
      lat: 12.97,
      lng: 77.6,
      scheduledAt: new Date().toISOString(),
      assigneeId: techId,
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.job as { id: string; version: number; status: string };
}

function mutation(jobId: string, baseVersion: number, type: string, payload: Record<string, unknown>, at = new Date()) {
  return { id: randomUUID(), entityId: jobId, baseVersion, clientTimestamp: at.toISOString(), type, payload };
}

async function push(token: string, mutations: unknown[]) {
  const res = await request(app).post("/sync/push").set(auth(token)).send({ mutations });
  expect(res.status).toBe(200);
  return res.body.results as { status: string; reason?: string; job: { version: number; status: string; notes: string; checkIns: unknown[] } }[];
}

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  await prisma.user.createMany({
    data: [
      { email: "admin@test.dev", name: "Admin", role: "ADMIN", passwordHash },
      { email: "tech@test.dev", name: "Tech One", role: "TECHNICIAN", passwordHash },
      { email: "tech2@test.dev", name: "Tech Two", role: "TECHNICIAN", passwordHash },
    ],
  });
  techId = (await prisma.user.findUniqueOrThrow({ where: { email: "tech@test.dev" } })).id;
  adminToken = await login("admin@test.dev");
  techToken = await login("tech@test.dev");
  otherTechToken = await login("tech2@test.dev");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("auth", () => {
  it("rejects a wrong password", async () => {
    const res = await request(app).post("/auth/login").send({ email: "tech@test.dev", password: "nope" });
    expect(res.status).toBe(401);
  });

  it("validates the login body", async () => {
    const res = await request(app).post("/auth/login").send({ email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
  });

  it("requires a token for jobs", async () => {
    expect((await request(app).get("/jobs")).status).toBe(401);
    expect((await request(app).get("/jobs").set(auth("garbage"))).status).toBe(401);
  });

  it("returns the signed-in user", async () => {
    const res = await request(app).get("/auth/me").set(auth(techToken));
    expect(res.body.user).toMatchObject({ email: "tech@test.dev", role: "TECHNICIAN" });
  });
});

describe("jobs", () => {
  it("only lets admins create jobs", async () => {
    const res = await request(app).post("/jobs").set(auth(techToken)).send({});
    expect(res.status).toBe(403);
  });

  it("shows a job to its technician only", async () => {
    const job = await createJob();
    expect((await request(app).get(`/jobs/${job.id}`).set(auth(techToken))).status).toBe(200);
    expect((await request(app).get(`/jobs/${job.id}`).set(auth(otherTechToken))).status).toBe(403);

    const list = await request(app).get("/jobs").set(auth(otherTechToken));
    expect(list.body.jobs.find((j: { id: string }) => j.id === job.id)).toBeUndefined();
  });

  it("returns 409 when an admin edits a stale version", async () => {
    const job = await createJob();
    const first = await request(app).patch(`/jobs/${job.id}`).set(auth(adminToken)).send({ title: "Updated title", version: 1 });
    expect(first.status).toBe(200);
    expect(first.body.job.version).toBe(2);

    const stale = await request(app).patch(`/jobs/${job.id}`).set(auth(adminToken)).send({ title: "Lost update", version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.details.job.title).toBe("Updated title");
  });
});

describe("sync", () => {
  it("applies a check-in and ignores a retried copy", async () => {
    const job = await createJob();
    const m = mutation(job.id, 1, "CHECK_IN", { checkInId: randomUUID(), lat: 12.9701, lng: 77.6001, capturedAt: new Date().toISOString() });

    const [first] = await push(techToken, [m]);
    expect(first!.status).toBe("applied");
    expect(first!.job.status).toBe("IN_PROGRESS");
    expect(first!.job.checkIns).toHaveLength(1);

    const [retry] = await push(techToken, [m]);
    expect(retry!.status).toBe("applied");
    expect(retry!.job.checkIns).toHaveLength(1);
    expect(retry!.job.version).toBe(first!.job.version);
  });

  it("will not complete a job without a signature", async () => {
    const job = await createJob();
    const [result] = await push(techToken, [mutation(job.id, 1, "UPDATE_STATUS", { status: "COMPLETED" })]);
    expect(result!.status).toBe("rejected");
    expect(result!.job.status).toBe("ASSIGNED");
  });

  it("completes a job after a signature in the same batch", async () => {
    const job = await createJob();
    const now = new Date().toISOString();
    const results = await push(techToken, [
      mutation(job.id, 1, "SET_SIGNATURE", { signedBy: "Customer", svgPath: "M1 1 L20 20", width: 300, height: 150, signedAt: now }),
      // Based on version 2 because the signature applied first.
      mutation(job.id, 2, "UPDATE_STATUS", { status: "COMPLETED" }),
    ]);
    expect(results.map((r) => r.status)).toEqual(["applied", "applied"]);
    expect(results[1]!.job.status).toBe("COMPLETED");
  });

  it("resolves stale notes with last write wins", async () => {
    const job = await createJob();
    const newer = new Date();
    const older = new Date(newer.getTime() - 60_000);

    // Two phones edited notes offline from version 1. The newer edit syncs first.
    const [a] = await push(techToken, [mutation(job.id, 1, "UPDATE_NOTES", { notes: "newer" }, newer)]);
    expect(a!.status).toBe("applied");
    const [b] = await push(techToken, [mutation(job.id, 1, "UPDATE_NOTES", { notes: "older" }, older)]);
    expect(b!.status).toBe("merged");
    expect(b!.job.notes).toBe("newer");
  });

  it("stops a technician from changing someone else's job", async () => {
    const job = await createJob();
    const [r] = await push(otherTechToken, [mutation(job.id, 1, "UPDATE_NOTES", { notes: "hi" })]);
    expect(r!.status).toBe("rejected");
  });

  it("validates mutations", async () => {
    const res = await request(app)
      .post("/sync/push")
      .set(auth(techToken))
      .send({ mutations: [{ id: "x", type: "DELETE_EVERYTHING" }] });
    expect(res.status).toBe(400);
  });

  it("pulls only jobs changed since the cursor", async () => {
    const first = await request(app).get("/sync/pull").set(auth(techToken));
    expect(first.status).toBe(200);
    const cursor = first.body.serverTime as string;

    const job = await createJob({ title: "Fresh job" });
    const next = await request(app).get(`/sync/pull?since=${encodeURIComponent(cursor)}`).set(auth(techToken));
    expect(next.body.jobs.map((j: { id: string }) => j.id)).toEqual([job.id]);
    expect(next.body.activeJobIds).toContain(job.id);
  });
});

describe("photos and reports", () => {
  it("stores a photo and serves it back", async () => {
    const job = await createJob();
    const res = await request(app).post(`/jobs/${job.id}/photos`).set(auth(techToken)).send({ base64: TINY_JPEG, note: "Before" });
    expect(res.status).toBe(201);
    const photo = res.body.job.photos[0];
    expect(photo.note).toBe("Before");

    const file = await request(app).get(photo.url).set(auth(techToken));
    expect(file.status).toBe(200);
    expect(file.headers["content-type"]).toBe("image/jpeg");
  });

  it("refuses files that are not images", async () => {
    const job = await createJob();
    const res = await request(app)
      .post(`/jobs/${job.id}/photos`)
      .set(auth(techToken))
      .send({ base64: Buffer.from("this is not an image at all").toString("base64") });
    expect(res.status).toBe(400);
  });

  it("builds a PDF report and opens it through a signed link", async () => {
    const job = await createJob();
    const direct = await request(app).get(`/jobs/${job.id}/report.pdf`).set(auth(techToken)).buffer(true);
    expect(direct.status).toBe(200);
    expect(direct.headers["content-type"]).toBe("application/pdf");
    expect(direct.body.subarray(0, 4).toString()).toBe("%PDF");

    const link = await request(app).get(`/jobs/${job.id}/report-link`).set(auth(techToken));
    expect((await request(app).get(link.body.url)).status).toBe(200);
    expect((await request(app).get(`/jobs/${job.id}/report.pdf?token=bad`)).status).toBe(401);
    expect((await request(app).get(`/jobs/${job.id}/report.pdf`)).status).toBe(401);
  });
});
