const express = require('express');
const router = express.Router();
const { register, login, getMe, checkUsername, forgotPassword, resetPassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const {
    registerValidation,
    loginValidation,
    checkUsernameValidation,
    forgotPasswordValidation,
    resetPasswordValidation
} = require('../utils/validation');

router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);
router.get('/me', protect, getMe);
router.get('/check-username', checkUsernameValidation, checkUsername);
router.post('/forgot-password', forgotPasswordValidation, forgotPassword);
router.post('/reset-password/:token', resetPasswordValidation, resetPassword);

module.exports = router;
