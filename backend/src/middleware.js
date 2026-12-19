import jwt from "jsonwebtoken";
import { User } from "./models.js";
import { validationResult } from "express-validator";
export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export function validate(req, res, next) {
  const result = validationResult(req);
  check(result.isEmpty(), result.array()[0]?.msg);
  next();
}
export function ok(res, data = null, message = "OK", status = 200) {
  res.status(status).json({ success: true, message, data });
}
export async function session(req, res, next) {
  const write = req.method !== "GET";
  if (write)
    check(
      req.get("X-SocialSphere") === "1" &&
        (!req.get("Origin") || req.get("Origin") === process.env.CLIENT_URL),
      "Invalid request origin",
      403,
    );
  let id;
  if (req.cookies.session)
    try {
      id = jwt.verify(req.cookies.session, process.env.JWT_SECRET).sub;
    } catch {
      /* expired session */
    }
  if (id) req.user = await User.findById(id);
  if (write && !["/auth/login", "/auth/register"].includes(req.path))
    check(req.user, "Please log in", 401);
  next();
}
export function errors(err, req, res, next) {
  if (res.headersSent) return next(err);
  let status = err.status || 500,
    message = err.message;
  if (err.code === 11000) {
    status = 409;
    message = err.keyPattern.email
      ? "Email already registered"
      : "Username already taken";
  }
  if (["CastError", "ValidationError", "MulterError"].includes(err.name)) {
    status = 400;
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Images must be 5 MB or smaller"
        : "Invalid input";
  }
  if (status === 500) {
    console.error(err.name);
    message = "Something went wrong. Try again.";
  }
  res.status(status).json({ success: false, message });
}
