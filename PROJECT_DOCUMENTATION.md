# Resume ATS (Applicant Tracking System)
**Version:** 1.0.0
**Project Status:** Production Ready 🚀

## Executive Summary
Resume ATS is a modern, AI-powered Applicant Tracking System designed to streamline the recruitment process. It allows HR professionals and hiring managers to manage job postings, parse candidate resumes, calculate skill matches using automated overlap logic, and track candidates across a highly visual hiring pipeline.

---

## 🛠️ Technology Stack
### Frontend
- **Framework:** React 19 + Vite (TypeScript)
- **Styling:** CSS3 Variables + Premium Glassmorphism UI (Google Fonts: Inter & Outfit)
- **Routing:** React Router v7 (Nested Dashboard Routing)
- **State Management:** React Context API (Auth, Jobs, Resumes, Matching, ATS)

### Backend
- **Framework:** FastAPI (Python)
- **Authentication:** JWT (JSON Web Tokens) with Dependency Injection middleware
- **Storage:** Local upload directories (Ready for S3 migration)
- **CORS:** Configured for cross-origin frontend communication

---

## ✨ Key Features & Architecture

### 1. Job Management (`/dashboard/jobs`)
- Full CRUD operations for job postings.
- Stores metadata like Job Title, Required Experience, Location, and an array of Required Skills.

### 2. Resume Parsing & Uploads (`/dashboard/resumes`)
- Drag-and-drop zone for PDF/DOCX resumes (Max 10MB).
- Extracts candidate name, email, phone, and skills.
- Persists to local storage for rapid access and triggers global `candidateUploaded` events to instantly sync all pipeline tabs.

### 3. Smart Matching Engine (`/dashboard/matching`)
- Calculates a dynamic "Match Score" based on overlapping skills between the parsed resume and the selected job description.
- Computes percentage: `(matched_skills / total_required_skills) * 100`.
- Intelligently categorizes and highlights "Matched Skills" (✓) vs. "Missing Skills" (✗).

### 4. Ranking System (`/dashboard/ranking`)
- Visual leaderboard of candidates sorted by rank (Best First) or highest overall score.
- Integrated **Candidate Profile Modal** for an in-depth view of candidate capabilities.
- Quick action buttons to immediately move a top-tier candidate to the "Interview" stage or "Reject" them.

### 5. Interactive Pipeline Board (`/dashboard/pipeline`)
- A drag-and-drop Kanban board modeling the hiring stages: `Applied` ➔ `Screening` ➔ `Shortlisted` ➔ `Interview` ➔ `Selected` ➔ `Rejected`.
- Auto-syncs when actions are taken in the Ranking tab.

---

## 🎨 UI/UX Design System
The frontend implements a state-of-the-art premium design architecture:
- **Typography:** Uses Google's `Outfit` for headings and `Inter` for highly legible body copy.
- **Color Palette:** A professional deep-indigo/slate color palette (`#4f46e5`, `#4338ca`) mixed with soft, clean backgrounds (`#f8fafc`).
- **Interactive States:** Buttons and cards feature smooth micro-animations (`transform: translateY(-4px)`) and diffused drop-shadows to emulate depth and glassmorphism.
- **Modals:** Centralized profile viewing uses dynamic frosted-glass overlay modals for distraction-free reviews.

---

## 🚀 Running the Application Locally

### Prerequisites
- Node.js (v18+)
- Python (3.10+)

### Start the Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate | Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
*The backend will run on `http://localhost:8000`*

### Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
*The frontend will run on `http://localhost:5173`*

---

## 📝 Recent System Upgrades
1. **Routing Fixes:** Refactored the dashboard tabs from fragile local state to robust `react-router-dom` nested routes (`/dashboard/jobs`, `/dashboard/resumes`). This prevents "No routes matched" errors when users deep-link or refresh.
2. **Profile Modals:** Upgraded "View Full Profile" actions in the Ranking and Pipeline tabs from simple toast notifications to full-featured interactive modals.
3. **Aesthetic Revamp:** Completely overhauled `index.css`, `App.css`, and `Features.css` to introduce the new Premium Glassmorphism UI.
