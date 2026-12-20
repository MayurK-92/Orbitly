import mongoose from "mongoose";
import { Post, User } from "../models.js";
import { check, ok } from "../middleware.js";
import { save, remove } from "../media.js";
const id = (value) => {
  check(mongoose.isObjectIdOrHexString(value), "Invalid ID");
  return new mongoose.Types.ObjectId(value);
};
function limit(req) {
  const n = Number(req.query.limit ?? 10);
  check(Number.isInteger(n) && n > 0 && n <= 50, "Invalid limit");
  return n;
}
function changed(req, res, data, status = 200) {
  req.app.locals.io.emit("changed");
  ok(res, data, "Saved", status);
}
async function read(filter, user, sort, n) {
  const rows = await Post.aggregate([
    { $match: filter },
    { $sort: sort },
    { $limit: n },
    { $set: { liked: { $in: [user?._id ?? null, "$likes.user"] } } },
    { $unset: ["likes", "comments", "__v"] },
  ]);
  return Post.populate(rows, {
    path: "author",
    select: "fullName username avatar",
  });
}
export async function feed(req, res) {
  const { search = "", cursor, sort = "latest" } = req.query;
  check(
    typeof search === "string" &&
      search.length <= 100 &&
      ["latest", "likes", "comments"].includes(sort),
    "Invalid query",
  );
  const filter = {},
    author = req.params.username || req.query.author;
  if (author) {
    check(typeof author === "string", "Invalid author");
    const user = await User.findOne({ username: author });
    check(user, "User not found", 404);
    filter.author = user._id;
  }
  if (search.trim()) {
    const regex = new RegExp(
      search
        .trim()
        .replace(/^@/, "")
        .replace(/[^a-zA-Z0-9 ]/g, "\\$&"),
      "i",
    );
    const users = await User.distinct("_id", {
      $or: [{ username: regex }, { fullName: regex }],
    });
    filter.$or = [{ content: regex }, { author: { $in: users } }];
  }
  const field = sort === "latest" ? null : sort + "Count";
  const order = { ...(field && { [field]: -1 }), createdAt: -1, _id: -1 };
  // Keyset pagination: compare the score, then creation time, then unique id.
  if (cursor) {
    let c;
    try {
      c = JSON.parse(Buffer.from(cursor, "base64url").toString());
    } catch {
      check(false, "Invalid cursor");
    }
    check(
      c?.sort === sort &&
        Number.isSafeInteger(c.score) &&
        Number.isFinite(Date.parse(c.date)),
      "Invalid cursor",
    );
    const date = new Date(c.date),
      equal = field ? { [field]: c.score } : {};
    const after = [
      { ...equal, createdAt: { $lt: date } },
      { ...equal, createdAt: date, _id: { $lt: id(c.id) } },
    ];
    if (field) after.push({ [field]: { $lt: c.score } });
    filter.$and = [{ $or: after }];
  }
  const n = limit(req),
    rows = await read(filter, req.user, order, n + 1);
  const items = rows.slice(0, n),
    last = items.at(-1);
  const nextCursor =
    rows.length > n
      ? Buffer.from(
          JSON.stringify({
            sort,
            score: last[field] || 0,
            date: last.createdAt,
            id: last._id,
          }),
        ).toString("base64url")
      : null;
  ok(res, { items, nextCursor });
}
export async function detail(req, res) {
  const [post] = await read(
    { _id: id(req.params.id) },
    req.user,
    { _id: -1 },
    1,
  );
  check(post, "Post not found", 404);
  ok(res, post);
}
export async function create(req, res) {
  const content = req.body?.content ?? "";
  check(
    typeof content === "string" && content.length <= 2000,
    "Use up to 2000 characters",
  );
  check(content.trim() || req.file, "Add text or an image");
  const image = await save(req.file);
  let post;
  try {
    post = await Post.create({
      author: req.user._id,
      content: content.trim(),
      image,
    });
  } catch (e) {
    await remove(image);
    throw e;
  }
  changed(req, res, post, 201);
}
export async function erase(req, res) {
  const post = await Post.findOneAndDelete({
    _id: id(req.params.id),
    author: req.user._id,
  });
  check(post, "Post not found or not yours", 404);
  await remove(post.image);
  changed(req, res, null);
}
const actor = (req) => ({ user: req.user._id, username: req.user.username });
export async function like(req, res) {
  const add = req.method === "PUT",
    user = req.user._id,
    _id = id(req.params.id);
  const result = await Post.updateOne(
    { _id, "likes.user": add ? { $ne: user } : user },
    {
      ...(add
        ? { $push: { likes: actor(req) } }
        : { $pull: { likes: { user } } }),
      $inc: { likesCount: add ? 1 : -1 },
    },
  );
  if (!result.modifiedCount) {
    check(await Post.exists({ _id }), "Post not found", 404);
    return ok(res);
  }
  changed(req, res, null);
}
export async function comment(req, res) {
  const result = await Post.updateOne(
    { _id: id(req.params.id) },
    {
      $push: { comments: { ...actor(req), text: req.body.text } },
      $inc: { commentsCount: 1 },
    },
  );
  check(result.modifiedCount, "Post not found", 404);
  changed(req, res, null, 201);
}
export async function uncomment(req, res) {
  const target = { _id: id(req.params.commentId), user: req.user._id };
  const result = await Post.updateOne(
    { _id: id(req.params.id), comments: { $elemMatch: target } },
    { $pull: { comments: target }, $inc: { commentsCount: -1 } },
  );
  check(result.modifiedCount, "Comment not found or not yours", 404);
  changed(req, res, null);
}
export async function members(req, res) {
  const key = req.path.endsWith("/likes") ? "likes" : "comments",
    n = limit(req);
  const pipeline = [
    { $match: { _id: id(req.params.id) } },
    { $project: { entries: { $reverseArray: "$" + key } } },
  ];
  if (req.query.cursor)
    pipeline.push({
      $set: {
        entries: {
          $filter: {
            input: "$entries",
            cond: { $lt: ["$$this._id", id(req.query.cursor)] },
          },
        },
      },
    });
  const [row] = await Post.aggregate([
    ...pipeline,
    { $project: { items: { $slice: ["$entries", n + 1] } } },
  ]);
  // An open interaction list can refresh while the feed removes a deleted post.
  if (!row) return ok(res, { items: [], nextCursor: null });
  await Post.populate(row, {
    path: "items.user",
    model: User,
    select: "username fullName avatar",
  });
  const items = row.items.slice(0, n);
  ok(res, {
    items,
    nextCursor: row.items.length > n ? items.at(-1)._id : null,
  });
}
