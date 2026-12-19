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
try {
  await mongoose.connect(env.MONGODB_URI);
  await Promise.all([User.init(), Post.init()]);
  server.listen(env.PORT || 5000, () =>
    console.log("SocialSphere API listening on", env.PORT || 5000),
  );
} catch {
  console.error("MongoDB initialization failed");
  process.exit(1);
}
