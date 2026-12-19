import { useEffect, useRef } from "react";
import { MessagesSquare } from "lucide-react";
import { Loading, Retry, usePages } from "./client";
import Post from "./Post";
export default function Feed({ params }) {
  const q = usePages("/posts", params),
    ref = useRef();
  const { hasNextPage, isFetching, fetchNextPage, isError } = q;
  useEffect(() => {
    if (!hasNextPage || isFetching || isError || !window.IntersectionObserver)
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) fetchNextPage();
      },
      { rootMargin: "200px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [hasNextPage, isFetching, fetchNextPage, isError]);
  if (q.isPending)
    return (
      <>
        <Loading />
        <Loading />
      </>
    );
  const items = [
    ...new Map(
      q.data?.pages.flatMap((page) => page.items.map((p) => [p._id, p])),
    ).values(),
  ];
  return (
    <>
      {items.map((post) => (
        <Post key={post._id} post={post} />
      ))}
      {q.error ? (
        <Retry retry={q.refetch} error={q.error} />
      ) : hasNextPage ? (
        <button ref={ref} disabled={isFetching} onClick={() => fetchNextPage()}>
          {isFetching ? "Loading…" : "Load more"}
        </button>
      ) : items.length ? (
        <small className="center">You’re all caught up</small>
      ) : (
        <section className="panel center empty">
          <MessagesSquare />
          <h2>{params.search ? "No matching posts" : "No posts yet"}</h2>
          <p>
            {params.search
              ? "Try another name or keyword."
              : "Share a moment to start the conversation."}
          </p>
        </section>
      )}
    </>
  );
}
