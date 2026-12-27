const express = require('express');
const themeRoutes = require('../routes/theme');

/**
 * Theme & Economy Microservice router/app.
 * Handles theme catalog, coin-based atomic purchases, and active theme selection.
 */
const createThemeRouter = () => {
    const router = express.Router();

    router.get('/api/themes/health', (req, res) => {
        res.status(200).json({ success: true, service: 'theme-economy-service' });
    });

    router.use('/api/themes', themeRoutes);

    return router;
};

module.exports = createThemeRouter;
