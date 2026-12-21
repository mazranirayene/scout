const express = require('express');
const router = express.Router();
const upload = require('../middlewares/upload');
const { register, login } = require('../controllers/authController');

const registerUploads = upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'birthCertificate', maxCount: 1 },
]);

router.post('/register', registerUploads, register);
router.post('/login', login);

module.exports = router;
