import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { questions as questionsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const SUBJECTS = ['All', 'Math', 'Physics', 'Chemistry', 'Biology', 'CS', 'Other'];

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function QuestionList() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subject, setSubject] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const params = {};
    if (subject && subject !== 'All') params.subject = subject;
    if (search.trim()) params.search = search.trim();

    questionsApi
      .list(params)
      .then((res) => {
        if (!cancelled) setItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || 'Failed to load questions');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subject, search]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Questions</h1>
          <p className="page-sub">Course doubts from students in your classroom</p>
        </div>
        {user?.role === 'student' && (
          <Link to="/ask" className="btn btn-primary">
            Ask a question
          </Link>
        )}
      </div>

      <div className="filters">
        {SUBJECTS.map((s) => (
          <button
            key={s}
            type="button"
            className={`filter-chip${subject === s ? ' active' : ''}`}
            onClick={() => setSubject(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="form-group" style={{ marginBottom: 16, maxWidth: 320 }}>
        <input
          type="search"
          placeholder="Search questions…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search questions"
        />
      </div>

      {loading && <div className="list-state loading">Loading questions…</div>}
      {error && <div className="form-error">{error}</div>}

      {!loading && !error && items.length === 0 && (
        <div className="list-state empty">
          {subject !== 'All' || search.trim() ? (
            'No questions match your filter.'
          ) : (
            <>
              No questions yet.
              {user?.role === 'student' && <Link to="/ask">Ask the first one</Link>}
            </>
          )}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="question-list">
          {items.map((q) => (
            <Link key={q._id} to={`/q/${q._id}`} className="question-row">
              <div className="vote-col">
                <span className="vote-count">{q.votes ?? 0}</span>
                <span className="vote-label">votes</span>
              </div>
              <div className="question-body">
                <h2 className="question-title">{q.title}</h2>
                <div className="question-meta">
                  {q.subject && <span className="subject-pill">{q.subject}</span>}
                  <span>{q.author_info?.name || 'Someone'}</span>
                  <span>{formatDate(q.createdAt)}</span>
                  {Array.isArray(q.tags) &&
                    q.tags.filter(Boolean).slice(0, 3).map((t) => (
                      <span key={t} className="tag">
                        #{t.trim()}
                      </span>
                    ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
