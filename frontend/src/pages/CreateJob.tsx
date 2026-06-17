import { useState } from "react";
import api from "../api/axios";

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
    <div>

      <h1>Create Job</h1>

      <input
        placeholder="Title"
        onChange={(e)=>setTitle(e.target.value)}
      />

      <br /><br />

      <textarea
        placeholder="Description"
        onChange={(e)=>setDescription(e.target.value)}
      />

      <br /><br />

      <input
        placeholder="Python,FastAPI,React"
        onChange={(e)=>setSkills(e.target.value)}
      />

      <br /><br />

      <input
        type="number"
        onChange={(e)=>
          setExperience(
            Number(e.target.value)
          )
        }
      />

      <br /><br />

      <input
        placeholder="Location"
        onChange={(e)=>setLocation(e.target.value)}
      />

      <br /><br />

      <button onClick={createJob}>
        Create
      </button>

    </div>
  );
}

export default CreateJob;