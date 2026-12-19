import { useState } from "react";
import {
  Ellipsis,
  Heart,
  MessageCircle,
  Send,
  Share2,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  api,
  Identity,
  Loading,
  media,
  Modal,
  Retry,
  useAction,
  useAuth,
  usePages,
  useResource,
} from "./client";
export function Details({ id }) {
  const q = useResource("/posts/" + id);
  return q.isPending ? (
    <Loading />
  ) : q.error ? (
    <Retry error={q.error} retry={q.refetch} />
  ) : (
    <Post post={q.data} detail />
  );
}
export default function Post({ post: p, detail = false }) {
  const { user, guard } = useAuth(),
    navigate = useNavigate();
  const [modal, open] = useState(""),
    [expanded, expand] = useState(false),
    [comments, toggle] = useState(detail),
    [pending, set] = useState(null),
    [busy, run] = useAction();
  const path = "/posts/" + p._id,
    liked = pending?.liked ?? p.liked;
  async function like() {
    if (!guard()) return;
    set({ liked: !liked, count: p.likesCount + (liked ? -1 : 1) });
    await run(() =>
      api.request({ method: liked ? "delete" : "put", url: path + "/like" }),
    );
    set(null);
  }
  async function share() {
    const url = location.origin + path;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      window.prompt("Copy post link", url);
    }
  }
  const close = () => open("");
  return (
    <article className="panel">
      <div className="row">
        <Identity person={p.author} date={p.createdAt} />
        <button
          className="end"
          aria-label="Post options"
          onClick={() => open("Post options")}
        >
          <Ellipsis />
        </button>
      </div>
      {p.content && (
        <p>
          {expanded ? p.content : p.content.slice(0, 300)}
          {p.content.length > 300 && (
            <button onClick={() => expand(!expanded)}>
              {expanded ? "Show Less" : "… Read More"}
            </button>
          )}
        </p>
      )}
      {p.image?.url && (
        <button className="photo" onClick={() => open("Photo")}>
          <img
            loading="lazy"
            src={media(p.image.url)}
            alt={"Photo by " + p.author.fullName}
          />
        </button>
      )}
      <div className="row actions">
        <div className={"row " + (liked ? "liked" : "")}>
          <button
            disabled={busy}
            aria-label={liked ? "Unlike" : "Like"}
            onClick={like}
          >
            <Heart fill={liked ? "currentColor" : "none"} />
          </button>
          <button aria-label="View likes" onClick={() => open("Likes")}>
            {pending?.count ?? p.likesCount}
          </button>
        </div>
        <button aria-label="Comments" onClick={() => toggle(!comments)}>
          <MessageCircle />
          {p.commentsCount}
        </button>
        <button className="end" onClick={share}>
          <Share2 />
          Share
        </button>
      </div>
      {comments && <Members path={path} />}
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Photo" ? (
            <img className="full" src={media(p.image.url)} alt="Post preview" />
          ) : modal === "Likes" ? (
            <Members path={path} likes />
          ) : modal === "Delete post?" ? (
            <>
              <p>This will permanently remove the post and its comments.</p>
              <button
                className="danger"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.delete(path);
                    close();
                    toast.success("Post deleted");
                    if (detail) navigate("/");
                  })
                }
              >
                Delete permanently
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  share();
                  close();
                }}
              >
                <Share2 /> Copy link
              </button>
              {user?._id === p.author._id && (
                <button className="danger" onClick={() => open("Delete post?")}>
                  <Trash2 /> Delete post
                </button>
              )}
            </>
          )}
        </Modal>
      )}
    </article>
  );
}
function Members({ path, likes = false }) {
  const { user, guard } = useAuth(),
    url = path + (likes ? "/likes" : "/comments"),
    q = usePages(url);
  const [text, set] = useState(""),
    [sending, send] = useState(""),
    [busy, run] = useAction();
  async function submit(e) {
    e.preventDefault();
    if (!guard() || !text.trim()) return;
    send(text);
    await run(async () => {
      await api.post(url, { text });
      send("");
      set("");
    });
    send("");
  }
  const rows = q.data?.pages.flatMap((page) => page.items) || [];
  return (
    <div className="stack members">
      {!likes && (
        <form className="row" onSubmit={submit}>
          <input
            aria-label="Comment"
            placeholder="Write a comment…"
            maxLength="500"
            value={sending ? "" : text}
            disabled={busy}
            onChange={(e) => set(e.target.value)}
          />
          <button disabled={busy} aria-label="Send comment">
            <Send />
          </button>
        </form>
      )}
      {sending && (
        <div>
          <Identity person={user} />
          <p>{sending} · Sending…</p>
        </div>
      )}
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <Retry retry={q.refetch} error={q.error} />
      ) : (
        !rows.length &&
        !sending && (
          <small>{likes ? "No likes yet" : "Start the conversation"}</small>
        )
      )}
      {rows.map((row) => (
        <div key={row._id}>
          <div className="row">
            <Identity person={row.user} date={likes ? null : row.createdAt} />
            {!likes && row.user._id === user?._id && (
              <button
                className="end"
                disabled={busy}
                aria-label="Delete comment"
                onClick={() => run(() => api.delete(url + "/" + row._id))}
              >
                <Trash2 />
              </button>
            )}
          </div>
          {!likes && <p>{row.text}</p>}
        </div>
      ))}
      {q.hasNextPage && (
        <button disabled={q.isFetching} onClick={() => q.fetchNextPage()}>
          View more {likes ? "likes" : "comments"}
        </button>
      )}
    </div>
  );
}
