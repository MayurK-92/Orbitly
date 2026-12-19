import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";
import { api, useAuth } from "./client";
export default function Auth({ register = false }) {
  const { user, sign } = useAuth(),
    nav = useNavigate();
  const [show, toggle] = useState(false),
    [busy, set] = useState(false),
    [error, fail] = useState("");
  if (user) return <Navigate to="/" replace />;
  async function submit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (register && values.password !== values.confirmPassword)
      return fail("Passwords must match");
    set(true);
    fail("");
    try {
      if (register) {
        await api.post("/auth/register", values);
        toast.success("Account created. Please log in.");
        nav("/login");
      } else sign(await api.post("/auth/login", values));
    } catch (e) {
      fail(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <form className="panel stack auth" onSubmit={submit}>
      <img src="/sphere.svg" width="54" alt="" />
      <h1>{register ? "Create your account" : "Welcome back"}</h1>
      {register && (
        <>
          <label>
            Full name
            <input
              name="fullName"
              required
              maxLength="60"
              autoComplete="name"
            />
          </label>
          <label>
            Username
            <input
              name="username"
              pattern="[a-zA-Z0-9_]{3,24}"
              title="3–24 letters, numbers or underscores"
              autoComplete="username"
              required
            />
          </label>
        </>
      )}
      <label>
        Email address
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          type={show ? "text" : "password"}
          name="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength="8"
          placeholder="At least 8 characters"
          required
        />
      </label>
      {register && (
        <label>
          Confirm password
          <input
            type={show ? "text" : "password"}
            name="confirmPassword"
            autoComplete="new-password"
            required
          />
        </label>
      )}
      <button type="button" onClick={() => toggle(!show)}>
        {show ? <EyeOff /> : <Eye />}
        {show ? "Hide" : "Show"} password
      </button>
      {error && (
        <span className="danger" role="alert">
          {error}
        </span>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Please wait…" : register ? "Sign up" : "Log in"}
      </button>
      <Link to={register ? "/login" : "/register"}>
        {register
          ? "Already registered? Log in"
          : "New to SocialSphere? Sign up"}
      </Link>
    </form>
  );
}
