import { Link } from "react-router-dom";

function Dashboard() {

  return (
    <div>

      <h1>AI Resume Screening Dashboard</h1>

      <Link to="/jobs">
        View Jobs
      </Link>

      <br /><br />

      <Link to="/jobs/create">
        Create Job
      </Link>

    </div>
  );
}

export default Dashboard; 