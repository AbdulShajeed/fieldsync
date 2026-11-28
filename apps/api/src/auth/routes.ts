import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError } from "../lib/errors.js";
import { currentUser, requireAuth } from "./middleware.js";
import { signToken } from "./tokens.js";

const loginSchema = z.object({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(1),
});

const pushTokenSchema = z.object({
  token: z.string().min(1).max(200).nullable(),
});

// Used when the email is unknown, so the response time looks the same.
const DUMMY_HASH = bcrypt.hashSync("fieldsync-not-a-real-password", 10);

const publicUser = { id: true, email: true, name: true, role: true } as const;

export const authRouter = Router();

authRouter.post("/auth/login", async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "Wrong email or password");

  const token = signToken({ id: user.id, role: user.role, name: user.name });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

authRouter.get("/auth/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: currentUser(req).id },
    select: publicUser,
  });
  if (!user) throw new HttpError(401, "Account no longer exists");
  res.json({ user });
});

authRouter.put("/me/push-token", requireAuth, async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await prisma.user.update({ where: { id: currentUser(req).id }, data: { pushToken: token } });
  res.status(204).end();
});
