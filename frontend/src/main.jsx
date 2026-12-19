import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import {
  Home,
  Search,
  SquarePen,
  Files,
  UserRound,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  Plus,
} from "lucide-react";
import { api, Avatar, Session, useAuth } from "./client";
import Auth from "./Auth";
import Profile from "./Profile";
import Composer from "./Composer";
import Feed from "./Feed";
import { Details } from "./Post";
import "@fontsource-variable/inter";
import "./styles.css";
import "./responsive.css";
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10000 } },
});
const filters = [
  "All Posts",
  "Latest",
  "Most Liked",
  "Most Commented",
  "My Posts",
];
function App() {
  const { user, sign, guard } = useAuth(),
    nav = useNavigate(),
    { pathname } = useLocation();
  const [light, set] = useState(localStorage.theme === "light"),
    [menu, show] = useState(false),
    [query, type] = useState(""),
    [search, apply] = useState("");
  const profile = "/profile/" + user?.username;
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    const t = setTimeout(() => apply(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    show(false);
    window.scrollTo(0, 0);
    if (pathname !== "/search") {
      type("");
      apply("");
    }
  }, [pathname]);
  function action(path) {
    if (["/mine", profile, "create"].includes(path) && !guard()) return;
    if (path === "create") {
      nav("/");
      setTimeout(() => {
        const box = document.querySelector("#compose");
        box?.focus();
        box?.scrollIntoView({ block: "center" });
      }, 80);
    } else {
      nav(path);
      if (path === "/search") document.querySelector("#search").focus();
    }
  }
  const auth = ["/login", "/register"].includes(pathname);
  return (
    <>
      <header>
        <div className="shell row">
          <Link className="brand row" to="/">
            <img src="/sphere.svg" alt="" />
            SocialSphere
          </Link>
          <label className="row search">
            <Search />
            <input
              type="search"
              id="search"
              value={query}
              maxLength="100"
              onChange={(e) => {
                type(e.target.value);
                if (pathname !== "/search") nav("/search");
              }}
              placeholder="Search posts or people"
              aria-label="Search posts or people"
            />
          </label>
          <div className="row account">
            <button aria-label="Toggle theme" onClick={() => set(!light)}>
              {light ? <Moon /> : <Sun />}
            </button>
            {user ? (
              <>
                <button
                  aria-label="Account menu"
                  aria-expanded={menu}
                  onClick={() => show(!menu)}
                >
                  <Avatar person={user} />
                  <ChevronDown />
                </button>
                {menu && (
                  <div
                    className="panel stack menu"
                    onKeyDown={(e) => {
                      if (e.key === "Escape") show(false);
                    }}
                  >
                    <Link to={profile} onClick={() => show(false)}>
                      My profile
                    </Link>
                    <button
                      onClick={async () => {
                        try {
                          await api.post("/auth/logout");
                          show(false);
                          sign(null);
                        } catch (e) {
                          toast.error(e.message);
                        }
                      }}
                    >
                      <LogOut />
                      Log out
                    </button>
                  </div>
                )}
              </>
            ) : (
              <Link className="primary" to="/login">
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>
      {auth ? (
        <Auth key={pathname} register={pathname === "/register"} />
      ) : (
        <div className="shell layout">
          <nav>
            {[
              [Home, "Home", "/"],
              [Search, "Search", "/search"],
              [Plus, "Create", "create"],
              [Files, "My Posts", "/mine"],
              [UserRound, "Profile", profile],
            ].map(([Icon, label, path]) => (
              <button
                key={path}
                className={
                  (pathname === path ? "active " : "") +
                  (path === "create" ? "create" : "")
                }
                onClick={() => action(path)}
              >
                <Icon />
                <span>{label}</span>
              </button>
            ))}
            <button
              className="primary desktop"
              onClick={() => action("create")}
            >
              <SquarePen />
              Create Post
            </button>
          </nav>
          <main className="stack">
            <Routes>
              <Route path="/" element={<Timeline key="home" />} />
              <Route
                path="/mine"
                element={
                  user ? (
                    <Timeline mine />
                  ) : (
                    <Link to="/login">Log in to view your posts</Link>
                  )
                }
              />
              <Route
                path="/search"
                element={<Timeline key="search" search={search} />}
              />
              <Route path="/profile/:name" element={<Person />} />
              <Route path="/posts/:id" element={<Single />} />
              <Route
                path="*"
                element={<Link to="/">Page not found · Return home</Link>}
              />
            </Routes>
          </main>
          <aside>
            {!pathname.startsWith("/profile/") && (
              <Profile compact name={user?.username} />
            )}
          </aside>
        </div>
      )}
    </>
  );
}
function Single() {
  const { id } = useParams();
  return (
    <>
      <h1>Post</h1>
      <Details id={id} />
    </>
  );
}
function Person() {
  const { name } = useParams();
  return (
    <>
      <Profile name={name} />
      <h2>Posts by @{name}</h2>
      <Feed params={{ author: name }} />
    </>
  );
}
function Timeline({ mine, search }) {
  const [filter, select] = useState(0),
    { user, guard } = useAuth(),
    nav = useNavigate();
  const index = mine ? 4 : filter;
  function choose(i) {
    if (i === 4) {
      if (guard()) nav("/mine");
      return;
    }
    if (mine) nav("/", { state: { filter: i } });
    select(i);
  }
  const location = useLocation();
  useEffect(() => {
    select(location.state?.filter || 0);
  }, [location]);
  return (
    <>
      <h1>{mine ? "My Posts" : search !== undefined ? "Search" : "Social"}</h1>
      {search === undefined && !mine && (
        <Composer published={() => select(0)} />
      )}
      <div className="filters row">
        {filters.map((label, i) => (
          <button
            aria-pressed={index === i}
            className={index === i ? "selected" : ""}
            key={label}
            onClick={() => choose(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <Feed
        params={{
          sort: index === 2 ? "likes" : index === 3 ? "comments" : "latest",
          author: mine ? user.username : undefined,
          search,
        }}
      />
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <QueryClientProvider client={client}>
      <Session>
        <App />
      </Session>
      <Toaster
        position="top-center"
        toastOptions={{ style: { background: "#203354", color: "white" } }}
      />
    </QueryClientProvider>
  </BrowserRouter>,
);
