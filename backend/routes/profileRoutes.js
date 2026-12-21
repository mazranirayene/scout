const express = require('express');
const router = express.Router();
const upload = require('../middlewares/upload');
const { getProfile, updateProfile, changePassword } = require('../controllers/profileController');
const { protect, requireActive } = require('../middlewares/auth');

router.use(protect, requireActive);

router.get('/', getProfile);
router.put('/', upload.single('photo'), updateProfile);
router.patch('/password', changePassword);

module.exports = router;
