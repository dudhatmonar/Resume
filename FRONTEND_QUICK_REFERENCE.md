# Frontend Development Quick Reference & Visual Guide

## Quick API Endpoint Reference

### AUTH ENDPOINTS
| Method | Endpoint | Purpose | Requires Auth |
|--------|----------|---------|---------------|
| POST | `/auth/register` | Register new user | ❌ No |
| POST | `/auth/login` | Login user | ❌ No |
| GET | `/auth/me` | Get current user | ✅ Yes |

### JOBS ENDPOINTS
| Method | Endpoint | Purpose | Requires Auth |
|--------|----------|---------|---------------|
| POST | `/jobs/` | Create job | ✅ Yes |
| GET | `/jobs/` | Get all jobs | ✅ Yes |
| GET | `/jobs/{job_id}` | Get single job | ✅ Yes |
| PUT | `/jobs/{job_id}` | Update job | ✅ Yes |
| DELETE | `/jobs/{job_id}` | Delete job | ✅ Yes |

### RESUMES ENDPOINTS
| Method | Endpoint | Purpose | Requires Auth | Input Type |
|--------|----------|---------|---------------|-----------:|
| POST | `/resumes/upload` | Upload resume file | ❌ No | Multipart |
| POST | `/resumes/resume-summary` | Get AI summary | ❌ No | JSON |
| GET | `/resumes/` | ⚠️ NOT IMPLEMENTED | - | - |

### MATCHING ENDPOINTS
| Method | Endpoint | Purpose | Input |
|--------|----------|---------|-------|
| POST | `/matching/{job_id}/{resume_id}` | Match candidate to job | URL params |
| GET | `/matching/test` | Test endpoint | - |

### RANKING ENDPOINTS
| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/ranking/{job_id}` | Get ranked candidates |

### ATS ENDPOINTS
| Method | Endpoint | Purpose | Input |
|--------|----------|---------|-------|
| PATCH | `/ats/status/{resume_id}` | Update candidate status | JSON |

---

## Component Checklist

### Phase 1: Authentication (Core Foundation)
```
□ LoginPage.tsx
  □ Email input field
  □ Password input field
  □ Submit button
  □ Error message display
  □ Loading state
  □ "Forgot password" link (optional)
  □ "Register" link

□ RegisterPage.tsx
  □ Name input field
  □ Email input field
  □ Password input field
  □ Confirm password field
  □ Form validation
  □ Submit button
  □ Error display
  □ Loading state
  □ "Login" link

□ ProtectedRoute.tsx (EXISTS - verify working)
  □ Check if user authenticated
  □ Redirect to login if not
  
□ AuthContext.tsx (EXISTS - may need enhancement)
  □ Store user, token
  □ Login/register functions
  □ Logout function
  □ Auth state management
```

### Phase 2: Dashboard & Navigation
```
□ Dashboard.tsx (Main hub after login)
  □ Welcome message
  □ Tab navigation (6 tabs)
  □ Tab 1: Jobs Management
  □ Tab 2: Resume Upload
  □ Tab 3: Matching
  □ Tab 4: Ranking
  □ Tab 5: Pipeline/ATS
  □ Tab 6: Settings (optional)

□ Navbar.tsx (EXISTS - verify styling)
  □ Logo/Brand
  □ Navigation links
  □ User profile menu
  □ Logout button
```

### Phase 3: Jobs Management
```
□ JobsPage.tsx
  □ Header with "Create New Job" button
  □ Search bar (by title, location)
  □ Filter panel
  □ Grid/list of jobs
  □ Loading state
  □ Empty state

□ JobCard.tsx
  □ Job title
  □ Location badge
  □ Skills display
  □ Experience requirement
  □ Created date
  □ Action buttons (View, Edit, Delete)
  □ Hover effects

□ CreateJob.tsx (EXISTS - needs enhancement)
  □ Form validation ✓
  □ Better UI/styling
  □ Success message
  □ Error handling
  □ Loading state

□ EditJob.tsx (Modal)
  □ Pre-fill form with job data
  □ Update form
  □ Save/Cancel buttons
  □ Validation
  □ Loading state

