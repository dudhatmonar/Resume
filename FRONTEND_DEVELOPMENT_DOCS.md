# Resume ATS Frontend Development Documentation

## Table of Contents
1. [System Overview](#system-overview)
2. [Backend API Endpoints](#backend-api-endpoints)
3. [Data Models & Types](#data-models--types)
4. [Authentication Flow](#authentication-flow)
5. [Core Features & Component Structure](#core-features--component-structure)
6. [Data Flow Architecture](#data-flow-architecture)
7. [Component Breakdown](#component-breakdown)
8. [Error Handling Strategy](#error-handling-strategy)
9. [State Management](#state-management)
10. [User Workflows](#user-workflows)

---

## System Overview

**Application Type**: AI-Powered Resume ATS (Applicant Tracking System)

**Purpose**: 
- Help recruiters/HR manage job postings
- Accept candidate resume uploads
- Automatically extract resume data (name, email, phone, skills)
- Match candidates to job positions
- Score and rank candidates based on skill matching
- Track candidate status through hiring pipeline

**Tech Stack**:
- Frontend: React + TypeScript + Vite
- Backend: FastAPI (Python)
- Database: Supabase (PostgreSQL)
- Authentication: JWT tokens

---

## Backend API Endpoints

### 1. Authentication Module (`/auth`)

#### Endpoint: POST `/auth/register`
**Purpose**: User registration (create recruiter/HR account)
```
Request Body:
{
  "name": string (required),
  "email": string (required, valid email),
  "password": string (required)
}

Response Success (200):
{
  "message": "User Registered",
  "data": {
    "id": string (user ID),
    "name": string,
    "email": string,
    ...
  }
}

Response Error (500):
{
  "detail": string (error message)
}
```

#### Endpoint: POST `/auth/login`
**Purpose**: User login and get JWT token
```
Request Body:
{
  "email": string (required, valid email),
  "password": string (required)
}

Response Success (200):
{
  "access_token": string (JWT token),
  "token_type": "bearer"
}

Response Error (401):
{
  "detail": "Invalid credentials"
}
```

#### Endpoint: GET `/auth/me`
**Purpose**: Get current authenticated user info
```
Headers:
Authorization: Bearer {access_token}

Response Success (200):
{
  "user": {
    "user_id": string,
    "email": string,
    ...
  }
}

Response Error (401):
{
  "detail": "Not authenticated"
}
```

---

### 2. Jobs Module (`/jobs`)

#### Endpoint: POST `/jobs/`
**Purpose**: Create a new job posting
```
Request Body:
{
  "title": string (required, e.g., "Senior Python Developer"),
  "description": string (required, job description),
  "required_skills": string[] (required, e.g., ["Python", "React", "FastAPI"]),
  "experience_required": number (required, years of experience),
  "location": string (required, e.g., "New York")
}

Response Success (200):
{
  "id": string (auto-generated job ID),
  "title": string,
  "description": string,
  "required_skills": string[],
  "experience_required": number,
  "location": string,
  "created_at": timestamp
}

Response Error (400/500):
{
  "detail": string
}
```

#### Endpoint: GET `/jobs/`
**Purpose**: Get all job postings
```
Response Success (200):
[
  {
    "id": string,
    "title": string,
    "description": string,
    "required_skills": string[],
    "experience_required": number,
    "location": string,
    "created_at": timestamp
  },
  ...
]

Response Error (500):
{
  "detail": string
}
```

#### Endpoint: GET `/jobs/{job_id}`
**Purpose**: Get specific job details
```
URL Parameters:
- job_id: string (job ID to retrieve)

Response Success (200):
{
  "id": string,
  "title": string,
  "description": string,
  "required_skills": string[],
  "experience_required": number,
  "location": string,
  "created_at": timestamp
}

Response Error (404/500):
{
  "detail": string
}
```

#### Endpoint: PUT `/jobs/{job_id}`
**Purpose**: Update job posting
```
URL Parameters:
- job_id: string

Request Body:
{
  "title": string,
  "description": string,
  "required_skills": string[],
  "experience_required": number,
  "location": string
}

Response Success (200):
{
  "id": string,
  "title": string,
  ...
}

Response Error (404/500):
{
  "detail": string
}
```

#### Endpoint: DELETE `/jobs/{job_id}`
**Purpose**: Delete job posting
```
URL Parameters:
- job_id: string

Response Success (200):
{}

Response Error (404/500):
{
  "detail": string
}
```

---

### 3. Resumes Module (`/resumes`)

#### Endpoint: POST `/resumes/upload`
**Purpose**: Upload and parse resume file (PDF or DOCX)
```
Request: multipart/form-data
- file: File (PDF or DOCX file)

Processing:
1. Saves file to server
2. Extracts text based on file type
3. Runs AI extraction on text:
   - Extract candidate name
   - Extract email
   - Extract phone
   - Extract skills

Response Success (200):
{
  "message": "Resume Uploaded",
  "characters": number (total characters extracted)
}

Response includes automatic save to database with:
{
  "file_url": string (filename),
  "extracted_text": string (full resume text),
  "candidate_name": string (AI extracted),
  "email": string (AI extracted),
  "phone": string (AI extracted),
  "skills": string[] (AI extracted),
  "created_at": timestamp
}

Response Error (400/500):
{
  "detail": string
}
```

#### Endpoint: POST `/resumes/resume-summary`
**Purpose**: Generate AI summary of resume text
```
Request Body:
{
  "text": string (resume text to summarize)
}

Response Success (200):
{
  "status": "success",
  "data": {
    "summary": string (AI generated summary),
    ...
  }
}

Response Error (500):
{
  "detail": string
}
```

---

### 4. Matching Module (`/matching`)

#### Endpoint: POST `/matching/{job_id}/{resume_id}`
**Purpose**: Calculate match score between candidate and job
```
URL Parameters:
- job_id: string
- resume_id: string

Processing:
1. Fetches job by ID (gets required_skills)
2. Fetches resume by ID (gets candidate skills)
3. Compares skills and calculates match score
4. Saves result to candidate_scores table

Response Success (200):
{
  "candidate_name": string,
  "job_title": string,
  "match_score": number (0-100 percentage),
  "matched_skills": string[] (skills that match),
  "missing_skills": string[] (required but missing)
}

Response Error (400/500):
{
  "error": string
}

Match Score Calculation:
- match_score = (matched_skills_count / total_required_skills) * 100
- Example: If job requires ["Python", "React", "SQL"]
  and candidate has ["Python", "React", "Vue"]
  → 2 matches out of 3 required = 66.67%
```

#### Endpoint: GET `/matching/test`
**Purpose**: Test endpoint to verify matching service is running
```
Response (200):
{
  "message": "matching works"
}
```

---

### 5. Ranking Module (`/ranking`)

#### Endpoint: GET `/ranking/{job_id}`
**Purpose**: Get all candidates ranked by match score for a job
```
URL Parameters:
- job_id: string

Processing:
1. Queries candidate_scores table for given job_id
2. Orders by match_score descending (highest first)
3. Joins with resume data to get candidate names
4. Returns sorted list

Response Success (200):
[
  {
    "candidate_name": string,
    "match_score": number (0-100)
  },
  {
    "candidate_name": string,
    "match_score": number
  },
  ...
]
// Ordered from highest to lowest score

Response Error (500):
{
  "detail": string
}
```

---

### 6. ATS Module (`/ats`)

#### Endpoint: PATCH `/ats/status/{resume_id}`
**Purpose**: Update candidate status in hiring pipeline
```
URL Parameters:
- resume_id: string

Request Body:
{
  "status": string (one of: "Applied", "Screening", "Shortlisted", "Interview", "Selected", "Rejected")
}

Response Success (200):
{
  "id": string,
  "resume_id": string,
  "status": string,
  "updated_at": timestamp
}

Response Error (400/500):
{
  "detail": string
}

Pipeline Stages:
1. Applied - Initial submission
2. Screening - Resume reviewed
3. Shortlisted - Passed initial screening
4. Interview - Invited to interview
5. Selected - Hired/Selected
6. Rejected - Not selected
```

---

## Data Models & Types

### User Model
```typescript
interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}
```

### Job Model
```typescript
interface Job {
  id: string;
  title: string;
  description: string;
  required_skills: string[];
  experience_required: number;
  location: string;
  created_at: string;
}
```

### Resume Model
```typescript
interface Resume {
  id: string;
  file_url: string;
  extracted_text: string;
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
  status: "Applied" | "Screening" | "Shortlisted" | "Interview" | "Selected" | "Rejected";
  created_at: string;
}
```

### Candidate Score Model (Match Result)
```typescript
interface CandidateScore {
  id: string;
  resume_id: string;
  job_id: string;
  match_score: number; // 0-100
  matched_skills: string[];
  missing_skills: string[];
  created_at: string;
}
```

### Auth Token
```typescript
interface AuthToken {
  access_token: string;
  token_type: "bearer";
}
```

### API Error Response
```typescript
interface ApiError {
  detail: string;
  status_code?: number;
}
```

---

## Authentication Flow

### Login Flow Diagram
```
User Input (Email + Password)
        ↓
POST /auth/login
        ↓
Validate Credentials
        ↓
Generate JWT Token
        ↓
Return {access_token, token_type}
        ↓
Store Token in localStorage/sessionStorage
        ↓
Set Authorization Header: "Bearer {token}"
        ↓
All Subsequent Requests Include Token
```

### Register Flow Diagram
```
User Input (Name, Email, Password)
        ↓
POST /auth/register
        ↓
Validate Email Format + Password Strength
        ↓
Hash Password + Save User
        ↓
Return User Data
        ↓
Redirect to Login
```

### Token Usage
```
Every Protected Endpoint Requires:
Header: {
  "Authorization": "Bearer eyJhbGc..."
}

If Token Invalid or Missing:
Response: 401 Unauthorized
Error: "Not authenticated"

Solution:
- Clear localStorage
- Redirect to Login page
- Prompt user to login again
```

---

## Core Features & Component Structure

### Feature 1: Authentication System

**Components Needed**:
1. `LoginPage.tsx` - User login interface
2. `RegisterPage.tsx` - New user registration
3. `ProtectedRoute.tsx` - Route guard component (already exists)
4. `AuthContext.tsx` - Auth state management (already exists)

**Functionality**:
- User registration with validation (email, password strength)
- User login with credential verification
- JWT token storage and management
- Auto-logout on token expiration
- Protected route access

---

### Feature 2: Job Management System

**Components Needed**:
1. `JobsList.tsx` - Display all job postings with filters/search
2. `JobDetail.tsx` - View detailed job information
3. `CreateJob.tsx` - Create new job posting (already exists, needs enhancement)
4. `EditJob.tsx` - Edit existing job posting
5. `JobCard.tsx` - Individual job card component
6. `DeleteJobModal.tsx` - Confirmation modal for job deletion

**Functionality**:
- Create new job postings with validation
- View all jobs in list/card format
- View detailed job information
- Edit job details
- Delete job postings
- Search/filter jobs by title, location, skills
- Sort by creation date or relevance

**Data Flow**:
```
JobsList Component
├─ Fetch: GET /jobs/
├─ Display: Job Cards
└─ Actions: View Detail, Edit, Delete

CreateJob Component
└─ Submit: POST /jobs/
  └─ Input: title, description, required_skills[], experience_required, location
  └─ Response: New Job with ID

JobDetail Component
├─ Fetch: GET /jobs/{job_id}
├─ Display: Full Job Information
└─ Actions: Edit, Delete, View Candidates

EditJob Component
├─ Fetch: GET /jobs/{job_id}
├─ Submit: PUT /jobs/{job_id}
└─ Actions: Save, Cancel
```

---

### Feature 3: Resume Management System

**Components Needed**:
1. `ResumeUpload.tsx` - File upload interface for resumes
2. `ResumeList.tsx` - Display all uploaded resumes
3. `ResumeDetail.tsx` - View extracted resume data
4. `ResumeCard.tsx` - Individual resume card
5. `ExtractedDataDisplay.tsx` - Show parsed resume info (name, email, phone, skills)
6. `ResumeSummary.tsx` - Display AI-generated resume summary

**Functionality**:
- Upload PDF or DOCX resume files
- Automatic parsing and data extraction (name, email, phone, skills)
- View extracted resume data
- Generate AI summary of resume
- Display candidate information
- Download or preview resume

**Data Flow**:
```
ResumeUpload Component
└─ Submit: POST /resumes/upload (multipart/form-data)
  ├─ File Processing (Server side)
  │  ├─ Extract text from PDF/DOCX
  │  ├─ AI Extract: name, email, phone, skills
  │  └─ Auto-save to database
  └─ Response: {message, characters_extracted}

ResumeList Component
├─ Manual Fetch: GET /resumes/ (endpoint needed - not yet implemented)
└─ Display: All Resumes with Candidate Info

ResumeDetail Component
├─ Display: Extracted data from Upload response
├─ POST /resumes/resume-summary (optional AI summary)
└─ Display: Name, Email, Phone, Skills, Summary
```

---

### Feature 4: Candidate Matching System

**Components Needed**:
1. `MatchCandidates.tsx` - Interface to select job and resumes for matching
2. `MatchResults.tsx` - Display match score and detailed matching info
3. `MatchCard.tsx` - Individual match result card
4. `MatchScoreBar.tsx` - Visual score indicator (progress bar)
5. `SkillComparison.tsx` - Show matched vs missing skills

**Functionality**:
- Match candidates to job openings
- Calculate match percentage based on skills
- Show matched skills (highlight in green)
- Show missing skills (highlight in red)
- Display candidate information with match score
- Batch matching (match multiple candidates to a job)

**Data Flow**:
```
MatchCandidates Component
├─ User selects: Job ID + Resume IDs
└─ For each Resume:
  └─ POST /matching/{job_id}/{resume_id}
    ├─ Server Fetches: Job Skills + Resume Skills
    ├─ Comparison Algorithm
    └─ Response: {
        candidate_name,
        job_title,
        match_score (0-100),
        matched_skills[],
        missing_skills[]
      }

MatchResults Component
├─ Display: Match Score (with visual bar)
├─ Display: Matched Skills (✓ Green)
├─ Display: Missing Skills (✗ Red)
├─ Display: Candidate Details
└─ Actions: Move to Ranking, Update Status
```

---

### Feature 5: Candidate Ranking System

**Components Needed**:
1. `RankingPage.tsx` - Main ranking/leaderboard page
2. `RankingList.tsx` - Ranked list of candidates for a job
3. `RankingCard.tsx` - Individual candidate rank card
4. `FilterOptions.tsx` - Filter by score threshold

**Functionality**:
- View candidates ranked by match score (highest first)
- Display candidate name and score
- Filter by minimum score threshold
- Select candidates for next stage (interviews, etc.)
- Bulk actions on multiple candidates

**Data Flow**:
```
RankingPage Component
├─ User selects: Job ID
└─ Fetch: GET /ranking/{job_id}
  ├─ Server Queries: candidate_scores table
  │  └─ Filter by job_id + Order by match_score DESC
  ├─ Join with: resumes table (for candidate names)
  └─ Response: [{candidate_name, match_score}, ...]

RankingList Component
├─ Display: Sorted candidates (top to bottom)
├─ Show: Candidate Name + Match Score
├─ Show: Ranking Number (1st, 2nd, 3rd, etc.)
└─ Actions: View Resume, Update Status, Contact
```

---

### Feature 6: ATS Pipeline (Status Tracking)

**Components Needed**:
1. `PipelinePage.tsx` - Kanban board or timeline view of hiring pipeline
2. `StatusColumn.tsx` - Column for each pipeline stage
3. `CandidateCard.tsx` - Card showing candidate with current status
4. `StatusUpdateModal.tsx` - Modal to change candidate status
5. `BulkStatusUpdate.tsx` - Update multiple candidates at once

**Functionality**:
- Track candidate through hiring pipeline stages
- Update candidate status (Applied → Screening → Shortlisted → Interview → Selected/Rejected)
- Visual pipeline view (Kanban board style)
- Filter candidates by status
- Bulk status updates
- Candidate history/audit trail

**Status Flow**:
```
Applied (Initial submission)
   ↓
Screening (Resume reviewed by AI/HR)
   ↓ (Meets criteria)
Shortlisted (Passed initial screening)
   ↓
Interview (Scheduled for interview)
   ↓ (Success)
Selected (Offer accepted/Hired)

        OR (at any stage)
   ↓
Rejected (Not moving forward)
```

**Data Flow**:
```
StatusUpdateModal Component
├─ User selects: New Status
└─ PATCH /ats/status/{resume_id}
  ├─ Request Body: {status: "New Status"}
  └─ Response: Updated resume with new status

PipelinePage Component
├─ Group Resumes by Status
├─ Display: 6 Columns (Applied, Screening, Shortlisted, Interview, Selected, Rejected)
├─ Each Column: CandidateCards sorted by score
└─ Drag & Drop (optional): Move cards between columns
```

---

## Data Flow Architecture

### Complete User Journey: Resume ATS

```
┌─────────────────────────────────────────────────────┐
│          RECRUITER USING SYSTEM                      │
└─────────────────────────────────────────────────────┘

PHASE 1: SETUP
└─ Register/Login
   └─ [Auth Context] Stores JWT Token
   └─ Protected Routes Enabled

PHASE 2: JOB CREATION
└─ Create Job
   └─ POST /jobs/
   └─ [Jobs Store] Saves Job ID
   └─ Job Available for Matching

PHASE 3: RECEIVE CANDIDATES
└─ Candidates Upload Resumes
   └─ POST /resumes/upload
   └─ AI Extraction (name, email, phone, skills)
   └─ Auto-Save to Database
   └─ [Resumes Store] New Resume Available

PHASE 4: MATCHING
└─ Match Candidates to Job
   └─ Select Job + Resume
   └─ POST /matching/{job_id}/{resume_id}
   └─ Calculate Match Score
   └─ Show Results (matched skills, missing skills)
   └─ [Matching Store] Save Match Result

PHASE 5: RANKING
└─ View Ranked Candidates
   └─ GET /ranking/{job_id}
   └─ Display: Candidates sorted by score
   └─ Top candidates shown first

PHASE 6: ATS PIPELINE
└─ Update Candidate Status
   └─ PATCH /ats/status/{resume_id}
   └─ Status: Applied → Screening → Shortlisted → Interview → Selected/Rejected
   └─ [ATS Store] Updates Candidate Status

PHASE 7: DECISION
└─ Select/Reject Candidates
   └─ View Full Resume + Match Details
   └─ Make Hiring Decision
```

---

### State Management Architecture

**Global States to Manage**:

1. **Auth State** (AuthContext)
   ```typescript
   {
     user: User | null,
     token: string | null,
     isAuthenticated: boolean,
     loading: boolean,
     error: string | null
   }
   ```

2. **Jobs State**
   ```typescript
   {
     jobs: Job[],
     selectedJob: Job | null,
     loading: boolean,
     error: string | null
   }
   ```

3. **Resumes State**
   ```typescript
   {
     resumes: Resume[],
     selectedResume: Resume | null,
     loading: boolean,
     error: string | null,
     uploadProgress: number
   }
   ```

4. **Matching State**
   ```typescript
   {
     matchResults: CandidateScore[],
     selectedMatch: CandidateScore | null,
     loading: boolean,
     error: string | null
   }
   ```

5. **Ranking State**
   ```typescript
   {
     rankedCandidates: {candidate_name, match_score}[],
     selectedJobId: string | null,
     loading: boolean,
     error: string | null
   }
   ```

6. **ATS State**
   ```typescript
   {
     candidates: Resume[],
     statusUpdates: {[resumeId]: string},
     loading: boolean,
     error: string | null
   }
   ```

---

## Component Breakdown

### Component Hierarchy

```
App.tsx
├─ Router Setup
├─ AuthContext Provider
├─ Theme Provider
│
└─ Routes
   ├─ /login → LoginPage.tsx
   │  └─ Form: email, password
   │  └─ Submit: POST /auth/login
   │  └─ Action: Save token → Redirect to /dashboard
   │
   ├─ /register → RegisterPage.tsx
   │  └─ Form: name, email, password
   │  └─ Submit: POST /auth/register
   │  └─ Action: Show success → Redirect to /login
   │
   ├─ /dashboard (Protected) → Dashboard.tsx
   │  ├─ Navbar.tsx (exists, shows: logo, nav links, user menu)
   │  └─ Tab Navigation:
   │     ├─ Tab 1: Jobs → JobsPage.tsx
   │     ├─ Tab 2: Resume Upload → ResumeUploadPage.tsx
   │     ├─ Tab 3: Matching → MatchingPage.tsx
   │     ├─ Tab 4: Ranking → RankingPage.tsx
   │     └─ Tab 5: Pipeline → PipelinePage.tsx
   │
   ├─ /jobs (Protected) → JobsPage.tsx
   │  ├─ Navbar
   │  ├─ Button: Create New Job
   │  ├─ JobsList.tsx
   │  │  ├─ Search Bar
   │  │  ├─ Filter Options
   │  │  └─ Grid of JobCard.tsx components
   │  │     ├─ Display: Title, Location, Skills, Experience
   │  │     ├─ Actions: View Detail, Edit, Delete
   │  │     └─ Click → JobDetail.tsx (Modal or Page)
   │  │
   │  ├─ CreateJob.tsx (already exists, needs UI improvements)
   │  │  └─ Form: title, description, skills, experience, location
   │  │
   │  └─ EditJob.tsx (Modal)
   │     └─ Pre-fill form with job data
   │
   ├─ /resumes (Protected) → ResumesPage.tsx
   │  ├─ Navbar
   │  ├─ ResumeUpload.tsx
   │  │  ├─ Drag & Drop Zone
   │  │  ├─ File Input (PDF, DOCX)
   │  │  ├─ Upload Progress Bar
   │  │  └─ Success Message with extracted data
   │  │
   │  └─ ResumeList.tsx
   │     ├─ Search Bar
   │     ├─ Filter Options
   │     └─ List of ResumeCard.tsx components
   │        ├─ Display: Candidate Name, Email, Phone, Skills, Status
   │        ├─ Actions: View Detail, Match, Download
   │        └─ Click → ResumeDetail.tsx
   │
   ├─ /matching (Protected) → MatchingPage.tsx
   │  ├─ Navbar
   │  ├─ Selection Panel
   │  │  ├─ Select Job (Dropdown)
   │  │  └─ Multi-select Resumes (Checkbox list)
   │  │
   │  ├─ Action Button: "Run Matching"
   │  │  └─ Calls: POST /matching/{job_id}/{resume_id} for each resume
   │  │
   │  └─ MatchResults.tsx
   │     └─ MatchCard.tsx (for each result)
   │        ├─ Candidate Name
   │        ├─ Match Score Bar
   │        ├─ Percentage (0-100%)
   │        ├─ Matched Skills (Green badges)
   │        ├─ Missing Skills (Red badges)
   │        └─ Actions: View Resume, Update Status
   │
   ├─ /ranking (Protected) → RankingPage.tsx
   │  ├─ Navbar
   │  ├─ Job Selector (Dropdown)
   │  ├─ Filter Panel (Min score threshold)
   │  │
   │  └─ RankingList.tsx
   │     └─ Sorted by match_score DESC
   │     └─ For each candidate: RankingCard.tsx
   │        ├─ Rank Number (1, 2, 3, ...)
   │        ├─ Candidate Name
   │        ├─ Match Score (Large number with color coding)
   │        └─ Actions: View Resume, Message, Update Status
   │
   └─ /pipeline (Protected) → PipelinePage.tsx
      ├─ Navbar
      ├─ Job Selector
      │
      └─ Kanban Board View (6 Columns)
         ├─ Applied
         ├─ Screening
         ├─ Shortlisted
         ├─ Interview
         ├─ Selected
         └─ Rejected
         
         Each Column Contains:
         └─ CandidateCard.tsx
            ├─ Candidate Name
            ├─ Match Score Badge
            ├─ Actions: View Resume, Change Status
            └─ Click → StatusUpdateModal.tsx
```

---

## Detailed Component Specifications

### Component 1: LoginPage.tsx
**Purpose**: User login interface
**Props**: None
**State**:
```typescript
{
  email: string,
  password: string,
  loading: boolean,
  error: string | null
}
```
**Data Flow**:
- User enters email + password
- Submit → POST /auth/login
- Response: {access_token, token_type}
- Store token in context/localStorage
- Redirect to /dashboard

**Error Handling**:
- Invalid credentials → Show error message
- Network error → Show retry button
- Validation error → Show inline error

---

### Component 2: RegisterPage.tsx
**Purpose**: New user registration
**Props**: None
**State**:
```typescript
{
  name: string,
  email: string,
  password: string,
  confirmPassword: string,
  loading: boolean,
  error: string | null,
  validationErrors: {field: string}[]
}
```
**Validations**:
- Name: Required, min 2 characters
- Email: Valid email format
- Password: Min 8 characters, contains uppercase, lowercase, number, special char
- Confirm password matches password

**Data Flow**:
- User fills form
- Submit → POST /auth/register
- Response: User created
- Show success message
- Redirect to /login

---

### Component 3: JobsPage.tsx
**Purpose**: Main jobs management page
**Props**: None
**State**: Uses global Jobs State
**Sub-components**:
- SearchBar (search by title/location)
- FilterPanel (filter by skills, experience, location)
- JobCard (individual job display)
- CreateJob modal
- EditJob modal

**Features**:
- List all jobs with pagination
- Search functionality
- Filter options
- Create new job button
- Edit/Delete actions on hover
- Click card → View details

---

### Component 4: CreateJob.tsx (Enhancement)
**Current**: Has form but missing validation and error handling
**Needs**:
```typescript
interface CreateJobState {
  title: string,
  description: string,
  skills: string, // User enters comma-separated
  experience: number,
  location: string,
  loading: boolean,
  errors: {field: string, message: string}[]
}
```

**Validation Rules**:
- title: Required, 3-100 characters
- description: Required, 20-2000 characters
- skills: Required, at least 1 skill
- experience: Required, 0-60 years
- location: Required

**On Submit**:
1. Validate form
2. Parse skills from comma-separated to array
3. POST /jobs/
4. Handle response/errors
5. Show success → Redirect to JobsList
6. Show error → Display error message

---

### Component 5: ResumeUpload.tsx
**Purpose**: Upload and parse resume files
**Props**: None
**State**:
```typescript
{
  file: File | null,
  uploading: boolean,
  uploadProgress: number,
  uploadedData: {
    message: string,
    characters: number,
    extracted: {
      candidate_name: string,
      email: string,
      phone: string,
      skills: string[]
    }
  } | null,
  error: string | null
}
```

**Features**:
- Drag & drop zone for files
- File input button (PDF/DOCX only)
- Progress bar during upload
- Display extracted data
- Show error if file invalid
- Clear button to upload another file

**File Validation**:
- Only accept .pdf or .docx
- Max file size: 10MB
- Show friendly error for invalid files

**Data Flow**:
1. User selects file
2. Validate file type/size
3. Show progress bar
4. POST /resumes/upload (multipart/form-data)
5. Server extracts data + saves to DB
6. Response: Show extracted info
7. User can view extracted data or upload another

---

### Component 6: ResumeList.tsx
**Purpose**: Display all uploaded resumes
**Props**: None
**State**:
```typescript
{
  resumes: Resume[],
  filteredResumes: Resume[],
  selectedResumes: string[], // For multi-select matching
  searchTerm: string,
  statusFilter: string | null,
  loading: boolean,
  error: string | null
}
```

**Features**:
- List all resumes
- Search by candidate name/email
- Filter by status
- Multi-select checkboxes
- Show extracted info (name, email, phone, skills)
- Click → View full details
- Actions: Match, Update Status, Download

**Note**: 
- GET /resumes/ endpoint needs to be created in backend
- Backend currently only has /resumes/upload (POST)

---

### Component 7: MatchingPage.tsx
**Purpose**: Match candidates to job openings
**Props**: None
**State**:
```typescript
{
  selectedJobId: string | null,
  selectedResumeIds: string[],
  matchResults: {
    resume_id: string,
    candidate_name: string,
    job_title: string,
    match_score: number,
    matched_skills: string[],
    missing_skills: string[]
  }[],
  loading: boolean,
  error: string | null
}
```

**Features**:
- Dropdown to select job
- Checkbox list to select multiple resumes
- "Run Matching" button
- Progress indicator while matching
- Display results with score bars
- Show matched skills (green)
- Show missing skills (red)
- Show candidate details
- Actions: View Resume, Move to Next Stage

**Data Flow**:
1. User selects job
2. User selects resumes (multi-select)
3. Click "Run Matching"
4. For each selected resume:
   - Call: POST /matching/{job_id}/{resume_id}
   - Collect result
5. Display all results sorted by score descending
6. User can take action on each result

---

### Component 8: RankingPage.tsx
**Purpose**: View candidates ranked by match score
**Props**: None
**State**:
```typescript
{
  selectedJobId: string | null,
  rankedCandidates: {
    candidate_name: string,
    match_score: number,
    rank: number
  }[],
  minScoreFilter: number,
  filteredCandidates: typeof rankedCandidates,
  loading: boolean,
  error: string | null
}
```

**Features**:
- Select job from dropdown
- Auto-fetch ranked candidates
- Display with rank number
- Show match score with color coding:
  - Green: 80-100%
  - Yellow: 50-79%
  - Red: 0-49%
- Filter by minimum score
- Show top candidates prominently
- Click candidate → View full details
- Actions: Send message, Update status, View resume

---

### Component 9: PipelinePage.tsx
**Purpose**: Kanban board view of hiring pipeline
**Props**: None
**State**:
```typescript
{
  selectedJobId: string | null,
  candidatesByStatus: {
    Applied: Resume[],
    Screening: Resume[],
    Shortlisted: Resume[],
    Interview: Resume[],
    Selected: Resume[],
    Rejected: Resume[]
  },
  loading: boolean,
  error: string | null
}
```

**Features**:
- 6 columns for each status
- Drag & drop candidates between columns
- Show candidate card in each column:
  - Name
  - Match score badge
  - Preview of skills
- Click card → View full details
- Right-click → Context menu for actions
- Filter by status
- Count of candidates in each column

**Optional Enhancement**:
- Implement drag & drop that auto-updates status via PATCH /ats/status/

---

## Error Handling Strategy

### Error Types & Responses

#### 1. Authentication Errors
```
Status: 401 Unauthorized

Causes:
- Missing token
- Invalid token
- Expired token

Handling:
1. Clear localStorage
2. Redirect to /login
3. Show: "Session expired. Please login again"

Implementation:
- Axios interceptor catches 401
- Automatically redirects
- Shows toast notification
```

#### 2. Validation Errors
```
Status: 400 Bad Request

Causes:
- Invalid email format
- Missing required fields
- Invalid data types

Handling:
1. Show error message in form
2. Highlight invalid field
3. Don't submit

Implementation:
- Client-side validation before submit
- Server validation on response
- Display field-specific errors
```

#### 3. Resource Not Found Errors
```
Status: 404 Not Found

Causes:
- Job doesn't exist
- Resume doesn't exist

Handling:
1. Show: "Resource not found"
2. Offer to go back
3. Show available resources

Implementation:
- Check if ID valid before API call
- Handle 404 response gracefully
```

#### 4. Server Errors
```
Status: 500 Internal Server Error

Causes:
- Database error
- File parsing error
- AI service error

Handling:
1. Show: "An error occurred. Please try again."
2. Log error for debugging
3. Offer retry button

Implementation:
- Catch all errors in try-catch
- Show user-friendly message
- Log full error to console
```

#### 5. Network Errors
```
Causes:
- No internet connection
- Server unreachable

Handling:
1. Show: "Network error. Check your connection."
2. Offer retry button

Implementation:
- Axios interceptor catches network errors
- Show error toast/modal
- Retry functionality
```

### Global Error Handling Pattern

```typescript
// In each component using API calls
try {
  setLoading(true);
  const response = await api.post('/endpoint', data);
  // Success handling
  setData(response.data);
} catch (error) {
  if (error.response?.status === 401) {
    // Handle auth error
    handleAuthError();
  } else if (error.response?.status === 400) {
    // Show validation errors
    setErrors(error.response.data.detail);
  } else if (error.response?.status === 404) {
    // Show not found error
    setError('Resource not found');
  } else if (error.response?.status >= 500) {
    // Show server error
    setError('Server error. Please try again later');
  } else {
    // Network or other error
    setError('An unexpected error occurred');
  }
} finally {
  setLoading(false);
}
```

---

## Form Validation Rules

### Login Form
```
Email:
- Required
- Valid email format (regex: /.+@.+\..+/)
- Error: "Please enter a valid email"

Password:
- Required
- Min length: 1 character
- Error: "Password is required"
```

### Register Form
```
Name:
- Required
- Min length: 2 characters
- Max length: 100 characters
- Only letters and spaces
- Error: "Name must be 2-100 characters"

Email:
- Required
- Valid email format
- Must not exist in database
- Error: "Email already registered"

Password:
- Required
- Min length: 8 characters
- Must contain: uppercase, lowercase, number, special character
- Error: "Password must contain uppercase, lowercase, number, special character"

Confirm Password:
- Required
- Must match password field
- Error: "Passwords do not match"
```

### Create Job Form
```
Title:
- Required
- Min length: 3 characters
- Max length: 100 characters
- Error: "Title must be 3-100 characters"

Description:
- Required
- Min length: 20 characters
- Max length: 2000 characters
- Error: "Description must be 20-2000 characters"

Required Skills:
- Required
- At least 1 skill
- Each skill: min 2, max 50 characters
- Error: "Add at least one skill"

Experience Required:
- Required
- Number: 0-60 years
- Must be positive integer
- Error: "Experience must be 0-60 years"

Location:
- Required
- Min length: 2 characters
- Max length: 100 characters
- Error: "Location must be 2-100 characters"
```

### Resume Upload Form
```
File:
- Required
- Type: .pdf or .docx only
- Max size: 10MB
- Error: "Only PDF and DOCX files allowed"
- Error: "File size must be less than 10MB"
```

---

## State Management Recommendations

### Option 1: Context API (Recommended for this app)
```typescript
// AuthContext.tsx
interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
  error: string | null;
}

// JobsContext.tsx
interface JobsContextType {
  jobs: Job[];
  createJob: (jobData: JobCreate) => Promise<void>;
  updateJob: (id: string, jobData: JobUpdate) => Promise<void>;
  deleteJob: (id: string) => Promise<void>;
  fetchJobs: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

// Similar for Resumes, Matching, Ranking, ATS
```

### Option 2: Redux (If app grows significantly)
- More complex but better for large state trees
- Good for time-travel debugging
- Better for multiple independent updates

### Recommendation
Start with **Context API** because:
1. Smaller app scope
2. Less boilerplate
3. Easier to understand
4. Can migrate to Redux later if needed

---

## User Workflows

### Workflow 1: Recruiter Onboarding
```
1. New recruiter visits app
2. Click "Register"
3. Enter: Name, Email, Password
4. Submit form
5. Validation checks
6. POST /auth/register
7. Success → Redirect to login
8. Click "Login"
9. Enter: Email, Password
10. POST /auth/login
11. Get token → Store in context
12. Redirect to /dashboard
13. See welcome message + navigation options
14. Choose action: Create Job, Upload Resumes, etc.
```

### Workflow 2: Create Job & Receive Candidates
```
1. Recruiter on Dashboard
2. Click "Create Job" tab
3. Fill form:
   - Title: "Senior React Developer"
   - Description: "We're looking for..."
   - Skills: "React, TypeScript, CSS"
   - Experience: 5 years
   - Location: "New York"
4. Click "Create Job"
5. Form validation ✓
6. POST /jobs/
7. Success → Show job card
8. Job now available for matching

Meanwhile, candidates upload resumes:
1. Candidate visits /dashboard (or direct link)
2. Click "Upload Resume"
3. Drag & drop or select file (PDF/DOCX)
4. AI automatically extracts:
   - Name: "John Doe"
   - Email: "john@example.com"
   - Phone: "+1234567890"
   - Skills: ["React", "JavaScript", "Node.js"]
5. Show extracted data
6. Candidate confirms
7. Resume saved to database
```

### Workflow 3: Match & Rank Candidates
```
1. Recruiter sees job: "Senior React Developer"
2. Resumes uploaded: John, Jane, Jack (3 candidates)
3. Click "Matching" tab
4. Select Job: "Senior React Developer"
5. Select Resumes: John ✓, Jane ✓, Jack ✓
6. Click "Run Matching"
7. For each candidate:
   - System compares job skills ["React", "TypeScript", "CSS"]
   - John has: ["React", "JavaScript"] → 2/3 = 66.7%
   - Jane has: ["React", "TypeScript", "Python"] → 2/3 = 66.7%
   - Jack has: ["React", "TypeScript", "CSS"] → 3/3 = 100%
8. Display results (sorted by score):
   - Jack: 100% ✓ (All skills match)
   - John: 66.7% (Missing TypeScript, CSS)
   - Jane: 66.7% (Missing CSS)
9. Click "View Ranking"
10. See ranked list with Jack at top
11. Decide to interview top candidates
```

### Workflow 4: Manage Pipeline (ATS)
```
1. Recruiter views Pipeline
2. Select Job: "Senior React Developer"
3. See Kanban board with 6 columns:
   Applied (3): Jack, John, Jane
   ↓
4. Recruiter reviews Jack's resume
   - Match: 100%
   - Skills: Perfect fit
5. Move Jack to "Screening"
   - PATCH /ats/status/{jack_id} → "Screening"
6. Review John's resume
   - Match: 66.7%
   - Missing skills
   - Move to "Rejected"
   - PATCH /ats/status/{john_id} → "Rejected"
7. Review Jane's resume
   - Match: 66.7%
   - Good potential
   - Move to "Screening"
   - PATCH /ats/status/{jane_id} → "Screening"

Current Pipeline:
Applied (1): [empty - all moved]
Screening (2): Jack, Jane
Shortlisted: [empty]
Interview: [empty]
Selected: [empty]
Rejected (1): John

8. Next week, HR does first interview:
   - Jack → "Interview"
   - PATCH /ats/status/{jack_id} → "Interview"

9. After interview feedback:
   - Jack → "Selected" (Offer sent)
   - PATCH /ats/status/{jack_id} → "Selected"
   
   - Jane → "Rejected" (Didn't perform well)
   - PATCH /ats/status/{jane_id} → "Rejected"
```

### Workflow 5: Edit Job Description
```
1. Recruiter on Jobs page
2. Find job: "Senior React Developer"
3. Click "Edit" button
4. Modal opens with pre-filled data
5. Update required skills: "React, TypeScript, CSS" → "React, TypeScript, CSS, Web3"
6. Click "Save"
7. PUT /jobs/{job_id}
8. Job updated
9. Next matching will use updated skills
```

---

## Data Types Reference

### TypeScript Interfaces (for Frontend)

```typescript
// Authentication
interface LoginFormData {
  email: string;
  password: string;
}

interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface AuthResponse {
  access_token: string;
  token_type: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

// Jobs
interface JobFormData {
  title: string;
  description: string;
  required_skills: string[];
  experience_required: number;
  location: string;
}

interface Job extends JobFormData {
  id: string;
  created_at: string;
}

// Resumes
interface ResumeUploadResponse {
  message: string;
  characters: number;
}

interface ExtractedData {
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
}

interface Resume extends ExtractedData {
  id: string;
  file_url: string;
  extracted_text: string;
  status: "Applied" | "Screening" | "Shortlisted" | "Interview" | "Selected" | "Rejected";
  created_at: string;
}

// Matching
interface MatchResult {
  candidate_name: string;
  job_title: string;
  match_score: number;
  matched_skills: string[];
  missing_skills: string[];
}

interface MatchRequest {
  job_id: string;
  resume_ids: string[];
}

// Ranking
interface RankedCandidate {
  candidate_name: string;
  match_score: number;
  rank?: number; // Calculated on frontend
}

// ATS
interface StatusUpdateRequest {
  resume_id: string;
  status: "Applied" | "Screening" | "Shortlisted" | "Interview" | "Selected" | "Rejected";
}

// API Response
interface ApiResponse<T> {
  data: T;
  message?: string;
  error?: string;
}

interface ApiError {
  detail: string;
  status_code?: number;
}
```

---

## Missing Backend Endpoints (Needs Implementation)

The following endpoints are referenced but not yet implemented:

### 1. GET `/resumes/` - Get all resumes
```
Response should return: Resume[]
Currently: No endpoint exists
Implementation needed: Query all resumes from database
```

### 2. GET `/resumes/{resume_id}` - Get specific resume
```
Response should return: Resume
Currently: No endpoint exists
Implementation needed: Get single resume by ID
```

### 3. UPDATE `/resumes/{resume_id}` - Update resume (e.g., for notes)
```
Currently: No endpoint exists
Implementation needed: Allow updating resume metadata
```

### 4. DELETE `/resumes/{resume_id}` - Delete resume
```
Currently: No endpoint exists
Implementation needed: Delete resume from database
```

### 5. Bulk operations
```
POST `/matching/bulk` - Match multiple resumes to job at once
POST `/ats/bulk-status` - Update status for multiple resumes
Currently: Not implemented
These would improve performance for bulk actions
```

---

## API Integration Setup (Frontend)

### Axios Configuration

```typescript
// File: frontend/src/api/axios.ts (already exists, ensure it has this structure)

import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 10000,
});

// Request interceptor to add token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear token and redirect to login
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
```

---

## Testing Strategy

### Unit Tests (Each Component)
```
- LoginPage: Test form validation, login submit, error handling
- RegisterPage: Test registration validation, password matching
- JobsList: Test API fetch, rendering, search/filter
- MatchingPage: Test candidate selection, matching logic
- RankingPage: Test ranking display, filtering
```

### Integration Tests
```
- Complete auth flow: Register → Login → Access protected routes
- Complete job flow: Create → List → Edit → Delete
- Complete matching flow: Upload → Match → Rank → Pipeline
```

### E2E Tests (Cypress/Playwright)
```
- User registers and logs in
- User creates a job
- Candidate uploads resume
- Recruiter matches candidates to job
- Recruiter ranks candidates
- Recruiter updates candidate status
```

---

## Performance Considerations

### Optimization Strategies

1. **Pagination for Lists**
   - Load 20 items per page
   - Implement "Load More" or pagination controls

2. **Lazy Loading**
   - Load components only when needed
   - Use React.lazy() for route components

3. **API Caching**
   - Cache job list (invalidate on create/update/delete)
   - Cache user data
   - Cache ranking results until new matches

4. **Image/File Optimization**
   - Compress uploaded files
   - Show thumbnails instead of full files

5. **State Optimization**
   - Don't store large objects in global state
   - Store only IDs and fetch details as needed

6. **Component Memoization**
   - Use React.memo for card components
   - Use useMemo for expensive calculations

---

## Summary

This documentation provides a complete blueprint for frontend development:

✅ **All 6 API Endpoint Groups Documented** (Auth, Jobs, Resumes, Matching, Ranking, ATS)
✅ **Complete Data Models & Types** (TypeScript interfaces)
✅ **Component Hierarchy & Structure** (Full component tree)
✅ **User Workflows** (Step-by-step user journeys)
✅ **Data Flow Architecture** (How data moves through app)
✅ **Error Handling Strategy** (For all error types)
✅ **Form Validation Rules** (All forms)
✅ **State Management** (Recommendations)
✅ **Missing Endpoints** (What backend needs)   

**Next Steps**:
1. Create components in the order: Auth → Jobs → Resumes → Matching → Ranking → ATS
2. Implement error handling for each API call
3. Set up context providers for state management
4. Add form validation on each form
5. Test each workflow end-to-end
