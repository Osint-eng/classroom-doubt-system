const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_IN = '24h';
const FRONTEND_BUILD_DIR = path.join(__dirname, 'frontend', 'build');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory store (replaces MongoDB from original Python backend)
const users = new Map();
const questions = new Map();
const answers = new Map();

function makeId() {
  return crypto.randomBytes(12).toString('hex');
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    reputation: user.reputation,
    createdAt: user.createdAt,
  };
}

function authorInfo(userId) {
  const user = users.get(String(userId));
  if (!user) {
    return { _id: String(userId), name: 'Unknown', role: 'student', reputation: 0 };
  }
  return {
    _id: user._id,
    name: user.name,
    role: user.role,
    reputation: user.reputation,
  };
}

function serializeQuestion(q, includeAnswers = false) {
  const qAnswers = Array.from(answers.values())
    .filter((a) => String(a.questionId) === String(q._id))
    .sort((a, b) => {
      if (b.votes !== a.votes) return b.votes - a.votes;
      return new Date(a.createdAt) - new Date(b.createdAt);
    })
    .map(serializeAnswer);

  const result = {
    _id: q._id,
    title: q.title,
    description: q.description,
    tags: q.tags,
    subject: q.subject,
    author: q.author,
    author_info: authorInfo(q.author),
    votes: q.votes,
    acceptedAnswer: q.acceptedAnswer,
    createdAt: q.createdAt,
  };

  if (includeAnswers) {
    result.answers = qAnswers;
  }

  return result;
}

function serializeAnswer(a) {
  return {
    _id: a._id,
    questionId: a.questionId,
    author: a.author,
    author_info: authorInfo(a.author),
    content: a.content,
    votes: a.votes,
    voters: a.voters,
    createdAt: a.createdAt,
  };
}

function signToken(userId) {
  return jwt.sign({ user_id: String(userId) }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function normalizeTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof rawTags === 'string') {
    return rawTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function seedSampleData() {
  const studentId = makeId();
  const teacherId = makeId();
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  users.set(studentId, {
    _id: studentId,
    name: 'Aarav Patel',
    email: 'aarav.patel@classroom.local',
    password: bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10),
    role: 'student',
    reputation: 15,
    createdAt: new Date(now - 7 * day).toISOString(),
  });

  users.set(teacherId, {
    _id: teacherId,
    name: 'Dr. Maya Rao',
    email: 'maya.rao@classroom.local',
    password: bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10),
    role: 'teacher',
    reputation: 45,
    createdAt: new Date(now - 14 * day).toISOString(),
  });

  const q1Id = makeId();
  const q2Id = makeId();
  const q3Id = makeId();
  const a1Id = makeId();
  const a2Id = makeId();

  questions.set(q1Id, {
    _id: q1Id,
    title: 'How do I complete the square when the leading coefficient is not 1?',
    description:
      'I understand completing the square for x^2 + 6x + 5 = 0, but I get stuck on equations like 2x^2 + 8x - 10 = 0. Should I divide everything by 2 first or factor it out only from the x terms?',
    tags: ['algebra', 'quadratics'],
    subject: 'Math',
    author: studentId,
    votes: 3,
    acceptedAnswer: a1Id,
    createdAt: new Date(now - 3 * day).toISOString(),
  });

  questions.set(q2Id, {
    _id: q2Id,
    title: 'Why is Big-O of binary search O(log n) instead of O(n/2)?',
    description:
      'Every step cuts the search space in half, so I wondered why we write log n instead of n/2. Is the base of the logarithm always 2?',
    tags: ['algorithms', 'complexity'],
    subject: 'CS',
    author: studentId,
    votes: 5,
    acceptedAnswer: null,
    createdAt: new Date(now - 2 * day).toISOString(),
  });

  questions.set(q3Id, {
    _id: q3Id,
    title: 'Difference between static and kinetic friction on an inclined plane',
    description:
      'When calculating the angle at which a block just begins to slide, which coefficient of friction should I use in mu = tan(theta)?',
    tags: ['mechanics', 'friction'],
    subject: 'Physics',
    author: studentId,
    votes: 2,
    acceptedAnswer: null,
    createdAt: new Date(now - 1 * day).toISOString(),
  });

  answers.set(a1Id, {
    _id: a1Id,
    questionId: q1Id,
    author: teacherId,
    content:
      'Since you have an equation equal to 0, dividing the entire equation by 2 first is the easiest approach: x^2 + 4x - 5 = 0. Then move -5 to the right, add (4/2)^2 = 4 to both sides to get (x + 2)^2 = 9, giving x = 1 or x = -5.',
    votes: 4,
    voters: [],
    createdAt: new Date(now - 2.8 * day).toISOString(),
  });

  answers.set(a2Id, {
    _id: a2Id,
    questionId: q2Id,
    author: teacherId,
    content:
      'You cut the remaining elements in half on *every* step, not just once. Starting from n items, you go n -> n/2 -> n/4 -> ... -> 1. The number of times you can divide n by 2 before reaching 1 is log2(n). In Big-O notation, constant log bases differ only by a constant factor, so we simply write O(log n).',
    votes: 2,
    voters: [],
    createdAt: new Date(now - 1.5 * day).toISOString(),
  });
}

