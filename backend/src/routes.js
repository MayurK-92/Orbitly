import { Router } from "express";
import { body } from "express-validator";
import { rateLimit } from "express-rate-limit";
import * as users from "./controllers/users.js";
import * as posts from "./controllers/posts.js";
import { ok, validate, session } from "./middleware.js";
import { upload } from "./media.js";
const api = Router();
const authLimit = rateLimit({
  windowMs: 900000,
  limit: 25,
  message: { success: false, message: "Too many attempts. Try again later." },
});
const email = body("email")
  .isString()
  .trim()
  .isEmail()
  .isLength({ max: 254 })
  .withMessage("Invalid email")
  .toLowerCase();
const password = body("password")
  .isString()
  .bail()
  .isLength({ min: 8 })
  .custom((v) => Buffer.byteLength(v) <= 72)
  .withMessage("Password must be 8 or more characters and at most 72 bytes");
api.use(session);
api.post(
  "/auth/register",
  authLimit,
  body("fullName")
    .isString()
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage("Enter your name"),
  body("username")
    .isString()
    .trim()
    .matches(/^[a-z0-9_]{3,24}$/i)
    .withMessage("Use 3–24 letters, numbers or underscores")
    .toLowerCase(),
  email,
  password,
  body("confirmPassword")
    .custom((v, { req }) => v === req.body.password)
    .withMessage("Passwords must match"),
  validate,
  users.register,
);
api.post("/auth/login", authLimit, email, password, validate, users.login);
api.post("/auth/logout", users.logout);
api.get("/auth/me", (req, res) => ok(res, req.user || null));
api.get("/users/me/stats", users.profile);
api.patch("/users/me", upload.single("avatar"), users.edit);
api.get("/users/:username", users.profile);
api.get("/users/:username/posts", posts.feed);
api.route("/posts").get(posts.feed).post(upload.single("image"), posts.create);
api.route("/posts/:id").get(posts.detail).delete(posts.erase);
api.route("/posts/:id/like").put(posts.like).delete(posts.like);
api.get("/posts/:id/likes", posts.members);
api
  .route("/posts/:id/comments")
  .get(posts.members)
  .post(
    body("text")
      .isString()
      .trim()
      .isLength({ min: 1, max: 500 })
      .withMessage("Enter 1–500 characters"),
    validate,
    posts.comment,
  );
api.delete("/posts/:id/comments/:commentId", posts.uncomment);
export default api;
