const express = require('express');
const router = express.Router();
const { register, login, getMe, checkUsername } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { registerValidation, loginValidation, checkUsernameValidation } = require('../utils/validation');

router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);
router.get('/me', protect, getMe);
router.get('/check-username', checkUsernameValidation, checkUsername);

module.exports = router;
