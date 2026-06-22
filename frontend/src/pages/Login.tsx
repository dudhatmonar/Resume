import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import "./Auth.css";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async () => {
    try {
      const res = await api.post("/auth/login", {
        email,
        password,
      });

      localStorage.setItem(
        "token",
        res.data.access_token
      );

      navigate("/dashboard");
    } catch (error) {
      alert("Login Failed");
    }
  };

  return (
  <div className="auth-container">
    <div className="auth-card">

      <h2 className="auth-title">
        Welcome Back
      </h2>

      <p className="auth-subtitle">
        Login to AI Resume Screening System
      </p>

      <input
        className="auth-input"
        placeholder="Email"
        onChange={(e) => setEmail(e.target.value)}
      />

      <input
        className="auth-input"
        type="password"
        placeholder="Password"
        onChange={(e) => setPassword(e.target.value)}
      />

      <button
        className="auth-button"
        onClick={handleLogin}
      >
        Login
      </button>

      <div className="auth-footer">
        Don't have an account?{" "}
        <Link to="/register">
          Register
        </Link>
      </div>

    </div>
  </div>
);
}

export default Login;