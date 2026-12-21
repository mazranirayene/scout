const express = require('express');
const router = express.Router();
const songUpload = require('../middlewares/songUpload');
const {
  listSongs,
  getSong,
  createSong,
  updateSong,
  deleteSong,
} = require('../controllers/songController');
const { protect, requireActive, requireRole } = require('../middlewares/auth');

const SONG_MANAGERS = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Song_Leader'];

router.use(protect, requireActive);

router.get('/', listSongs);
router.get('/:songId', getSong);
router.post('/', requireRole(...SONG_MANAGERS), songUpload.single('audio'), createSong);
router.put('/:songId', requireRole(...SONG_MANAGERS), songUpload.single('audio'), updateSong);
router.delete('/:songId', requireRole(...SONG_MANAGERS), deleteSong);

module.exports = router;
