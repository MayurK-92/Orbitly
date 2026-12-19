import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Heart, MessageCircle, Pencil, Activity } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Avatar,
  Modal,
  api,
  useAction,
  useAuth,
  useResource,
  Loading,
  Retry,
} from "./client";
export default function Profile({ name, compact = false }) {
  const { user } = useAuth(),
    [editing, set] = useState(false);
  const q = useResource(name ? "/users/" + name : null);
  if (!name)
    return (
      <section className="panel profile">
        <div className="cover" />
        <Avatar />
        <h2>Join SocialSphere</h2>
        <p>Share your moments and connect with the community.</p>
        <Link className="primary" to="/register">
          Create account
        </Link>
        <Link to="/login">Log in</Link>
      </section>
    );
  if (q.isPending) return <Loading />;
  if (q.error) return <Retry retry={q.refetch} error={q.error} />;
  const { user: person, stats } = q.data;
  return (
    <div className="stack">
      <section className="panel profile">
        <div className="cover" />
        <Avatar person={person} />
        <h2>{person.fullName}</h2>
        <small>@{name}</small>
        <p>{person.bio}</p>
        {compact ? (
          <Link to={"/profile/" + name}>View profile</Link>
        ) : (
          user?._id === person._id && (
            <button onClick={() => set(true)}>
              <Pencil /> Edit profile
            </button>
          )
        )}
      </section>
      <section className="panel stats">
        <h2 className="row">
          <Activity />
          Social activity
        </h2>
        {[
          [FileText, "Posts created", stats.posts],
          [Heart, "Likes received", stats.likes],
          [MessageCircle, "Comments received", stats.comments],
        ].map(([Icon, label, count]) => (
          <div className="row" key={label}>
            <Icon />
            {label}
            <strong className="end">{count}</strong>
          </div>
        ))}
      </section>
      {editing && <Editor person={person} close={() => set(false)} />}
    </div>
  );
}
function Editor({ person, close }) {
  const cache = useQueryClient(),
    [busy, run] = useAction();
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!data.get("avatar").size) data.delete("avatar");
    run(async () => {
      const value = await api.patch("/users/me", data);
      cache.setQueryData(["session"], value);
      toast.success("Profile updated");
      close();
    });
  }
  return (
    <Modal title="Edit profile" close={close}>
      <form className="stack" onSubmit={submit}>
        <label>
          Full name
          <input
            name="fullName"
            defaultValue={person.fullName}
            required
            maxLength="60"
          />
        </label>
        <label>
          Bio
          <textarea name="bio" defaultValue={person.bio} maxLength="200" />
        </label>
        <label>
          Profile picture
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            name="avatar"
          />
        </label>
        <button disabled={busy} className="primary">
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>
    </Modal>
  );
}
