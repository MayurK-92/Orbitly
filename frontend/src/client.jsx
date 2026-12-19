import { createContext, useContext, useEffect, useState, useRef } from "react";
import axios from "axios";
import {
  useQueryClient,
  useQuery,
  useInfiniteQuery,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import { io } from "socket.io-client";
import { Link, useNavigate } from "react-router-dom";
import { UserRound, X } from "lucide-react";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  headers: { "X-SocialSphere": "1" },
});
api.interceptors.response.use(
  (r) => r.data.data,
  (e) =>
    Promise.reject(
      new Error(
        e.response?.data?.message || "Connection failed. Please retry.",
      ),
    ),
);
export const media = (url) =>
  url?.startsWith("/")
    ? new URL(api.defaults.baseURL, location.origin).origin + url
    : url;
const Context = createContext(null);
export const useAuth = () => useContext(Context);
export function Session({ children }) {
  const cache = useQueryClient(),
    navigate = useNavigate();
  const {
    data: user,
    isPending,
    error,
    refetch,
  } = useQuery({ queryKey: ["session"], queryFn: () => api.get("/auth/me") });
  useEffect(() => {
    const socket = io(import.meta.env.VITE_SOCKET_URL);
    let timer;
    function refresh() {
      clearTimeout(timer);
      timer = setTimeout(
        () => cache.invalidateQueries({ queryKey: ["public"] }),
        150,
      );
    }
    socket.on("connect", refresh).on("changed", refresh);
    return () => {
      clearTimeout(timer);
      socket.disconnect();
    };
  }, [cache]);
  function sign(value) {
    cache.removeQueries({ queryKey: ["public"] });
    cache.setQueryData(["session"], value);
    navigate("/");
  }
  function guard() {
    if (!user) {
      toast("Log in to join the conversation");
      navigate("/login");
      return false;
    }
    return true;
  }
  if (isPending) return <Loading />;
  if (error) return <Retry retry={refetch} error={error} />;
  return (
    <Context.Provider value={{ user, guard, sign }}>
      {children}
    </Context.Provider>
  );
}
export function usePages(url, params = {}) {
  return useInfiniteQuery({
    queryKey: ["public", url, params],
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      api.get(url, { params: { ...params, cursor: pageParam } }),
    getNextPageParam: (p) => p.nextCursor,
  });
}
export function useResource(url) {
  return useQuery({
    queryKey: ["public", url],
    queryFn: () => api.get(url),
    enabled: !!url,
  });
}
export function useAction() {
  const [busy, set] = useState(false),
    cache = useQueryClient();
  async function run(fn) {
    if (busy) return;
    set(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e.message);
    } finally {
      await cache.invalidateQueries({ queryKey: ["public"] });
      set(false);
    }
  }
  return [busy, run];
}
export function Loading() {
  return <div className="panel skeleton" role="status" aria-label="Loading" />;
}
export function Retry({ error, retry }) {
  return (
    <div className="panel center">
      {error.message}
      <button onClick={() => retry()}>Retry</button>
    </div>
  );
}
export function Avatar({ person }) {
  return (
    <span className="avatar">
      {person?.avatar?.url ? (
        <img loading="lazy" src={media(person.avatar.url)} alt="" />
      ) : person ? (
        person.fullName
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => x[0])
          .join("")
          .toUpperCase()
      ) : (
        <UserRound />
      )}
    </span>
  );
}
export function Identity({ person, date }) {
  return (
    <Link className="identity row" to={"/profile/" + person.username}>
      <Avatar person={person} />
      <span>
        <strong>{person.fullName}</strong>
        <small>
          @{person.username}
          {date && (
            <>
              {" "}
              · <Time date={date} />
            </>
          )}
        </small>
      </span>
    </Link>
  );
}
function Time({ date }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 60000);
    return () => clearInterval(t);
  }, []);
  const elapsed = (Date.now() - Date.parse(date)) / 1000;
  const [scale, unit] =
    elapsed >= 86400
      ? [86400, "day"]
      : elapsed >= 3600
        ? [3600, "hour"]
        : [60, "minute"];
  return (
    <time title={new Date(date).toLocaleString()}>
      {elapsed < 60
        ? "Just now"
        : new Intl.RelativeTimeFormat("en").format(
            -Math.floor(elapsed / scale),
            unit,
          )}
    </time>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="row">
        <h2>{title}</h2>
        <button className="end" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
