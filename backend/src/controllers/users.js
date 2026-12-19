import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User, Post } from "../models.js";
import { check, ok } from "../middleware.js";
import { save, remove } from "../media.js";
const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
export async function register(req, res) {
  const { fullName, username, email, password } = req.body;
  await User.create({
    fullName,
    username,
    email,
    password: await bcrypt.hash(password, 12),
  });
  ok(res, null, "Account created", 201);
}
export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select(
    "+password",
  );
  check(
    user && (await bcrypt.compare(req.body.password, user.password)),
    "Incorrect email or password",
    401,
  );
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
  res.cookie("session", token, {
    ...cookie,
    expires: new Date(jwt.decode(token).exp * 1000),
  });
  user.password = undefined;
  ok(res, user);
}
export function logout(req, res) {
  res.clearCookie("session", cookie);
  ok(res);
}
export async function profile(req, res) {
  const user = req.params.username
    ? await User.findOne({ username: req.params.username })
    : req.user;
  check(user, "User not found", req.params.username ? 404 : 401);
  const [stats] = await Post.aggregate([
    { $match: { author: user._id } },
    {
      $group: {
        _id: null,
        posts: { $sum: 1 },
        likes: { $sum: "$likesCount" },
        comments: { $sum: "$commentsCount" },
      },
    },
  ]);
  ok(res, { user, stats: stats || { posts: 0, likes: 0, comments: 0 } });
}
export async function edit(req, res) {
  const update = {};
  for (const [key, max] of [
    ["fullName", 60],
    ["bio", 200],
  ]) {
    const value = req.body?.[key];
    if (value !== undefined) {
      check(
        typeof value === "string" &&
          value.trim().length <= max &&
          (key === "bio" || value.trim()),
        "Invalid " + key,
      );
      update[key] = value.trim();
    }
  }
  if (req.file) update.avatar = await save(req.file);
  check(Object.keys(update).length, "No changes supplied");
  let old;
  try {
    old = await User.findByIdAndUpdate(req.user.id, update, {
      runValidators: true,
    });
  } catch (e) {
    await remove(update.avatar);
    throw e;
  }
  if (update.avatar) await remove(old.avatar);
  req.app.locals.io.emit("changed");
  ok(res, await User.findById(req.user.id));
}
