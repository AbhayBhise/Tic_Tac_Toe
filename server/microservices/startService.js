require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const connectDatabase = require('../config/database');
const errorHandler = require('../middleware/errorHandler');
const validateEnv = require('../utils/envValidator');
const createAuthRouter = require('./authApp');
const createGameRouter = require('./gameApp');
const createThemeRouter = require('./themeApp');

const serviceName = process.argv[2] || process.env.SERVICE_NAME || 'auth';
const defaultPorts = { auth: 5001, game: 5002, theme: 5003 };

validateEnv();
connectDatabase();

const app = express();
const server = http.createServer(app);
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(helmet());
app.use(compression());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api/', rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false
}));

let io = null;
if (serviceName === 'auth') {
    app.use(createAuthRouter());
} else if (serviceName === 'game') {
    io = new Server(server, {
        cors: { origin: allowedOrigins, methods: ['GET', 'POST'] }
    });
    app.set('io', io);
    app.use(createGameRouter(io));
} else if (serviceName === 'theme') {
    app.use(createThemeRouter());
} else {
    console.error(`Unknown service "${serviceName}". Expected: auth | game | theme`);
    process.exit(1);
}

app.use(errorHandler);

const port = process.env.PORT || defaultPorts[serviceName] || 5001;
server.listen(port, () => {
    console.log(`[${serviceName}-service] running on port ${port}`);
});

const shutdown = (signal) => {
    console.log(`[${serviceName}-service] ${signal} received, shutting down...`);
    if (io) io.close();
    server.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
