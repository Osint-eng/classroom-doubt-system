import React, { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { questions as questionsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const SUBJECTS = ['Math', 'Physics', 'Chemistry', 'Biology', 'CS', 'Other'];

export default function AskQuestion() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('Math');
  const [tags, setTags] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user && user.role !== 'student') {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!title.trim() || !description.trim()) {
      setError('Title and description are required');
      return;
    }
    setBusy(true);
    try {
      const res = await questionsApi.create({
        title: title.trim(),
        description: description.trim(),
        subject,
        tags: tags.trim(),
      });
      const id = res.data._id;
      navigate(id ? `/q/${id}` : '/');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not post question');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ask a question</h1>
          <p className="page-sub">Be specific so others can help quickly</p>
        </div>
        <Link to="/" className="btn btn-secondary btn-sm">
          Cancel
        </Link>
      </div>

      <div className="ask-card">
        {error && <div className="form-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              type="text"
              placeholder="e.g. How do I solve quadratic equations by completing the square?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={200}
            />
          </div>

          <div className="form-group">
            <label htmlFor="subject">Subject</label>
            <select id="subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="description">Details</label>
            <textarea
              id="description"
              placeholder="What have you tried? Where are you stuck?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={6}
            />
          </div>

          <div className="form-group">
            <label htmlFor="tags">Tags (optional, comma-separated)</label>
            <input
              id="tags"
              type="text"
              placeholder="algebra, equations"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </div>

          <div className="form-actions">
            <Link to="/" className="btn btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Posting…' : 'Post question'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
