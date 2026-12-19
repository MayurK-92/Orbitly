import multer from "multer";
import sharp from "sharp";
import { v2 as cloud } from "cloudinary";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { check } from "./middleware.js";
const env = process.env;
export const local =
  env.NODE_ENV !== "production" && !env.CLOUDINARY_CLOUD_NAME;
cloud.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 5242880, fields: 4, fieldSize: 12000 },
});
export async function save(file) {
  if (!file) return;
  let bytes;
  try {
    const decoder = sharp(file.buffer, {
      limitInputPixels: 25000000,
      failOn: "warning",
    });
    const { format } = await decoder.metadata();
    if (["jpeg", "png", "webp"].includes(format))
      bytes = await decoder
        .rotate()
        .resize({
          width: 2048,
          height: 2048,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 86 })
        .toBuffer();
  } catch {
    /* reject corrupt images */
  }
  check(bytes, "Choose a valid JPEG, PNG or WebP image");
  if (local) {
    const publicId = randomUUID();
    await mkdir(".data", { recursive: true });
    await writeFile(".data/" + publicId + ".webp", bytes);
    return { publicId, url: "/media/" + publicId + ".webp" };
  }
  try {
    const result = await new Promise((resolve, reject) =>
      cloud.uploader
        .upload_stream({ folder: "socialsphere" }, (err, value) =>
          err ? reject(err) : resolve(value),
        )
        .end(bytes),
    );
    return { url: result.secure_url, publicId: result.public_id };
  } catch {
    check(false, "Image upload failed. Try again.", 502);
  }
}
export async function remove(image) {
  if (!image?.publicId) return;
  try {
    if (image.url.startsWith("/media/"))
      await unlink(".data/" + image.publicId + ".webp");
    else await cloud.uploader.destroy(image.publicId, { invalidate: true });
  } catch {
    console.warn("Image cleanup failed", image.publicId);
  }
}
