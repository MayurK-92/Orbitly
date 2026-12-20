import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import mongoose from "mongoose";
import sharp from "sharp";
process.env.JWT_SECRET = randomUUID();
process.env.CLIENT_URL = "http://localhost:5173";
process.env.NODE_ENV = "test";
delete process.env.CLOUDINARY_CLOUD_NAME;
const { default: app } = await import("../src/app.js");
const { User, Post } = await import("../src/models.js");
test("two-user social lifecycle", async (t) => {
  const uri = "mongodb://127.0.0.1:27017/orbitly_test_" + randomUUID();
  await mongoose.connect(uri);
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all([User.init(), Post.init()]);
  const guest = request(app),
    a = request.agent(app),
    b = request.agent(app);
  const write = (who, path, method = "post") =>
    who[method]("/api/" + path).set("X-Orbitly", "1");
  const get = async (who, path) =>
    (await who.get("/api/" + path).expect(200)).body.data;
  const account = (name) => ({
    fullName: name + " Name",
    username: name,
    email: name + "@example.org",
    password: "TestOnly!123",
    confirmPassword: "TestOnly!123",
  });
  await t.test(
    "registration, duplicates, authentication, cookie and CSRF",
    async () => {
      await guest.post("/api/posts").expect(403);
      await write(guest, "posts").expect(401);
      for (const [who, name] of [
        [a, "north"],
        [b, "south"],
      ]) {
        const data = account(name);
        await write(who, "auth/register").send(data).expect(201);
        await write(who, "auth/register")
          .send({ ...data, email: "other@example.org" })
          .expect(409);
        await write(who, "auth/register")
          .send({ ...data, username: "other" })
          .expect(409);
        await write(who, "auth/login")
          .send({ ...data, password: "not-valid" })
          .expect(401);
        const response = await write(who, "auth/login").send(data).expect(200);
        assert.match(response.headers["set-cookie"][0], /HttpOnly/);
        const me = await get(who, "auth/me");
        assert.equal(me.username, name);
        assert(!me.password && !me.email);
        assert.match(
          (await User.findById(me._id).select("+password")).password,
          /^\$2/,
        );
      }
    },
  );
  const png = await sharp({
    create: { width: 5, height: 6, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const create = () => write(a, "posts");
  await t.test("validate and persist all post formats", async () => {
    await create().send({}).expect(400);
    await create().send({ content: "  " }).expect(400);
    await create()
      .send({ content: "a".repeat(2001) })
      .expect(400);
    await create().attach("image", Buffer.from("fake"), "x.png").expect(400);
    await create().attach("image", Buffer.alloc(5242881), "x.jpg").expect(400);
    for (const content of ["", "with photo"]) {
      const {
        body: { data },
      } = await create()
        .field("content", content)
        .attach("image", png, "x.png")
        .expect(201);
      await guest.get(data.image.url).expect(200);
      await write(a, "posts/" + data._id, "delete").expect(200);
      await guest.get(data.image.url).expect(404);
    }
    for (let i = 0; i < 12; i++)
      await create()
        .send({ content: "moment " + i })
        .expect(201);
    await write(b, "posts").send({ content: "waves" }).expect(201);
  });
  const page = await get(guest, "posts"),
    post = page.items[4],
    path = "posts/" + post._id;
  await t.test(
    "public cursor pagination, search, restart and collections",
    async () => {
      assert.equal(page.items.length, 10);
      const next = await get(guest, "posts?cursor=" + page.nextCursor);
      assert.equal(
        new Set([...page.items, ...next.items].map((p) => p._id)).size,
        13,
      );
      for (const term of ["waves", "south", "south%20Name"])
        assert.equal(
          (await get(guest, "posts?search=" + term)).items.length,
          1,
        );
      assert.deepEqual(
        (await mongoose.connection.db.listCollections().toArray())
          .map((c) => c.name)
          .sort(),
        ["posts", "users"],
      );
      await mongoose.disconnect();
      await mongoose.connect(uri);
      assert.equal((await get(guest, path)).content, post.content);
    },
  );
  await t.test(
    "atomic likes, comments, owner checks, rankings, stats and logout",
    async () => {
      await write(b, path, "delete").expect(404);
      await Promise.all(
        [1, 2, 3].map(() => write(b, path + "/like", "put").expect(200)),
      );
      assert.equal((await get(b, path)).likesCount, 1);
      assert.equal(
        (await get(guest, path + "/likes")).items[0].username,
        "south",
      );
      await write(b, path + "/comments")
        .send({ text: " " })
        .expect(400);
      await write(b, path + "/comments")
        .send({ text: "beautiful" })
        .expect(201);
      const c = (await get(guest, path + "/comments")).items[0];
      assert.equal(c.user.username, "south");
      for (const sort of ["likes", "comments"])
        assert.equal(
          (await get(guest, "posts?sort=" + sort)).items[0]._id,
          post._id,
        );
      const stats = (await get(a, "users/me/stats")).stats;
      assert.equal(stats.posts, 12);
      assert.equal(stats.likes, 1);
      assert.equal(stats.comments, 1);
      await write(a, path + "/comments/" + c._id, "delete").expect(404);
      await write(b, path + "/comments/" + c._id, "delete").expect(200);
      await write(b, path + "/like", "delete").expect(200);
      const updated = await get(b, path);
      assert.equal(updated.commentsCount + updated.likesCount, 0);
      await write(a, path, "delete").expect(200);
      await guest.get("/api/" + path).expect(404);
      for (const list of ["comments", "likes"]) {
        assert.deepEqual(await get(guest, path + "/" + list), {
          items: [],
          nextCursor: null,
        });
      }
      await write(b, "auth/logout").expect(200);
      assert.equal(await get(b, "auth/me"), null);
    },
  );
});
