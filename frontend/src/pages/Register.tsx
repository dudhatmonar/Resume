import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";

function Register() {

  const navigate = useNavigate();

  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");

  const handleRegister = async () => {

    await api.post("/auth/register",{
      name,
      email,
      password
    });

    alert("Registered");

    navigate("/");
  };

  return (
    <div>

      <h1>Register</h1>

      <input
        placeholder="Name"
        onChange={(e)=>setName(e.target.value)}
      />

      <br /><br />

      <input
        placeholder="Email"
        onChange={(e)=>setEmail(e.target.value)}
      />

      <br /><br />

      <input
        type="password"
        placeholder="Password"
        onChange={(e)=>setPassword(e.target.value)}
      />

      <br /><br />

      <button onClick={handleRegister}>
        Register
      </button>

      <br /><br />

      <Link to="/">
        Login
      </Link>

    </div>
  );
}

export default Register;