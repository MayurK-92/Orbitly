import { useEffect, useRef, useState } from "react";
import { ImagePlus, Smile, Send, X } from "lucide-react";
import toast from "react-hot-toast";
import { Avatar, api, useAction, useAuth } from "./client";
export default function Composer({ published }) {
  const { guard, user } = useAuth(),
    [text, set] = useState(""),
    [file, pick] = useState(),
    [preview, show] = useState(),
    [emoji, toggle] = useState(false),
    [busy, run] = useAction();
  const input = useRef(),
    photo = useRef();
  useEffect(() => {
    const box = input.current;
    box.style.height = "auto";
    box.style.height = box.scrollHeight + "px";
  }, [text]);
  useEffect(() => {
    if (!file) {
      show(null);
      return;
    }
    const url = URL.createObjectURL(file);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function submit() {
    if (!guard()) return;
    if (!file && !text.trim()) return toast.error("Add text or an image");
    const body = new FormData();
    body.append("content", text);
    if (file) body.append("image", file);
    run(async () => {
      await api.post("/posts", body);
      set("");
      pick(null);
      toggle(false);
      toast.success("Post published");
      published();
    });
  }
  return (
    <section className="panel composer">
      <h2>Create Post</h2>
      <div className="row write">
        <Avatar person={user} />
        <textarea
          disabled={busy}
          id="compose"
          rows="1"
          ref={input}
          placeholder="What's on your mind?"
          maxLength="2000"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {preview && (
        <div className="preview">
          <img src={preview} alt="Selected photo" />
          <button aria-label="Remove image" onClick={() => pick(null)}>
            <X />
          </button>
        </div>
      )}
      {emoji && (
        <div className="emoji">
          {Array.from("😀😂😍🥳😎🤔😊🙌👏💙🔥✨🌍🚀").map((x) => (
            <button
              key={x}
              onClick={() => {
                if (text.length + x.length <= 2000) set(text + x);
                toggle(false);
                input.current.focus();
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      <div className="row tools">
        <input
          hidden
          type="file"
          ref={photo}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = "";
            if (f?.size > 5242880) return toast.error("Maximum size is 5 MB");
            if (f) pick(f);
          }}
        />
        <button
          disabled={busy}
          aria-label="Add photo"
          onClick={() => guard() && photo.current.click()}
        >
          <ImagePlus />
          <span>Photo</span>
        </button>
        <button aria-label="Choose emoji" onClick={() => toggle(!emoji)}>
          <Smile />
          <span>Emoji</span>
        </button>
        <small className="end">{text.length}/2000</small>
        <button onClick={submit} className="primary" disabled={busy}>
          {busy ? (file ? "Uploading…" : "Publishing…") : "Post"}
          <Send />
        </button>
      </div>
    </section>
  );
}
