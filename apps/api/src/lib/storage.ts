import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { HttpError } from "./errors.js";

const uploadRoot = path.resolve(config.UPLOAD_DIR);

function detectImage(buf: Buffer): { ext: string; mimeType: string } | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mimeType: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: "png", mimeType: "image/png" };
  }
  return null;
}

/** Saves a base64 image under a server-chosen name. Only JPEG and PNG are accepted. */
export async function savePhoto(photoId: string, base64: string) {
  const data = Buffer.from(base64.replace(/^data:image\/\w+;base64,/, ""), "base64");
  const type = detectImage(data);
  if (!type) throw new HttpError(400, "Photo must be a JPEG or PNG image");

  await mkdir(uploadRoot, { recursive: true });
  const fileName = `${photoId}.${type.ext}`;
  await writeFile(path.join(uploadRoot, fileName), data);
  return { fileName, mimeType: type.mimeType, sizeBytes: data.length };
}

export function photoPath(fileName: string): string {
  // fileName is always `<uuid>.<ext>` from savePhoto, but guard against traversal anyway.
  return path.join(uploadRoot, path.basename(fileName));
}

export async function removePhoto(fileName: string) {
  await unlink(photoPath(fileName)).catch(() => undefined);
}
