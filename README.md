# Classroom Doubts

A classroom doubt Q&A application where students can ask subject-specific questions, and peers or teachers can answer, vote on helpful responses, and mark the accepted solution.

## Stack

- **Frontend:** React 18, React Router 6, Axios (`frontend/`)
- **Backend:** Flask, Flask-CORS, Flask-PyMongo, PyJWT, bcrypt (`backend/`)
- **Database:** MongoDB (local or MongoDB Atlas)

## Prerequisites

- Node.js 18+
- Python 3.10+
- MongoDB (local instance or a MongoDB Atlas cluster)

## Backend Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env` (you can copy `backend/.env.example`) with your MongoDB connection string and JWT secret:

```env
MONGO_URI=mongodb://localhost:27017/classroom_doubt
JWT_SECRET=replace-with-a-strong-random-secret
PORT=5000
```

Start the API server:

```bash
python app.py
```

Optional: create the recommended MongoDB indexes (`users.email` unique, `questions.createdAt`, `answers.questionId`):

```bash
python create_indexes.py
```

The backend runs on `http://localhost:5000` (health check: `GET /api/health`).

## Frontend Setup

In a second terminal:

```bash
cd frontend
npm install
npm start
```

The React dev server runs on `http://localhost:3000` and proxies `/api/*` requests to `http://localhost:5000` via the `proxy` field already configured in `frontend/package.json`.

## Environment Variables

| Variable | Location | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `MONGO_URI` | `backend/.env` | Yes | `mongodb://localhost:27017/classroom_doubt` | MongoDB connection string (local or Atlas) |
| `JWT_SECRET` | `backend/.env` | Yes | `your-secret-key-change-this` | Secret key used to sign and verify JWT tokens |
| `FRONTEND_ORIGIN` | `backend/.env` | Prod | `""` (empty → `*`) | Allowed frontend origin(s) for CORS (comma-separated, no trailing slash) |
| `PORT` | `backend/.env` | No | `5000` | Port the Flask server listens on |
| `REACT_APP_API_URL` | `frontend/.env` | Prod | `""` (empty) | Public backend base URL baked into the React build; leave empty in dev to use the proxy |

## API Overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Register a student or teacher account |
| `POST` | `/api/auth/login` | No | Sign in and receive a JWT token |
| `GET` | `/api/auth/me` | Yes | Get the currently authenticated user |
| `GET` | `/api/questions` | No | List questions (`?search=&subject=&sort=&tags=`) |
| `GET` | `/api/questions/:id` | No | Get a question and its answers |
| `POST` | `/api/questions` | Yes (`student`) | Create a new question |
| `PUT` | `/api/questions/:id` | Yes (owner) | Update a question |
| `DELETE` | `/api/questions/:id` | Yes (owner) | Delete a question and its answers |
| `POST` | `/api/answers/:questionId` | Yes | Post an answer (`+5` reputation) |
| `POST` | `/api/answers/:answerId/vote` | Yes | Upvote or downvote an answer (`{ "vote_type": "up" \| "down" }`) |
| `PUT` | `/api/answers/:answerId/accept` | Yes (question owner) | Accept an answer (`+15` reputation) |
| `GET` | `/api/users/profile/:userId` | No | Get a user's public profile, questions, and answers |
| `GET` | `/api/users/dashboard` | Yes | Get dashboard stats and recent activity |
| `GET` | `/api/health` | No | Health check |

## Deploying to Render

This repository includes a `render.yaml` Blueprint for deploying the Flask API as a Python web service and the React app as a static site. Render's managed `databases:` block provisions PostgreSQL rather than MongoDB, so use **MongoDB Atlas** (or another hosted MongoDB instance) for `MONGO_URI`.

### 1. Prepare MongoDB
Create a MongoDB Atlas cluster (or hosted MongoDB database), allow network access from Render (`0.0.0.0/0` or Render's outbound IPs), and copy the connection string for `MONGO_URI`.

### 2. Create services on Render
- **Option A — Blueprint (`render.yaml`):** In the Render dashboard, go to **New → Blueprint**, connect `Osint-eng/classroom-doubt-system`, and review the two services:
  - `classroom-doubt-backend` (Python web service)
    - Build command: `pip install -r backend/requirements.txt`
    - Start command: `cd backend && gunicorn app:app --bind 0.0.0.0:$PORT`
    - Health check path: `/api/health`
  - `classroom-doubt-frontend` (Static site)
    - Build command: `cd frontend && npm install && npm run build`
    - Publish directory: `frontend/build`
    - Rewrite rule: `/*` → `/index.html` (so React Router paths work on refresh)
- **Option B — Manual:** Create a **Web Service** (Python) and a **Static Site** using those same build, start, publish, and rewrite settings.

### 3. Set environment variables
On **`classroom-doubt-backend`**:
- `MONGO_URI`: your MongoDB Atlas (or hosted MongoDB) connection string
- `JWT_SECRET`: generated automatically by `render.yaml` (or set a strong random secret manually)
- `FRONTEND_ORIGIN`: your static site's public URL (for example `https://classroom-doubt-frontend.onrender.com`, no trailing slash; comma-separate multiple origins if needed)

On **`classroom-doubt-frontend`**:
- `REACT_APP_API_URL`: your backend's public URL (for example `https://classroom-doubt-backend.onrender.com`, no trailing slash)

### 4. Redeploy after URLs are assigned
Create React App embeds `REACT_APP_API_URL` at **build time**, and Flask reads `FRONTEND_ORIGIN` at **startup**:
1. Once Render assigns the backend URL, copy it into `REACT_APP_API_URL` on `classroom-doubt-frontend` and trigger **Manual Deploy → Clear build cache & deploy**.
2. Confirm `FRONTEND_ORIGIN` on `classroom-doubt-backend` matches the static site URL and redeploy the backend if you changed it.
3. Verify `https://<backend-url>/api/health` returns `{"status":"ok"}`, then open the frontend URL and walk through register → login → ask → answer → vote → accept.

## Happy-Path Verification

With MongoDB, the backend, and the frontend running:

1. **Register** — Open `http://localhost:3000/register`, choose **Student**, and create an account.
2. **Sign out & Login** — Click **Sign out**, then sign back in at `/login` with the same email and password.
3. **Ask a question** — Click **Ask**, enter a title, subject, details, and optional tags, and submit.
4. **Answer** — Open the question (or sign in as a peer/teacher account) and submit an answer.
5. **Vote** — Click the upvote (`▲`) or downvote (`▼`) button on the answer and verify the vote count updates.
6. **Accept** — Signed in as the question owner, click **Accept** on the answer and verify the **Accepted** badge appears.
