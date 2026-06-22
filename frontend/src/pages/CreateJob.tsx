import { useState } from "react";
import api from "../api/axios";
import "./Auth.css";


function CreateJob() {

  const [title,setTitle] = useState("");
  const [description,setDescription] = useState("");
  const [skills,setSkills] = useState("");
  const [experience,setExperience] = useState(0);
  const [location,setLocation] = useState("");

  const createJob = async () => {

    await api.post("/jobs/",{
      title,
      description,
      required_skills: skills.split(","),
      experience_required: experience,
      location
    });

    alert("Job Created");
  };

  return (
  <div className="create-job-page">

    <div className="page-header">
      <h1>Create New Job</h1>
      <p>
        Add a new position for AI-powered candidate screening
      </p>
    </div>

    <div className="job-form-grid">

      <div className="form-section">
        <h3>Job Details</h3>

        <input
          className="job-input"
          placeholder="Job Title"
          onChange={(e)=>setTitle(e.target.value)}
        />

        <textarea
          className="job-textarea"
          placeholder="Job Description"
          onChange={(e)=>setDescription(e.target.value)}
        />
      </div>

      <div className="form-section">
        <h3>Requirements</h3>

        <input
          className="job-input"
          placeholder="Python, React, FastAPI"
          onChange={(e)=>setSkills(e.target.value)}
        />

        <input
          className="job-input"
          type="number"
          placeholder="Experience (Years)"
          onChange={(e)=>
            setExperience(Number(e.target.value))
          }
        />

        <input
          className="job-input"
          placeholder="Location"
          onChange={(e)=>setLocation(e.target.value)}
        />
      </div>

    </div>

    <div className="btn-wrapper">
      <button
        className="create-btn"
        onClick={createJob}
      >
        Create Job
      </button>
    </div>

  </div>
);
}

export default CreateJob;