import "./Admin.css";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/client";

function AdminLogin() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [loading, setLoading] = useState(false);

  // Warm up backend server on page open so Render free tier wakes before Sign In
  useEffect(() => {
    api.get("/api/ping/").catch(() => {});
  }, []);

  const attemptLogin = async (cleanUsername, cleanPassword) => {
    return api.post("/api/auth/login/", {
      username: cleanUsername,
      password: cleanPassword,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setStatusNote("");

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError("Please enter your username and password.");
      return;
    }

    try {
      setLoading(true);
      let response;

      try {
        response = await attemptLogin(cleanUsername, password);
      } catch (firstErr) {
        const statusCode = firstErr.response?.status;
        // Retry once automatically if Render was still cold-starting (network timeout / 502-504)
        if (!firstErr.response || statusCode >= 502) {
          setStatusNote("Waking up server, retrying sign in...");
          await api.get("/api/ping/").catch(() => {});
          response = await attemptLogin(cleanUsername, password);
        } else {
          throw firstErr;
        }
      }

      localStorage.setItem("admin_access_token", response.data.access);
      localStorage.setItem("admin_refresh_token", response.data.refresh);

      navigate("/admin/dashboard");
    } catch (err) {
      setStatusNote("");
      const statusCode = err.response?.status;
      const serverDetail =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        err.response?.data?.message;

      if (statusCode === 429) {
        setError("Too many login attempts. Please wait a minute before trying again.");
      } else if (statusCode === 401 || statusCode === 400) {
        setError(serverDetail || "Invalid username or password.");
      } else if (statusCode === 403) {
        setError(serverDetail || "This account does not have administrator access.");
      } else if (statusCode >= 500) {
        setError(
          serverDetail
            ? `Server error (${statusCode}): ${serverDetail}`
            : `Server error (${statusCode}). Please wait a few seconds and try again.`
        );
      } else {
        setError("Unable to connect to the server. Please wait 15 seconds for the server to wake up and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <div className="admin-login-card">
        <Link to="/" className="admin-login-brand" title="Return to Yamuna Store">
          <div className="admin-login-mark">य</div>

          <div>
            <h1>Yamuna Store</h1>
            <p>ADMINISTRATION</p>
          </div>
        </Link>

        <div className="admin-login-heading">
          <span>STORE MANAGEMENT</span>
          <h2>Welcome back.</h2>
          <p>Sign in to manage your Yamuna Store.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="admin-form-group">
            <label htmlFor="admin-username">Username</label>

            <input
              id="admin-username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              placeholder="Enter your admin username"
            />
          </div>

          <div className="admin-form-group">
            <label htmlFor="admin-password">Password</label>

            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Enter your password"
            />
          </div>

          {statusNote && !error && (
            <p className="admin-login-error" style={{ background: "#fef3c7", color: "#92400e", borderColor: "#fde68a" }} role="status">
              {statusNote}
            </p>
          )}

          {error && (
            <p className="admin-login-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="admin-login-button"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="admin-login-footer">
          Yamuna Store · Vrindavan
        </p>
      </div>
    </main>
  );
}

export default AdminLogin;