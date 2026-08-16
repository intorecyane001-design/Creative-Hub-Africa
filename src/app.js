const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', routes);

// 404 + centralized error handling (must be last).
app.use(notFound);
app.use(errorHandler);

module.exports = app;