□ JobDetail.tsx (Modal or page)
  □ Full job description
  □ All details
  □ View candidates button
  □ Edit button
  □ Delete button
  □ Back button
```

### Phase 4: Resume Management
```
□ ResumeUpload.tsx
  □ Drag & drop zone
  □ File input button
  □ File type validation (PDF/DOCX only)
  □ File size validation (max 10MB)
  □ Upload progress bar
  □ Display extracted data:
    □ Candidate name
    □ Email
    □ Phone
    □ Skills (as badges/tags)
  □ Success message
  □ Error message
  □ Clear button to upload another

□ ResumeList.tsx
  □ Search bar (by name, email)
  □ Filter by status
  □ List/grid of resumes
  □ Multi-select checkboxes (for matching)
  □ Loading state
  □ Empty state
  □ Pagination (if many resumes)

□ ResumeCard.tsx
  □ Candidate name
  □ Email & phone
  □ Skills (as tags)
  □ Current status badge
  □ Match score (if available)
  □ Action buttons (View, Match, Message)
  □ Click → Open details

□ ResumeDetail.tsx (Modal)
  □ Full extracted data
  □ Full resume text
  □ Skills breakdown
  □ Contact information
  □ AI-generated summary (optional)
  □ Status badge
  □ Actions: Match, Update status
  □ Close button
```

### Phase 5: Matching System
```
□ MatchingPage.tsx
  □ Job selector (dropdown)
  □ Resume multi-select (checkbox list)
  □ "Run Matching" button
  □ Results section
  □ Loading indicator while matching
  □ Error message display
  □ Clear button to start over

□ MatchResults.tsx
  □ Sorted by match score (highest first)
  □ Loading skeleton while fetching
  □ No results message

□ MatchCard.tsx (for each result)
  □ Candidate name
  □ Job title
  □ Match score (large, colored)
  □ Score bar visual (0-100%)
  □ Matched skills (green badges)
  □ Missing skills (red badges)
  □ Action buttons:
    □ View Resume
    □ Move to Next Stage
    □ Message candidate
  □ Click → Expand details

□ SkillComparison.tsx (sub-component)
  □ Two columns: Job Required vs Candidate Has
  □ Match indicator per skill
  □ Percentage calculation display
```

### Phase 6: Ranking System
```
□ RankingPage.tsx
  □ Job selector (dropdown)
  □ Auto-fetch when job selected
  □ Filter panel (min score threshold)
  □ Loading state
  □ No data message

□ RankingList.tsx
  □ Sorted list (highest score first)
  □ Pagination if many candidates

□ RankingCard.tsx (for each candidate)
  □ Rank number (1st, 2nd, 3rd, etc.)
  □ Candidate name
  □ Match score (large, color-coded)
  □ Score percentage
  □ Visual score bar
  □ Action buttons:
    □ View Resume
    □ Send Message
    □ Update Status
  □ Color coding:
    □ Green: 80-100%
    □ Yellow: 50-79%
    □ Red: 0-49%
```

### Phase 7: ATS Pipeline
```
□ PipelinePage.tsx
  □ Job selector (dropdown)
  □ 6-column Kanban board:
    □ Applied
    □ Screening
    □ Shortlisted
    □ Interview
    □ Selected
    □ Rejected
  □ Drag & drop functionality (optional but recommended)
  □ Count of candidates per column
  □ Loading state

□ PipelineColumn.tsx (sub-component)
  □ Column header with stage name
  □ Count badge
  □ List of candidate cards

□ CandidateCard.tsx (in pipeline)
  □ Candidate name
  □ Match score badge
  □ Top 3 skills
  □ Hover actions:
    □ View Resume
    □ Change Status
  □ Drag handle (if drag-drop enabled)

□ StatusUpdateModal.tsx
  □ Current status display
  □ Status selector (6 options)
  □ Confirmation message
  □ Save/Cancel buttons
  □ Loader while saving
  □ Success message
```

### Phase 8: Shared Components
```
□ Loading.tsx
  □ Loading spinner
  □ Loading message

□ ErrorMessage.tsx
  □ Error icon
  □ Error text
  □ Retry button

□ ConfirmDialog.tsx
  □ Warning message
  □ Confirm/Cancel buttons
  □ For delete operations

