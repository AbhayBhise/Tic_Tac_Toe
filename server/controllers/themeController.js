const Theme = require('../models/Theme');
const User = require('../models/User');

// @desc    Get all themes
// @route   GET /api/themes
// @access  Public
const getThemes = async (req, res) => {
    try {
        const themes = await Theme.find().sort({ price: 1, name: 1 }).lean();

        // If user is logged in, add ownership info from req.user (already loaded by protect)
        if (req.user) {
            const ownedThemes = req.user.ownedThemes || [];
            const themesWithOwnership = themes.map(theme => ({
                ...theme,
                owned: theme.price === 0 || ownedThemes.includes(theme.id),
                selected: req.user.selectedTheme === theme.id
            }));

            return res.status(200).json({
                success: true,
                data: themesWithOwnership,
                userCoins: req.user.coins || 0
            });
        }

        res.status(200).json({
            success: true,
            data: themes
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// @desc    Purchase a theme
// @route   POST /api/themes/:themeId/purchase
// @access  Private
const purchaseTheme = async (req, res) => {
    try {
        const { themeId } = req.params;

        const theme = await Theme.findOne({ id: themeId }).lean();
        if (!theme) {
            return res.status(404).json({
                success: false,
                message: 'Theme not found'
            });
        }

        // Atomic conditional update prevents double-spend race conditions
        const updatedUser = await User.findOneAndUpdate(
            {
                _id: req.user._id,
                coins: { $gte: theme.price },
                ownedThemes: { $ne: themeId }
            },
            {
                $inc: { coins: -theme.price },
                $addToSet: { ownedThemes: themeId }
            },
            { new: true }
        ).select('coins ownedThemes');

        if (!updatedUser) {
            const currentUser = await User.findById(req.user._id).select('coins ownedThemes').lean();
            if (currentUser?.ownedThemes.includes(themeId)) {
                return res.status(400).json({
                    success: false,
                    message: 'You already own this theme'
                });
            }
            return res.status(400).json({
                success: false,
                message: `Insufficient coins. You need ${theme.price} coins but have ${currentUser?.coins ?? 0}`,
                required: theme.price,
                current: currentUser?.coins ?? 0
            });
        }

        res.status(200).json({
            success: true,
            message: `Successfully purchased ${theme.name}!`,
            data: {
                theme,
                remainingCoins: updatedUser.coins
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// @desc    Select/activate a theme
// @route   PUT /api/themes/:themeId/select
// @access  Private
const selectTheme = async (req, res) => {
    try {
        const { themeId } = req.params;
        const theme = await Theme.findOne({ id: themeId }).lean();

        if (!theme) {
            return res.status(404).json({
                success: false,
                message: 'Theme not found'
            });
        }

        // Check ownership from req.user (free themes are always accessible)
        if (theme.price > 0 && !req.user.ownedThemes?.includes(themeId)) {
            return res.status(403).json({
                success: false,
                message: 'You do not own this theme'
            });
        }

        await User.updateOne({ _id: req.user._id }, { $set: { selectedTheme: themeId } });

        res.status(200).json({
            success: true,
            message: `Theme changed to ${theme?.name || themeId}`,
            data: {
                selectedTheme: themeId
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getThemes,
    purchaseTheme,
    selectTheme
};
