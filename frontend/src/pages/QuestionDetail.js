import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { questions as questionsApi, answers as answersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function QuestionDetail() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [posting, setPosting] = useState(false);

  const load = (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    questionsApi
      .get(id)
      .then((res) => {
        setError('');
        if (res.data.question) {
          setQuestion(res.data.question);
          setAnswers(res.data.answers || []);
        } else {
          setQuestion(res.data);
          setAnswers(res.data.answers || []);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Question not found'))
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  };

  useEffect(() => {
    setQuestion(null);
    setAnswers([]);
    setError('');
    load(true);
  }, [id]);

  const handleReply = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setError('');
    setPosting(true);
    try {
      await answersApi.create(id, reply.trim());
      setReply('');
      load(false);
      refreshUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not post answer');
    } finally {
      setPosting(false);
    }
  };

  const handleVote = async (answerId, vote_type) => {
    setError('');
    try {
      await answersApi.vote(answerId, vote_type);
      load(false);
      refreshUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not record vote');
    }
  };

  const handleAccept = async (answerId) => {
    setError('');
    try {
      await answersApi.accept(answerId);
      load(false);
      refreshUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not accept answer');
    }
  };

  if (loading) return <div className="list-state loading">Loading question…</div>;
  if (error && !question) {
    return (
      <div className="list-state empty">
        {error}. <Link to="/">Back to questions</Link>
      </div>
    );
  }
  if (!question) return null;

  const isOwner = user && String(question.author) === String(user.id);
  const acceptedId = question.acceptedAnswer;

  return (
    <>
      <div className="detail-header">
        <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 0 }}>
          ← Questions
        </Link>
        <h1 className="detail-title">{question.title}</h1>
        <div className="question-meta">
          {question.subject && <span className="subject-pill">{question.subject}</span>}
          <span>{question.author_info?.name || 'Someone'}</span>
          <span>{formatDate(question.createdAt)}</span>
          {Array.isArray(question.tags) &&
            question.tags.filter(Boolean).map((t) => (
              <span key={t} className="tag">
                #{String(t).trim()}
              </span>
            ))}
        </div>
      </div>

      <div className="detail-body">
        <p>{question.description}</p>
      </div>

      <section className="answers-section">
        <h2>
          {answers.length} {answers.length === 1 ? 'answer' : 'answers'}
        </h2>

        {answers.length === 0 && (
          <div className="empty" style={{ minHeight: 80, padding: '16px 0' }}>
            No answers yet.
          </div>
        )}

        {answers.map((a) => {
          const isAccepted = acceptedId && String(acceptedId) === String(a._id);
          return (
            <div key={a._id} className={`answer-card${isAccepted ? ' accepted' : ''}`}>
              <div className="vote-col">
                <button
                  type="button"
                  className="vote-btn"
                  aria-label="Upvote"
                  onClick={() => handleVote(a._id, 'up')}
                >
                  ▲
                </button>
                <span className="vote-count">{a.votes ?? 0}</span>
                <button
                  type="button"
                  className="vote-btn"
                  aria-label="Downvote"
                  onClick={() => handleVote(a._id, 'down')}
                >
                  ▼
                </button>
              </div>
              <div>
                {isAccepted && <div className="accepted-badge">Accepted</div>}
                <p className="answer-content">{a.content}</p>
                <div className="answer-meta">
                  <span>{a.author_info?.name || 'Someone'}</span>
                  <span>{formatDate(a.createdAt)}</span>
                  {isOwner && !acceptedId && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleAccept(a._id)}
                    >
                      Accept
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <div className="ask-card" style={{ marginTop: 24 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600 }}>Your answer</h2>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={handleReply}>
            <div className="form-group">
              <textarea
                placeholder="Write a clear, helpful answer…"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={5}
                required
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={posting || !reply.trim()}>
                {posting ? 'Posting…' : 'Post answer'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
