import { Router } from "express";
import { currentUser, requireAuth, requireRole } from "../auth/middleware.js";
import { prisma } from "../db.js";
import { buildJobReport } from "../reports/pdf.js";
import { toJobDTO } from "./dto.js";
import { createJobSchema, idParamSchema, listJobsQuerySchema, updateJobSchema } from "./schemas.js";
import { createJob, getJobForUser, listJobsForUser, updateJob } from "./service.js";

export const jobsRouter = Router();

jobsRouter.get("/jobs", requireAuth, async (req, res) => {
  const filter = listJobsQuerySchema.parse(req.query);
  const jobs = await listJobsForUser(currentUser(req), filter);
  res.json({ jobs: jobs.map(toJobDTO) });
});

jobsRouter.get("/jobs/:id", requireAuth, async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const job = await getJobForUser(currentUser(req), id);
  res.json({ job: toJobDTO(job) });
});

jobsRouter.post("/jobs", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const input = createJobSchema.parse(req.body);
  const job = await createJob(currentUser(req), input);
  res.status(201).json({ job: toJobDTO(job) });
});

jobsRouter.patch("/jobs/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const input = updateJobSchema.parse(req.body);
  const job = await updateJob(id, input);
  res.json({ job: toJobDTO(job) });
});

jobsRouter.get("/technicians", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  const technicians = await prisma.user.findMany({
    where: { role: "TECHNICIAN" },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
  res.json({ technicians });
});

jobsRouter.get("/jobs/:id/report.pdf", requireAuth, async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const job = await getJobForUser(currentUser(req), id);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="job-${job.id.slice(0, 8)}.pdf"`);
  buildJobReport(job).pipe(res);
});
