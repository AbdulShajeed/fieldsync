import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/errors.js";
import { type AuthUser, type Role, verifyToken } from "./tokens.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  const user = scheme === "Bearer" && token ? verifyToken(token) : null;
  if (!user) {
    next(new HttpError(401, "Missing or invalid token"));
    return;
  }
  req.user = user;
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new HttpError(403, "You do not have permission for this action"));
      return;
    }
    next();
  };
}

/** Use after requireAuth. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError(401, "Not signed in");
  return req.user;
}
