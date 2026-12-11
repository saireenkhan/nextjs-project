
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

require('dotenv').config();

// ==================== INITIALIZE EXPRESS ====================

const app = express();

const PORT = process.env.PORT || 5002;

const MONGO_URI =
  process.env.MONGO_URI ||
  'mongodb://127.0.0.1:27017/hisab-ul-khair';

// ==================== CORS CONFIGURATION ====================

const allowedOrigins = [
  'http://localhost:3002',
  'http://127.0.0.1:3002',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },

    credentials: true,

    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
    ],
  })
);

// ==================== MIDDLEWARE ====================

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  })
);

// Prevent API response caching

app.use('/api', (req, res, next) => {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate'
  );

  next();
});

// ==================== REQUEST LOGGER ====================

app.use((req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    console.log(
      `[API] ${req.method} ${req.originalUrl} - ${
        res.statusCode
      } - ${Date.now() - start}ms`
    );
  });

  next();
});

// ==================== IMPORT ROUTES ====================

const authRoutes = require('./routes/auth');

const quranClassesRoute =
  require('./routes/quranClasses');

const donationRoutes =
  require('./routes/donationRoutes');

const expenseRoutes =
  require('./routes/expenseRoutes');

const fundRoutes =
  require('./routes/fundRoutes');

const staffRoutes =
  require('./routes/staffRoutes');

const eventKhateebRoutes =
  require('./routes/eventKhateebRoutes');

const bankCashRoutes =
  require('./routes/bankCashRoutes');

const reports =
  require('./routes/reports');

const voterRoutes =
  require('./routes/voterRoutes');

const electionRoutes =
  require('./routes/electionRoutes');

const candidateRoutes =
  require('./routes/candidateRoutes');

const ratingRoutes =
  require('./routes/ratingRoutes');

const complaintRoutes =
  require('./routes/complaintRoutes');

const userRoleRoutes =
  require('./routes/userRoleRoutes');

const auditRoutes =
  require('./routes/auditRoutes');

const assignedTopicRoutes =
  require('./routes/assignedTopicRoutes');

const voteRoutes =
  require('./routes/voteRoutes');

const eventsRouter =
  require('./routes/events');

const islamicCalendarRoute =
  require('./routes/islamicCalendar');

const serviceRequestRoutes =
  require('./routes/serviceRequestRoutes');

// ==================== BASE ROUTE ====================

app.get('/', (req, res) => {
  res.status(200).send(
    'Hisab-Ul-Khair Backend API is running...'
  );
});

// ==================== HEALTH CHECK ====================

app.get('/api/health', (req, res) => {
  const connected =
    mongoose.connection.readyState === 1;

  res.status(connected ? 200 : 503).json({
    success: connected,
    message: connected
      ? 'Server is running'
      : 'Database is disconnected',
    database: connected
      ? 'Connected'
      : 'Disconnected',
    port: PORT,
    timestamp: new Date().toISOString(),
  });
});

// ==================== AUTH ROUTES ====================

app.use('/api/auth', authRoutes);

// ==================== DONATION ROUTES ====================

app.use('/api/donations', donationRoutes);

// ==================== EXPENSE ROUTES ====================

app.use('/api/expenses', expenseRoutes);

// ==================== FUND ROUTES ====================

app.use('/api/funds', fundRoutes);

// ==================== STAFF ROUTES ====================

app.use('/api/staff', staffRoutes);

// ==================== EVENTS & KHATEEB ====================

app.use(
  '/api/events-khateeb',
  eventKhateebRoutes
);

// ==================== BANK & CASH ====================

app.use('/api/bank-cash', bankCashRoutes);

// ==================== REPORTS ====================

app.use('/api/reports', reports);

// ==================== VOTERS ====================

app.use('/api/voters', voterRoutes);

// ==================== ELECTIONS ====================

app.use('/api/elections', electionRoutes);

// ==================== CANDIDATES ====================

app.use('/api/candidates', candidateRoutes);

// ==================== RATINGS ====================

app.use('/api/ratings', ratingRoutes);

// ==================== COMPLAINTS ====================

app.use('/api/complaints', complaintRoutes);

// ==================== USERS & ROLES ====================

app.use('/api/users-roles', userRoleRoutes);

// ==================== AUDITS ====================

app.use('/api/audits', auditRoutes);

// ==================== ASSIGNED TOPICS ====================

app.use(
  '/api/assigned-topics',
  assignedTopicRoutes
);

// ==================== VOTES ====================

app.use('/api/votes', voteRoutes);

// ==================== EVENTS ====================

app.use('/api/events', eventsRouter);

// ==================== QURAN CLASSES ====================

app.use(
  '/api/quran-classes',
  quranClassesRoute
);

// ==================== ISLAMIC CALENDAR ====================

app.use(
  '/api/islamic-calendar',
  islamicCalendarRoute
);

// ==================== SERVICE REQUESTS ====================

app.use(
  '/api/service-requests',
  serviceRequestRoutes
);

// ==================== 404 HANDLER ====================

// Always keep this after all registered routes.

app.use((req, res) => {
  console.error(
    `[404] Route not found: ${req.method} ${req.originalUrl}`
  );

  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    method: req.method,
    path: req.originalUrl,
  });
});

// ==================== GLOBAL ERROR HANDLER ====================

app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', {
    method: req.method,
    path: req.originalUrl,
    message: err.message,
  });

  if (res.headersSent) {
    return next(err);
  }

  let statusCode =
    err.statusCode || err.status || 500;

  if (err.name === 'ValidationError') {
    statusCode = 400;
  }

  if (err.name === 'CastError') {
    statusCode = 400;
  }

  if (err.code === 11000) {
    statusCode = 409;
  }

  if (err.message === 'Not allowed by CORS') {
    statusCode = 403;
  }

  res.status(statusCode).json({
    success: false,
    error:
      statusCode === 500 &&
      process.env.NODE_ENV === 'production'
        ? 'Internal Server Error'
        : err.message || 'Internal Server Error',
  });
});

// ==================== DATABASE CONNECTION ====================

mongoose.connection.on('connected', () => {
  console.log('MongoDB connected successfully');
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

mongoose.connection.on('error', (error) => {
  console.error(
    'MongoDB connection error:',
    error.message
  );
});

// ==================== START SERVER ====================

const startServer = async () => {
  try {
    await mongoose.connect(MONGO_URI);

    console.log(
      `Connected database: ${mongoose.connection.name}`
    );

    app.listen(PORT, '0.0.0.0', () => {
      console.log('====================================');
      console.log(' Hisab-Ul-Khair Backend Started');
      console.log('====================================');
      console.log(` Server Port: ${PORT}`);
      console.log(` API: http://localhost:${PORT}/api`);
      console.log(
        ` Health: http://localhost:${PORT}/api/health`
      );
      console.log('====================================');
    });
  } catch (error) {
    console.error(
      'Failed to start server:',
      error.message
    );

    process.exit(1);
  }
};

startServer();

module.exports = app;