seedSampleData();

// Auth middleware
function tokenRequired(req, res, next) {
  const authHeader = req.headers.authorization;
  let token = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    return res.status(401).json({ message: 'Token is missing!' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = users.get(String(payload.user_id));
    if (!user) {
      return res.status(401).json({ message: 'User not found!' });
    }
    req.user = user;
    req.userId = user._id;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token has expired!' });
    }
    return res.status(401).json({ message: 'Invalid token!' });
  }
}

function roleRequired(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required!' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: `Access denied. ${allowedRoles.join(', ')} only!` });
    }
    return next();
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role = 'student' } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ message: 'name is required' });
  }
  if (!email || !String(email).trim()) {
    return res.status(400).json({ message: 'email is required' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ message: 'password is required (minimum 6 characters)' });
  }
  if (!['student', 'teacher'].includes(role)) {
    return res.status(400).json({ message: 'Role must be student or teacher' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = Array.from(users.values()).some((u) => u.email.toLowerCase() === normalizedEmail);
  if (exists) {
    return res.status(400).json({ message: 'User already exists' });
  }

  const id = makeId();
  const hashedPassword = await bcrypt.hash(String(password), 10);
  const user = {
    _id: id,
    name: String(name).trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role,
    reputation: 0,
    createdAt: new Date().toISOString(),
  };

  users.set(id, user);
  const token = signToken(id);

  return res.status(201).json({
    message: 'User created successfully',
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      reputation: user.reputation,
    },
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password required' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = Array.from(users.values()).find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const match = await bcrypt.compare(String(password), user.password);
  if (!match) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = signToken(user._id);
  return res.status(200).json({
    message: 'Login successful',
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      reputation: user.reputation,
    },
  });
});

app.get('/api/auth/me', tokenRequired, (req, res) => {
  return res.status(200).json(publicUser(req.user));
});

// Question routes
app.get('/api/questions', (req, res) => {
  const { search, subject, tags, sort = 'newest' } = req.query;
  let items = Array.from(questions.values());

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    items = items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );
  }

  if (subject && String(subject).trim()) {
    const s = String(subject).trim();
    items = items.filter((item) => item.subject === s);
  }

  if (tags && String(tags).trim()) {
    const tagList = String(tags)
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tagList.length > 0) {
      items = items.filter((item) =>
        item.tags.some((tag) => tagList.includes(String(tag).toLowerCase()))
      );
    }
  }

  if (sort === 'unanswered') {
    items = items.filter((item) => !item.acceptedAnswer);
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (sort === 'mostVotes') {
    items.sort((a, b) => b.votes - a.votes);
  } else {
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  return res.status(200).json(items.map((item) => serializeQuestion(item, true)));
});

