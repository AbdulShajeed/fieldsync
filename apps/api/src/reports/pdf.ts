import { existsSync } from "node:fs";
import PDFDocument from "pdfkit";
import type { JobWithRelations } from "../jobs/dto.js";
import { formatDistance, ON_SITE_RADIUS_M } from "../lib/geo.js";
import { photoPath } from "../lib/storage.js";

const MARGIN = 50;
const MUTED = "#6b7280";

const fmt = (d: Date | null | undefined) =>
  d ? d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC" : "-";

/** Builds a one-file job report: details, check-ins, photos and signature. */
export function buildJobReport(job: JobWithRelations): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, info: { Title: `Job report: ${job.title}` } });
  const width = doc.page.width - MARGIN * 2;

  doc.fontSize(20).fillColor("black").text("Job report");
  doc.fontSize(10).fillColor(MUTED).text(`Generated ${fmt(new Date())}`).moveDown();

  doc.fontSize(14).fillColor("black").text(job.title);
  doc.fontSize(10).fillColor(MUTED).text(`Job ID ${job.id}`).moveDown(0.5);

  const rows: [string, string][] = [
    ["Status", job.status.replace("_", " ")],
    ["Priority", job.priority],
    ["Customer", job.customerName + (job.customerPhone ? `  (${job.customerPhone})` : "")],
    ["Address", job.address],
    ["Scheduled", fmt(job.scheduledAt)],
    ["Technician", job.assignee?.name ?? "Unassigned"],
    ["Completed", fmt(job.completedAt)],
  ];
  doc.fillColor("black");
  for (const [label, value] of rows) {
    doc.font("Helvetica-Bold").text(`${label}: `, { continued: true }).font("Helvetica").text(value);
  }

  if (job.description) {
    doc.moveDown().font("Helvetica-Bold").text("Description").font("Helvetica").text(job.description);
  }
  if (job.notes) {
    doc.moveDown().font("Helvetica-Bold").text("Technician notes").font("Helvetica").text(job.notes);
  }

  doc.moveDown().font("Helvetica-Bold").fontSize(12).text("Check-ins").fontSize(10).font("Helvetica");
  if (job.checkIns.length === 0) doc.fillColor(MUTED).text("No check-ins.").fillColor("black");
  for (const c of job.checkIns) {
    const where = c.distanceMeters <= ON_SITE_RADIUS_M ? "on site" : "off site";
    doc.text(`${fmt(c.capturedAt)}  ${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}  ${formatDistance(c.distanceMeters)} from address (${where})`);
  }

  doc.moveDown().font("Helvetica-Bold").fontSize(12).text("Photos").fontSize(10).font("Helvetica");
  const photos = job.photos.filter((p) => existsSync(photoPath(p.fileName)));
  if (photos.length === 0) doc.fillColor(MUTED).text("No photos.").fillColor("black");

  const thumb = (width - 20) / 2;
  for (const [i, p] of photos.entries()) {
    if (i % 2 === 0 && doc.y + thumb + 30 > doc.page.height - MARGIN) doc.addPage();
    const x = MARGIN + (i % 2) * (thumb + 20);
    const y = doc.y;
    doc.image(photoPath(p.fileName), x, y, { fit: [thumb, thumb * 0.75] });
    doc.fontSize(9).fillColor(MUTED).text(p.note || fmt(p.capturedAt), x, y + thumb * 0.75 + 4, { width: thumb });
    doc.fillColor("black").fontSize(10);
    // Move down after every second photo, or after the last one.
    doc.x = MARGIN;
    doc.y = i % 2 === 1 || i === photos.length - 1 ? y + thumb * 0.75 + 24 : y;
  }

  doc.moveDown().font("Helvetica-Bold").fontSize(12).text("Customer signature").fontSize(10).font("Helvetica");
  if (job.signatureSvg && job.signedAt) {
    const boxW = 240;
    const boxH = 120;
    if (doc.y + boxH + 40 > doc.page.height - MARGIN) doc.addPage();
    const top = doc.y + 4;
    doc.rect(MARGIN, top, boxW, boxH).strokeColor("#d1d5db").stroke();
    const scale = Math.min(boxW / (job.signatureWidth ?? boxW), boxH / (job.signatureHeight ?? boxH));
    doc.save().translate(MARGIN, top).scale(scale).path(job.signatureSvg).lineWidth(2 / scale).strokeColor("black").stroke().restore();
    doc.y = top + boxH + 6;
    doc.x = MARGIN;
    doc.text(`Signed by ${job.signedBy ?? "customer"} on ${fmt(job.signedAt)}`);
  } else {
    doc.fillColor(MUTED).text("Not signed yet.").fillColor("black");
  }

  doc.end();
  return doc;
}
