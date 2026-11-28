import { describe, expect, it } from "vitest";
import { ApiError, NetworkError } from "@/lib/errors";
import { SyncEngine, selectReady } from "@/sync/engine";
import { FakeTransport, makeItem, makeJob, MemoryJobs, MemoryOutbox } from "./fakes";

const NOW = 1_000_000;
const setup = (outbox: MemoryOutbox, transport: FakeTransport, jobs = new MemoryJobs()) => ({
  engine: new SyncEngine({ outbox, jobs, transport, now: () => NOW, random: () => 0.5 }),
  outbox,
  jobs,
  transport,
});

describe("selectReady", () => {
  it("keeps per-job order when an older change is waiting on backoff", () => {
    const waiting = makeItem("a", { nextAttemptAt: NOW + 5000 });
    const laterSameJob = makeItem("a");
    const otherJob = makeItem("b");
    const ready = selectReady([waiting, laterSameJob, otherJob], NOW, { limit: 10, maxBytes: 1e6 });
    expect(ready.map((i) => i.id)).toEqual([otherJob.id]);
  });

  it("caps batches by count and by size, but always sends at least one", () => {
    const big = makeItem("a", { payload: { base64: "x".repeat(500) } });
    const small = makeItem("b");
    expect(selectReady([big, small], NOW, { limit: 10, maxBytes: 100 })).toEqual([big]);
    expect(selectReady([small, makeItem("c"), makeItem("d")], NOW, { limit: 2, maxBytes: 1e6 })).toHaveLength(2);
  });
});