app.get('/api/questions/:questionId', (req, res) => {
  const question = questions.get(req.params.questionId);
  if (!question) {
    return res.status(404).json({ message: 'Question not found' });
  }

  const serialized = serializeQuestion(question, false);
  const qAnswers = Array.from(answers.values())
    .filter((a) => String(a.questionId) === String(question._id))
    .sort((a, b) => {
      if (b.votes !== a.votes) return b.votes - a.votes;
      return new Date(a.createdAt) - new Date(b.createdAt);
    })
    .map(serializeAnswer);

  return res.status(200).json({
    question: serialized,
    answers: qAnswers,
  });
});

app.post('/api/questions', tokenRequired, roleRequired(['student']), (req, res) => {
  const { title, description, subject, tags = '' } = req.body || {};

  if (!title || !String(title).trim()) {
    return res.status(400).json({ message: 'title is required' });
  }
  if (!description || !String(description).trim()) {
    return res.status(400).json({ message: 'description is required' });
  }
  if (!subject || !String(subject).trim()) {
    return res.status(400).json({ message: 'subject is required' });
  }

  const id = makeId();
  const question = {
    _id: id,
    title: String(title).trim().slice(0, 200),
    description: String(description).trim(),
    tags: normalizeTags(tags),
    subject: String(subject).trim(),
    author: req.userId,
    votes: 0,
    acceptedAnswer: null,
    createdAt: new Date().toISOString(),
  };

  questions.set(id, question);
  return res.status(201).json(serializeQuestion(question, false));
});

app.put('/api/questions/:questionId', tokenRequired, (req, res) => {
  const question = questions.get(req.params.questionId);
  if (!question) {
    return res.status(404).json({ message: 'Question not found' });
  }
  if (String(question.author) !== String(req.userId)) {
    return res.status(403).json({ message: 'Not authorized' });
  }

  const { title, description, tags, subject } = req.body || {};
  if (title !== undefined) question.title = String(title).trim().slice(0, 200);
  if (description !== undefined) question.description = String(description).trim();
  if (subject !== undefined) question.subject = String(subject).trim();
  if (tags !== undefined) question.tags = normalizeTags(tags);

  return res.status(200).json({ message: 'Question updated successfully' });
});

app.delete('/api/questions/:questionId', tokenRequired, (req, res) => {
  const question = questions.get(req.params.questionId);
  if (!question) {
    return res.status(404).json({ message: 'Question not found' });
  }
  if (String(question.author) !== String(req.userId)) {
    return res.status(403).json({ message: 'Not authorized' });
  }

  for (const [answerId, answer] of answers.entries()) {
    if (String(answer.questionId) === String(question._id)) {
      answers.delete(answerId);
    }
  }
  questions.delete(question._id);
  return res.status(200).json({ message: 'Question deleted successfully' });
});

// Answer routes
app.post('/api/answers/:questionId', tokenRequired, (req, res) => {
  const { content } = req.body || {};
  if (!content || !String(content).trim()) {
    return res.status(400).json({ message: 'Content is required' });
  }

  const question = questions.get(req.params.questionId);
  if (!question) {
    return res.status(404).json({ message: 'Question not found' });
  }

  const id = makeId();
  const answer = {
    _id: id,
    questionId: question._id,
    author: req.userId,
    content: String(content).trim(),
    votes: 0,
    voters: [],
    createdAt: new Date().toISOString(),
  };

  answers.set(id, answer);

  const author = users.get(req.userId);
  if (author) author.reputation += 5;

  return res.status(201).json(serializeAnswer(answer));
});

app.post('/api/answers/:answerId/vote', tokenRequired, (req, res) => {
  const { vote_type } = req.body || {};
  if (!['up', 'down'].includes(vote_type)) {
    return res.status(400).json({ message: 'vote_type must be "up" or "down"' });
  }

  const answer = answers.get(req.params.answerId);
  if (!answer) {
    return res.status(404).json({ message: 'Answer not found' });
  }

  const userIdStr = String(req.userId);
  const existingIdx = answer.voters.findIndex((v) => v.user_id === userIdStr);
  const newValue = vote_type === 'up' ? 1 : -1;
  let repDelta = vote_type === 'up' ? 10 : -5;

  if (existingIdx !== -1) {
    const prevVote = answer.voters[existingIdx];
    const oldValue = prevVote.vote_type === 'up' ? 1 : -1;
    const oldRep = prevVote.vote_type === 'up' ? 10 : -5;
    answer.votes -= oldValue;
    repDelta -= oldRep;
    answer.voters.splice(existingIdx, 1);
  }

  answer.votes += newValue;
  answer.voters.push({ user_id: userIdStr, vote_type });

  const author = users.get(String(answer.author));
  if (author) author.reputation += repDelta;

  return res.status(200).json({
    message: 'Vote recorded',
    votes: answer.votes,
  });
});

