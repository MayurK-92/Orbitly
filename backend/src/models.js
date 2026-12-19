import mongoose from "mongoose";
const { Schema } = mongoose;
const image = { url: String, publicId: String };
const identity = {
  type: String,
  required: true,
  unique: true,
  trim: true,
  lowercase: true,
};
export const User = mongoose.model(
  "User",
  new Schema(
    {
      fullName: { type: String, required: true, maxlength: 60 },
      username: identity,
      email: { ...identity, select: false },
      password: { type: String, select: false, required: true },
      bio: { type: String, default: "", maxlength: 200 },
      avatar: image,
    },
    { timestamps: true },
  ),
);
const ref = { type: Schema.Types.ObjectId, ref: "User", required: true };
const actor = {
  user: ref,
  username: String,
  createdAt: { type: Date, default: Date.now },
};
const post = new Schema(
  {
    author: ref,
    content: { type: String, maxlength: 2000 },
    image,
    likes: [actor],
    comments: [
      { ...actor, text: { type: String, required: true, maxlength: 500 } },
    ],
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);
for (const prefix of [
  {},
  { author: 1 },
  { likesCount: -1 },
  { commentsCount: -1 },
])
  post.index({ ...prefix, createdAt: -1, _id: -1 });
export const Post = mongoose.model("Post", post);