describe("SyncEngine", () => {
  it("pushes queued changes, then pulls and saves server jobs", async () => {
    const item = makeItem("a");
    const transport = new FakeTransport();
    transport.pullResponse = { jobs: [makeJob("a", { version: 2 })], activeJobIds: ["a"], serverTime: "T1" };
    const { engine, outbox, jobs } = setup(new MemoryOutbox([item]), transport);

    const report = await engine.sync();

    expect(transport.pushed[0]!.map((m) => m.id)).toEqual([item.id]);
    expect(outbox.items).toHaveLength(0);
    expect(jobs.jobs.get("a")!.version).toBe(2);
    expect(jobs.cursor).toBe("T1");
    expect(report).toMatchObject({ pushed: 1, pulled: 1, pending: 0, error: null });
  });

  it("sends the saved cursor on the next pull", async () => {
    const transport = new FakeTransport();
    const jobs = new MemoryJobs();
    jobs.cursor = "T0";
    await setup(new MemoryOutbox(), transport, jobs).engine.sync();
    expect(transport.pulls).toEqual(["T0"]);
  });

  it("keeps changes queued with backoff when offline, and skips the pull", async () => {
    const item = makeItem("a");
    const transport = new FakeTransport(() => {
      throw new NetworkError();
    });
    const { engine, outbox } = setup(new MemoryOutbox([item]), transport);

    const report = await engine.sync();

    const stored = outbox.get(item.id);
    expect(stored.attempts).toBe(1);
    expect(stored.nextAttemptAt).toBe(NOW + 2000);
    expect(transport.pulls).toHaveLength(0);
    expect(report).toMatchObject({ offline: true, pending: 1 });
  });

  it("parks a rejected change as dead and carries on with the rest", async () => {
    const bad = makeItem("a");
    const good = makeItem("b");
    const transport = new FakeTransport((ms) =>
      ms.map((m) =>
        m.id === bad.id
          ? { mutationId: m.id, status: "rejected", reason: "cancelled", job: makeJob("a", { status: "CANCELLED", version: 5 }) }
          : { mutationId: m.id, status: "applied" },
      ),
    );
    transport.pullResponse = { jobs: [], activeJobIds: ["a", "b"], serverTime: "T1" };
    const { engine, outbox, jobs } = setup(new MemoryOutbox([bad, good]), transport);

    const report = await engine.sync();

    expect(outbox.get(bad.id)).toMatchObject({ status: "dead", lastError: "cancelled" });
    expect(outbox.items.find((i) => i.id === good.id)).toBeUndefined();
    // No pending changes left for job a, so the server copy replaces ours.
    expect(jobs.jobs.get("a")!.status).toBe("CANCELLED");
    expect(report).toMatchObject({ pushed: 1, rejected: 1 });
  });

  it("rebases later changes for a job after a clean apply", async () => {
    const first = makeItem("a", { baseVersion: 1 });
    const second = makeItem("a", { baseVersion: 1, nextAttemptAt: NOW + 10_000 });
    const transport = new FakeTransport((ms) => ms.map((m) => ({ mutationId: m.id, status: "applied", job: makeJob("a", { version: 2 }) })));
    const jobs = new MemoryJobs([makeJob("a", { version: 1 })]);
    const { engine, outbox } = setup(new MemoryOutbox([first, second]), transport, jobs);

    await engine.sync();

    expect(outbox.get(second.id).baseVersion).toBe(2);
    expect(jobs.jobs.get("a")!.version).toBe(2);
  });

  it("does not rebase after a merge, so the server can still detect stale data", async () => {
    const first = makeItem("a", { baseVersion: 1 });
    const second = makeItem("a", { baseVersion: 1, nextAttemptAt: NOW + 10_000 });
    const transport = new FakeTransport((ms) => ms.map((m) => ({ mutationId: m.id, status: "merged", job: makeJob("a", { version: 7 }) })));
    const { engine, outbox } = setup(new MemoryOutbox([first, second]), transport);

    await engine.sync();

    expect(outbox.get(second.id).baseVersion).toBe(1);
  });

  it("never overwrites a job that still has local changes waiting", async () => {
    const waiting = makeItem("a", { nextAttemptAt: NOW + 10_000 });
    const transport = new FakeTransport();
    transport.pullResponse = { jobs: [makeJob("a", { notes: "server", version: 3 })], activeJobIds: [], serverTime: "T1" };
    const local = makeJob("a", { notes: "mine" });
    const { engine, jobs } = setup(new MemoryOutbox([waiting]), transport, new MemoryJobs([local, makeJob("gone")]));

    await engine.sync();

    expect(jobs.jobs.get("a")!.notes).toBe("mine");
    // "gone" is no longer assigned and has nothing pending, so it is removed.
    expect(jobs.jobs.has("gone")).toBe(false);
  });

  it("runs one sync at a time", async () => {
    const transport = new FakeTransport();
    const { engine } = setup(new MemoryOutbox([makeItem("a")]), transport);
    const [r1, r2] = await Promise.all([engine.sync(), engine.sync()]);
    expect(r1).toBe(r2);
    expect(transport.pushed).toHaveLength(1);
  });

  it("gives up on an item after too many failures", async () => {
    const item = makeItem("a", { attempts: 7 });
    const transport = new FakeTransport(() => {
      throw new NetworkError();
    });
    const { engine, outbox } = setup(new MemoryOutbox([item]), transport);
    await engine.sync();
    expect(outbox.get(item.id).status).toBe("dead");
  });

  it("reports an expired session without touching the queue", async () => {
    const item = makeItem("a");
    const transport = new FakeTransport(() => {
      throw new ApiError(401, "expired");
    });
    const { engine, outbox } = setup(new MemoryOutbox([item]), transport);
    const report = await engine.sync();
    expect(report.authFailed).toBe(true);
    expect(outbox.get(item.id).attempts).toBe(0);
  });

  it("saves server copies from push results even if the pull fails", async () => {
    const transport = new FakeTransport((ms) => ms.map((m) => ({ mutationId: m.id, status: "applied", job: makeJob("a", { version: 2, notes: "saved" }) })));
    transport.pullError = new NetworkError();
    const { engine, jobs } = setup(new MemoryOutbox([makeItem("a")]), transport);

    const report = await engine.sync();

    expect(jobs.jobs.get("a")!.notes).toBe("saved");
    expect(report.offline).toBe(true);
  });

  it("sends items in creation order across batches", async () => {
    const items = [makeItem("a"), makeItem("b"), makeItem("c")];
    const transport = new FakeTransport();
    const engine = new SyncEngine({ outbox: new MemoryOutbox(items), jobs: new MemoryJobs(), transport, now: () => NOW, batchSize: 2 });
    await engine.sync();
    expect(transport.pushed.map((b) => b.map((m) => m.id))).toEqual([[items[0]!.id, items[1]!.id], [items[2]!.id]]);
  });
});