□ SkillBadge.tsx
  □ Skill tag display
  □ Color coding (green for matched, red for missing)

□ ScoreBar.tsx
  □ Progress bar showing score (0-100%)
  □ Color based on score range
  □ Percentage text

□ Toast/Notification.tsx
  □ Success notifications
  □ Error notifications
  □ Info notifications
```

---

## Data Flow Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                    FRONTEND APPLICATION                          │
└──────────────────────────────────────────────────────────────────┘

USER LOGS IN
    ↓
[LoginPage] → POST /auth/login
    ↓
Token received → Stored in localStorage
    ↓
[AuthContext] Updated with User & Token
    ↓
Access to Protected Routes Enabled
    ↓
┌─────────────────────────────────────────────────────────────────┐
│                        DASHBOARD                                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┬────────────┬──────────┬──────────┬──────────┬─────┐
│  JOBS TAB   │ RESUME TAB │ MATCHING │ RANKING  │ PIPELINE │ ETC │
└─────────────┴────────────┴──────────┴──────────┴──────────┴─────┘

TAB 1: JOBS MANAGEMENT
────────────────────────
[JobsList] ← GET /jobs/
    ↓
Show: [JobCard] [JobCard] [JobCard]
    ↓
User clicks [Create Job] → [CreateJob Modal]
    ↓ POST /jobs/
New Job created → Refresh list

TAB 2: RESUME UPLOAD
──────────────────────
[ResumeUpload]
    ↓
User drops file → [ResumeUpload] processes
    ↓
POST /resumes/upload (multipart)
    ↓ (Server)
Extract: name, email, phone, skills
Auto-save to database
    ↓
Show extracted data to user
    ↓
[ResumeList] ← Needs manual refresh (or subscribe to updates)

TAB 3: MATCHING
────────────────
[MatchingPage]
    ↓
User selects: [Job Dropdown] + [Resume Checkboxes]
    ↓
[Run Matching Button]
    ↓
For each resume:
  POST /matching/{job_id}/{resume_id}
    ↓ (Server)
    Compare skills
    Calculate match_score
    Return: matched_skills, missing_skills
    ↓
Display: [MatchCard] with score, matched skills, missing skills
    ↓
Sorted by score (highest first)
    ↓
User can click to [View Resume] or [Update Status]

TAB 4: RANKING
───────────────
[RankingPage]
    ↓
User selects: [Job Dropdown]
    ↓
Auto-fetch: GET /ranking/{job_id}
    ↓ (Server)
Query: candidate_scores for this job_id
Order by: match_score DESC
    ↓
Display: [RankingCard] sorted (1st, 2nd, 3rd, ...)
    ↓
User sees top candidates at top
    ↓
Can click to view resume or update status

TAB 5: PIPELINE (ATS)
──────────────────────
[PipelinePage]
    ↓
User selects: [Job Dropdown]
    ↓
Fetch: All resumes with status for this job
Group by status:
  Applied [3]
  Screening [2]
  Shortlisted [1]
  Interview [0]
  Selected [0]
  Rejected [1]
    ↓
Display: Kanban board with 6 columns
Each column: [CandidateCard]
    ↓
User drags card to new column (optional)
    OR clicks → [StatusUpdateModal]
    ↓
PATCH /ats/status/{resume_id}
    ↓ (Server)
Update status in database
    ↓
Card moves to new column
    ↓
Pipeline updated in real-time

────────────────────────────────────────────────────────────────────
ALL TABS CAN INTERACT:
────────────────────────────────────────────────────────────────────

Matching Results → Update Status → Status updates in Pipeline
Ranking Results → Update Status → Status updates in Pipeline
Pipeline Status Change → Visible in Ranking (if not filtered)
Resume Upload → New resume available for Matching
Match Results → Visible in Ranking (sorted by score)
```

---

## State Management Tree

