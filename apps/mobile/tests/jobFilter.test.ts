import { describe, expect, it } from "vitest";
import { filterJobs, normalize } from "@/lib/jobFilter";
import type { LocalJob } from "@/lib/types";
import { makeJob } from "./fakes";

const local = (id: string, over: Partial<LocalJob> = {}): LocalJob => ({ ...makeJob(id), hasPendingChanges: false, ...over });

const jobs = [
  local("a", { title: "Boiler service", customerName: "Ana Smith", address: "12 High St", status: "ASSIGNED" }),
  local("b", { title: "Leak under sink", customerName: "Café Rouge", address: "4 Mill Lane", status: "IN_PROGRESS", customerPhone: "+44 7700 900123" }),
  local("c", { title: "Leak in roof", customerName: "Ben Smith", address: "9 Park Rd", status: "COMPLETED", assignee: { id: "u1", name: "Priya Nair" } }),
  local("d", { title: "Install meter", customerName: "Dee Ltd", address: "1 Dock Rd", status: "CANCELLED" }),
];

const ids = (list: LocalJob[]) => list.map((j) => j.id);

describe("filterJobs", () => {
  it("splits active and done jobs by status", () => {
    expect(ids(filterJobs(jobs, "active"))).toEqual(["a", "b"]);
    expect(ids(filterJobs(jobs, "done"))).toEqual(["c", "d"]);
    expect(ids(filterJobs(jobs, "all"))).toEqual(["a", "b", "c", "d"]);
  });

  it("treats a blank query as no search", () => {
    expect(ids(filterJobs(jobs, "all", "   "))).toEqual(["a", "b", "c", "d"]);
  });

  it("matches title, customer, address, phone and assignee, ignoring case", () => {
    expect(ids(filterJobs(jobs, "all", "LEAK"))).toEqual(["b", "c"]);
    expect(ids(filterJobs(jobs, "all", "smith"))).toEqual(["a", "c"]);
    expect(ids(filterJobs(jobs, "all", "dock rd"))).toEqual(["d"]);
    expect(ids(filterJobs(jobs, "all", "900123"))).toEqual(["b"]);
    expect(ids(filterJobs(jobs, "all", "priya"))).toEqual(["c"]);
  });

  it("needs every word to match, in any field", () => {
    expect(ids(filterJobs(jobs, "all", "smith leak"))).toEqual(["c"]);
    expect(ids(filterJobs(jobs, "all", "smith meter"))).toEqual([]);
  });

  it("ignores accents", () => {
    expect(ids(filterJobs(jobs, "all", "cafe"))).toEqual(["b"]);
    expect(normalize("Crème Brûlée")).toBe("creme brulee");
  });

  it("applies the status tab and the search together", () => {
    expect(ids(filterJobs(jobs, "active", "leak"))).toEqual(["b"]);
    expect(ids(filterJobs(jobs, "done", "smith"))).toEqual(["c"]);
  });

  it("keeps the input order and does not mutate the list", () => {
    const copy = [...jobs];
    filterJobs(jobs, "all", "rd");
    expect(jobs).toEqual(copy);
  });
});
