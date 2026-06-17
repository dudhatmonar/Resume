import { useEffect, useState } from "react";
import api from "../api/axios";

function Jobs() {

  const [jobs,setJobs] = useState<any[]>([]);

  useEffect(() => {

    loadJobs();

  },[]);

  const loadJobs = async () => {

    const res = await api.get("/jobs/");

    setJobs(res.data);
  };

  return (
    <div>

      <h1>Jobs</h1>

      {jobs.map((job)=>(
        <div key={job.id}>

          <h3>{job.title}</h3>

          <p>{job.location}</p>

          <hr />

        </div>
      ))}

    </div>
  );
}

export default Jobs;