```
AppContext
├── AuthContext
│   ├── user: User | null
│   ├── token: string | null
│   ├── isAuthenticated: boolean
│   ├── login(email, password): Promise
│   ├── register(name, email, password): Promise
│   └── logout(): void
│
├── JobsContext
│   ├── jobs: Job[]
│   ├── selectedJob: Job | null
│   ├── loading: boolean
│   ├── error: string | null
│   ├── createJob(jobData): Promise
│   ├── updateJob(id, jobData): Promise
│   ├── deleteJob(id): Promise
│   └── fetchJobs(): Promise
│
├── ResumesContext
│   ├── resumes: Resume[]
│   ├── selectedResume: Resume | null
│   ├── loading: boolean
│   ├── error: string | null
│   ├── uploadProgress: number (0-100)
│   ├── uploadResume(file): Promise
│   └── fetchResumes(): Promise
│
├── MatchingContext
│   ├── matchResults: MatchResult[]
│   ├── selectedMatch: MatchResult | null
│   ├── loading: boolean
│   ├── error: string | null
│   ├── matchCandidates(jobId, resumeIds[]): Promise
│   └── clearResults(): void
│
├── RankingContext
│   ├── rankedCandidates: RankedCandidate[]
│   ├── selectedJobId: string | null
│   ├── minScoreFilter: number
│   ├── loading: boolean
│   ├── error: string | null
│   └── fetchRanking(jobId): Promise
│
└── ATSContext
    ├── candidatesByStatus: {[status]: Resume[]}
    ├── selectedJobId: string | null
    ├── loading: boolean
    ├── error: string | null
    ├── updateCandidateStatus(resumeId, status): Promise
    └── fetchCandidatesForJob(jobId): Promise
```

---

## Component Dependency Graph

```
App.tsx
├── (Auth) AuthContext Provider
│   ├── LoginPage.tsx
│   │   └─ Uses: AuthContext
│   │
│   ├── RegisterPage.tsx
│   │   └─ Uses: AuthContext
│   │
│   └── ProtectedRoute.tsx
│       ├─ Wraps: Dashboard.tsx
│       └─ Uses: AuthContext
│
└── Dashboard.tsx (Protected)
    ├── Navbar.tsx
    │   └─ Uses: AuthContext (for logout)
    │
    └── Tabs
        ├── Tab 1: JobsPage.tsx (JobsContext Provider)
        │   ├── SearchBar
        │   ├── FilterPanel
        │   ├── JobsList.tsx
        │   │   └── JobCard.tsx (multiple)
        │   │       ├── ShowDetail (Click)
        │   │       ├── Edit (Click) → EditJob.tsx
        │   │       └── Delete (Click) → ConfirmDialog.tsx
        │   │
        │   └── CreateJob.tsx (or Modal)
        │       ├── Form with validation
        │       ├── ErrorMessage.tsx
        │       └── Loading.tsx
        │
        ├── Tab 2: ResumesPage.tsx (ResumesContext Provider)
        │   ├── ResumeUpload.tsx
        │   │   ├── DragDropZone
        │   │   ├── FileInput
        │   │   ├── ProgressBar
        │   │   ├── ExtractedDataDisplay
        │   │   └── ErrorMessage.tsx
        │   │
        │   └── ResumeList.tsx
        │       ├── SearchBar
        │       ├── StatusFilter
        │       └── ResumeCard.tsx (multiple)
        │           ├── SkillBadge.tsx (multiple)
        │           └── Actions: View, Match, Message
        │
        ├── Tab 3: MatchingPage.tsx (MatchingContext Provider)
        │   ├── JobSelector (Dropdown)
        │   ├── ResumeMultiSelect
        │   ├── RunMatchingButton
        │   ├── Loading.tsx
        │   └── MatchResults.tsx
        │       └── MatchCard.tsx (multiple)
        │           ├── ScoreBar.tsx
        │           ├── SkillBadge.tsx (matched - green)
        │           ├── SkillBadge.tsx (missing - red)
        │           └── Actions: View Resume, Update Status
        │
        ├── Tab 4: RankingPage.tsx (RankingContext Provider)
        │   ├── JobSelector (Dropdown)
        │   ├── FilterPanel (Min Score)
        │   ├── Loading.tsx
        │   └── RankingList.tsx
        │       └── RankingCard.tsx (multiple)
        │           ├── Rank Number Display
        │           ├── ScoreBar.tsx
        │           └── Actions: View Resume, Message, Update Status
        │
        ├── Tab 5: PipelinePage.tsx (ATSContext Provider)
        │   ├── JobSelector (Dropdown)
        │   ├── Loading.tsx
        │   └── KanbanBoard
        │       ├── PipelineColumn.tsx (Applied)
        │       │   └── CandidateCard.tsx (draggable)
        │       ├── PipelineColumn.tsx (Screening)
        │       │   └── CandidateCard.tsx (draggable)
        │       ├── PipelineColumn.tsx (Shortlisted)
        │       ├── PipelineColumn.tsx (Interview)
        │       ├── PipelineColumn.tsx (Selected)
        │       └── PipelineColumn.tsx (Rejected)
        │
        │   StatusUpdateModal.tsx
        │       ├── Form to select new status
        │       ├── Confirmation
        │       └── Uses: ATSContext
        │
        └── Tab 6: Settings.tsx (Optional)
            ├── User preferences
            └── API connection settings
```