app.put('/api/answers/:answerId/accept', tokenRequired, (req, res) => {
  const answer = answers.get(req.params.answerId);
  if (!answer) {
    return res.status(404).json({ message: 'Answer not found' });
  }

  const question = questions.get(String(answer.questionId));
  if (!question) {
    return res.status(404).json({ message: 'Question not found' });
  }

  if (String(question.author) !== String(req.userId)) {
    return res.status(403).json({ message: 'Only the question owner can accept an answer' });
  }

  if (question.acceptedAnswer) {
    return res.status(400).json({ message: 'An answer has already been accepted' });
  }

  question.acceptedAnswer = answer._id;

  const author = users.get(String(answer.author));
  if (author) author.reputation += 15;

  return res.status(200).json({
    message: 'Answer accepted successfully',
    acceptedAnswer: answer._id,
  });
});

// User routes
app.get('/api/users/profile/:userId', (req, res) => {
  const user = users.get(req.params.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const userQuestions = Array.from(questions.values())
    .filter((q) => String(q.author) === String(user._id))
    .map((q) => serializeQuestion(q, false));

  const userAnswers = Array.from(answers.values())
    .filter((a) => String(a.author) === String(user._id))
    .map(serializeAnswer);

  return res.status(200).json({
    user: publicUser(user),
    questions: userQuestions,
    answers: userAnswers,
  });
});

app.get('/api/users/dashboard', tokenRequired, (req, res) => {
  const userId = String(req.userId);
  const userQuestions = Array.from(questions.values()).filter(
    (q) => String(q.author) === userId
  );
  const userAnswers = Array.from(answers.values()).filter(
    (a) => String(a.author) === userId
  );
  const solvedCount = userQuestions.filter((q) => Boolean(q.acceptedAnswer)).length;

  return res.status(200).json({
    user: {
      id: req.user._id,
      name: req.user.name,
      role: req.user.role,
      reputation: req.user.reputation,
    },
    stats: {
      totalQuestions: userQuestions.length,
      totalAnswers: userAnswers.length,
      solvedQuestions: solvedCount,
      reputation: req.user.reputation,
    },
    recentQuestions: [...userQuestions]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map((q) => ({
        _id: q._id,
        title: q.title,
        createdAt: q.createdAt,
        hasAcceptedAnswer: Boolean(q.acceptedAnswer),
      })),
    recentAnswers: [...userAnswers]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map((a) => ({
        _id: a._id,
        content: a.content.slice(0, 100),
        createdAt: a.createdAt,
      })),
  });
});

// Unknown API routes return JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found' });
});

// Ensure frontend build exists before serving
if (!fs.existsSync(path.join(FRONTEND_BUILD_DIR, 'index.html'))) {
  console.log('Frontend build not found — running build...');
  const reactScriptsBin = path.join(__dirname, 'node_modules', '.bin', 'react-scripts');
  execSync(`"${reactScriptsBin}" build`, {
    stdio: 'inherit',
    cwd: path.join(__dirname, 'frontend'),
    env: { ...process.env, CI: 'false' },
  });
}

// Serve React frontend static assets and SPA fallback
app.use(express.static(FRONTEND_BUILD_DIR));
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.sendFile(path.join(FRONTEND_BUILD_DIR, 'index.html'));
  }
  return next();
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Classroom Doubts server ready on http://localhost:${PORT} (${HOST}:${PORT})`);
});

server.on('error', (err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
