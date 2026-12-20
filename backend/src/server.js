import "dotenv/config";
import mongoose from "mongoose";
import { server } from "./app.js";
import { User, Post } from "./models.js";
const env = process.env;
if (!env.CLIENT_URL || !env.MONGODB_URI || !(env.JWT_SECRET?.length >= 32))
  throw Error(
    "Configure CLIENT_URL, MONGODB_URI and JWT_SECRET (32+ characters)",
  );
if (
  env.NODE_ENV === "production" &&
  (!env.CLIENT_URL.startsWith("https://") ||
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_SECRET ||
    !env.CLOUDINARY_API_KEY)
)
  throw Error("Production requires HTTPS and Cloudinary");
let stage = "connection";
try {
  await mongoose.connect(env.MONGODB_URI);
  stage = "collection and index setup";
  await Promise.all([User.init(), Post.init()]);
} catch (error) {
  // Driver messages can include connection details. Log only types and codes.
  const codes = new Set();
  function collect(err) {
    for (const code of [err?.name, err?.code, err?.codeName]) {
      if (code != null && /^[a-zA-Z0-9_]{1,64}$/.test(String(code)))
        codes.add(code);
    }
  }
  collect(error);
  collect(error.cause);
  for (const node of error.reason?.servers?.values?.() ?? []) {
    collect(node.error);
    collect(node.error?.cause);
  }
  console.error(`MongoDB ${stage} failed: ${[...codes].join(", ")}`);
  process.exit(1);
}
server.listen(env.PORT || 5000, () =>
  console.log("Orbitly API listening on", env.PORT || 5000),
);