---

## Form Submission Flows

### Login Form Flow
```
User Input
    ↓
Validate email + password (client-side)
    ↓ (Valid)
Show loading spinner
    ↓
POST /auth/login
    ↓ (Response)
If Success (200):
  ├─ Extract token
  ├─ Store in localStorage
  ├─ Update AuthContext
  └─ Redirect to /dashboard
    
If Error (401):
  ├─ Show: "Invalid email or password"
  └─ Keep form open for retry

If Error (500):
  ├─ Show: "Server error, please try again later"
  └─ Keep form open
```

### Create Job Form Flow
```
User Input (title, description, skills, experience, location)
    ↓
Client-side Validation
  ├─ Check: All fields required
  ├─ Check: Title 3-100 chars
  ├─ Check: Description 20-2000 chars
  ├─ Check: At least 1 skill
  ├─ Check: Experience 0-60
  └─ Check: Location 2-100 chars
    ↓ (Valid)
Show loading spinner, disable form
    ↓
POST /jobs/
  └─ Payload: {title, description, required_skills[], experience_required, location}
    ↓ (Response)
If Success (200):
  ├─ Show: "Job Created Successfully"
  ├─ Clear form
  ├─ Refresh JobsList
  └─ Close modal (if modal)
    
If Error (400 - Validation):
  ├─ Parse error message
  └─ Show field-specific errors

If Error (500 - Server):
  ├─ Show: "Failed to create job"
  └─ Show retry button
```

### Resume Upload Flow
```
User Input (File selection)
    ↓
Validate file
  ├─ Check: File type (.pdf or .docx only)
  ├─ Check: File size (max 10MB)
  └─ Show inline validation error if invalid
    ↓ (Valid)
Show upload progress bar
    ↓
POST /resumes/upload (multipart/form-data)
  └─ Send file
    ↓ (Server processes)
  └─ Extract: name, email, phone, skills
  └─ Auto-save to database
    ↓ (Response)
If Success (200):
  ├─ Extract response data
  ├─ Display extracted info:
  │  ├─ Candidate Name
  │  ├─ Email
  │  ├─ Phone
  │  └─ Skills (as badges)
  ├─ Show: "Resume uploaded successfully"
  └─ "Upload Another" button
    
If Error (400 - File):
  ├─ Show: "Only PDF and DOCX files allowed"
  └─ Show: "File size must be less than 10MB"

If Error (500 - Server):
  ├─ Show: "Failed to upload resume"
  └─ Show retry button
```

### Matching Flow
```
User Selection
  ├─ Select Job from dropdown
  └─ Select 1+ resumes via checkboxes
    ↓
Click "Run Matching"
    ↓
Show progress bar with "Matching candidates..."
    ↓
For each selected resume:
  └─ POST /matching/{job_id}/{resume_id}
    ↓ (Server)
    ├─ Fetch job details (skills required)
    ├─ Fetch resume (candidate skills)
    ├─ Compare skills
    └─ Calculate score + matched/missing skills
    ↓ (Collect all results)
Sort by match_score DESC
    ↓
Display: MatchResults
  └─ MatchCard for each with score, matched skills, missing skills
    ↓
If Error:
  ├─ Show: "Failed to match candidates"
  └─ Show retry button
```

---

## Error Handling Reference

### HTTP Status Codes Handled

