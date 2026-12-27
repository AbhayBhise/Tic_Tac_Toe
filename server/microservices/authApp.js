const express = require('express');
const authRoutes = require('../routes/auth');
const userRoutes = require('../routes/user');

/**
 * Auth & User Microservice router/app.
 * Handles authentication, password reset, user profile, and match history.
 */
const createAuthRouter = () => {
    const router = express.Router();

    router.get('/api/auth/health', (req, res) => {
        res.status(200).json({ success: true, service: 'auth-user-service' });
    });

    router.use('/api/auth', authRoutes);
    router.use('/api/user', userRoutes);

    return router;
};

module.exports = createAuthRouter;