| Status | Meaning | Handling |
|--------|---------|----------|
| 200 | Success | Show data, close forms, refresh lists |
| 400 | Bad Request | Show validation errors, highlight fields |
| 401 | Unauthorized | Clear token, redirect to login, show message |
| 404 | Not Found | Show "Resource not found", go back |
| 500 | Server Error | Show "Server error", offer retry |
| Network Error | No connection | Show "Connection error", offer retry |

### Error Messages

```
VALIDATION ERRORS:
- "Title must be 3-100 characters"
- "Email must be valid"
- "Password must contain uppercase, lowercase, number, special character"
- "Only PDF and DOCX files allowed"
- "File size must be less than 10MB"

AUTHENTICATION ERRORS:
- "Invalid email or password"
- "Session expired. Please login again"
- "You are not authorized to access this resource"

NOT FOUND ERRORS:
- "Job not found"
- "Resume not found"
- "No matching results"

SERVER ERRORS:
- "Server error. Please try again later"
- "Failed to create job"
- "Failed to upload resume"
- "Failed to match candidates"

NETWORK ERRORS:
- "Network connection failed"
- "Please check your internet connection"
- "Request timeout. Please try again"
```

---

## File Structure (After Implementation)

```
frontend/
├── src/
│   ├── App.tsx (Route setup)
│   ├── main.tsx
│   ├── index.css
│   ├── App.css
│   │
│   ├── api/
│   │   └── axios.ts (API configuration)
│   │
│   ├── context/
│   │   ├── AuthContext.tsx ✓ (EXISTS)
│   │   ├── JobsContext.tsx (NEW)
│   │   ├── ResumesContext.tsx (NEW)
│   │   ├── MatchingContext.tsx (NEW)
│   │   ├── RankingContext.tsx (NEW)
│   │   └── ATSContext.tsx (NEW)
│   │
│   ├── components/
│   │   ├── Navbar.tsx ✓ (EXISTS, verify)
│   │   ├── ProtectedRoute.tsx ✓ (EXISTS)
│   │   │
│   │   ├── shared/
│   │   │   ├── Loading.tsx (NEW)
│   │   │   ├── ErrorMessage.tsx (NEW)
│   │   │   ├── ConfirmDialog.tsx (NEW)
│   │   │   ├── SkillBadge.tsx (NEW)
│   │   │   ├── ScoreBar.tsx (NEW)
│   │   │   ├── Toast.tsx (NEW)
│   │   │   └── Modals/ (NEW)
│   │   │       ├── CreateJobModal.tsx
│   │   │       ├── EditJobModal.tsx
│   │   │       ├── JobDetailModal.tsx
│   │   │       ├── ResumeDetailModal.tsx
│   │   │       └── StatusUpdateModal.tsx
│   │   │
│   │   ├── auth/ (NEW)
│   │   │   ├── LoginPage.tsx
│   │   │   └── RegisterPage.tsx
│   │   │
│   │   ├── jobs/ (NEW)
│   │   │   ├── JobsPage.tsx
│   │   │   ├── JobsList.tsx
│   │   │   ├── JobCard.tsx
│   │   │   ├── CreateJob.tsx ✓ (EXISTS, enhance)
│   │   │   └── EditJob.tsx
│   │   │
│   │   ├── resumes/ (NEW)
│   │   │   ├── ResumesPage.tsx
│   │   │   ├── ResumeUpload.tsx
│   │   │   ├── ResumeList.tsx
│   │   │   ├── ResumeCard.tsx
│   │   │   └── ResumeDetail.tsx
│   │   │
│   │   ├── matching/ (NEW)
│   │   │   ├── MatchingPage.tsx
│   │   │   ├── MatchResults.tsx
│   │   │   ├── MatchCard.tsx
│   │   │   └── SkillComparison.tsx
│   │   │
│   │   ├── ranking/ (NEW)
│   │   │   ├── RankingPage.tsx
│   │   │   ├── RankingList.tsx
│   │   │   └── RankingCard.tsx
│   │   │
│   │   └── pipeline/ (NEW)
│   │       ├── PipelinePage.tsx
│   │       ├── KanbanBoard.tsx
│   │       ├── PipelineColumn.tsx
│   │       └── CandidateCard.tsx
│   │
│   ├── pages/
│   │   ├── Auth.css (EXISTS)
│   │   ├── CreateJob.css ✓ (EXISTS)
│   │   ├── Dashboard.tsx ✓ (EXISTS, enhance)
│   │   ├── Dashboard.css ✓ (EXISTS)
│   │   ├── Jobs.tsx (NEW - or use JobsPage)
│   │   ├── Login.tsx ✓ (EXISTS)
│   │   ├── Register.tsx ✓ (EXISTS)
│   │   └── ... (other page files as needed)
│   │
│   ├── types/ (NEW)
│   │   └── index.ts (TypeScript interfaces)
│   │
│   ├── utils/ (NEW)
│   │   ├── validation.ts (Form validation helpers)
│   │   ├── formatters.ts (Date, currency formatting)
│   │   ├── errorHandler.ts (Error handling utilities)
│   │   └── constants.ts (App constants)
│   │
│   └── assets/
│       └── ...
│
├── public/
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

---

## Implementation Priority & Order

### Week 1: Foundation
1. ✓ Setup: Verify existing components work
2. Enhance: AuthContext if needed
3. Create: LoginPage + RegisterPage
4. Create: Dashboard main layout
5. Setup: All Context providers

### Week 2: Jobs Management
1. Create: JobsPage + JobsList
2. Create: JobCard component
3. Enhance: CreateJob.tsx (already exists)
4. Create: EditJob modal
5. Add: Delete confirmation

### Week 3: Resume Management
1. Create: ResumeUpload component
2. Create: ResumeList + ResumeCard
3. Test: File upload + parsing
4. Add: Resume details modal
5. Setup: Resume context

### Week 4: Matching System
1. Create: MatchingPage + UI
2. Create: MatchCard component
3. Implement: Matching logic
4. Add: Skill comparison display
5. Test: Match results display

### Week 5: Ranking & Pipeline
1. Create: RankingPage + RankingCard
2. Create: PipelinePage (Kanban board)
3. Implement: Drag & drop (optional)
4. Add: Status update modal
5. Test: End-to-end flows

### Week 6: Polish & Testing
1. Style: All components (CSS/Tailwind)
2. Test: All user workflows
3. Error handling: All API calls
4. Performance: Optimization
5. Deploy: Production build

---

## Quick Start Checklist

Before you start coding:
```
□ Backend running on localhost:8000
□ Supabase database connected
□ Frontend dev server ready (npm run dev)
□ CORS configured on backend ✓ (already done)
□ .env file configured (API URL, etc.)
□ All TypeScript types defined
□ Context providers setup
□ React Router configured
□ Axios configured with interceptors
□ Login/register working
□ Protected routes working
□ Ready to build features
```

---

## Testing Checklist

### Auth Testing
```
□ Register new user
□ Login with valid credentials
□ Login with invalid credentials (error message)
□ Protected routes blocked without auth
□ Token persists on refresh
□ Logout clears token
□ Session expires/logout redirects to login
```

### Jobs Testing
```
□ View all jobs
□ Search jobs by title
□ Filter jobs by location
□ Create new job with valid data
□ Create job validation (missing fields)
□ Edit existing job
□ Delete job (confirmation)
□ Refresh after job operations
```

### Resumes Testing
```
□ Upload PDF file
□ Upload DOCX file
□ File validation (only PDF/DOCX)
□ File size validation (max 10MB)
□ Show extracted data (name, email, phone, skills)
□ View all resumes
□ Search resumes by name
□ Filter by status
```

### Matching Testing
```
□ Select job from dropdown
□ Select multiple resumes
□ Run matching for selected candidates
□ Display results with scores
□ Show matched skills (green)
□ Show missing skills (red)
□ Sort by score descending
□ Click result → View resume
```

### Ranking Testing
```
□ Select job
□ Auto-fetch ranked candidates
□ Sort by score (highest first)
□ Show rank numbers
□ Filter by minimum score
□ Color-coding by score range
```

### Pipeline Testing
```
□ View Kanban board
□ See all 6 columns
□ Show candidates in correct columns
□ Click status → Update modal
□ Update candidate status
□ Status reflects in pipeline
□ View candidate count per column
```

