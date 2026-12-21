const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Song = require('../Models/Song');
const { removeUploadedFile } = require('../middlewares/upload');

const AUTHOR_FIELDS = 'firstName lastName email roles photo';

const removeSongAudio = (audioPath) => {
  if (!audioPath || !audioPath.startsWith('/uploads/songs/')) return;
  const absolute = path.join(__dirname, '..', audioPath);
  fs.unlink(absolute, () => {});
};

const toSong = (song, withLyrics = false) => {
  const author = song.addedBy && song.addedBy._id ? song.addedBy : null;
  const base = {
    id: song._id,
    title: song.title,
    audio: song.audio || null,
    hasAudio: Boolean(song.audio),
    addedBy: author
      ? {
          id: author._id,
          firstName: author.firstName,
          lastName: author.lastName,
          email: author.email,
          roles: author.roles,
          photo: author.photo,
        }
      : null,
    createdAt: song.createdAt,
    updatedAt: song.updatedAt,
  };
  return withLyrics ? { ...base, lyrics: song.lyrics } : base;
};

const findSongOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'Song not found' });
    return null;
  }
  const song = await Song.findById(id);
  if (!song) {
    res.status(404).json({ message: 'Song not found' });
    return null;
  }
  return song;
};

const validateSongPayload = (body) => {
  const errors = {};
  const title = String(body?.title ?? '').trim();
  const lyrics = String(body?.lyrics ?? '').trim();

  if (!title) errors.title = 'Song title is required';
  else if (title.length < 2) errors.title = 'Song title must be at least 2 characters';
  else if (title.length > 120) errors.title = 'Song title must not exceed 120 characters';

  if (!lyrics) errors.lyrics = 'Song lyrics are required';
  else if (lyrics.length > 20000) errors.lyrics = 'Song lyrics must not exceed 20000 characters';

  return { errors, data: { title, lyrics } };
};

exports.listSongs = async (req, res) => {
  try {
    const songs = await Song.find().populate('addedBy', AUTHOR_FIELDS).sort({ title: 1, _id: 1 });
    return res.json({ songs: songs.map((song) => toSong(song)) });
  } catch (error) {
    console.error('List songs error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getSong = async (req, res) => {
  try {
    const song = await findSongOr404(req.params.songId, res);
    if (!song) return;
    await song.populate('addedBy', AUTHOR_FIELDS);
    return res.json({ song: toSong(song, true) });
  } catch (error) {
    console.error('Get song error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.createSong = async (req, res) => {
  const file = req.file;
  try {
    const { errors, data } = validateSongPayload(req.body);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const song = await Song.create({
      title: data.title,
      lyrics: data.lyrics,
      audio: file ? `/uploads/songs/${file.filename}` : null,
      addedBy: req.user._id,
    });
    await song.populate('addedBy', AUTHOR_FIELDS);

    return res.status(201).json({
      message: `Song "${song.title}" has been added`,
      song: toSong(song, true),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Create song error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateSong = async (req, res) => {
  const file = req.file;
  try {
    const song = await findSongOr404(req.params.songId, res);
    if (!song) {
      removeUploadedFile(file);
      return;
    }

    const { errors, data } = validateSongPayload(req.body);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const oldAudio = song.audio;
    song.title = data.title;
    song.lyrics = data.lyrics;

    const removeAudio = req.body?.removeAudio === 'true' || req.body?.removeAudio === true;
    if (file) {
      song.audio = `/uploads/songs/${file.filename}`;
      removeSongAudio(oldAudio);
    } else if (removeAudio) {
      song.audio = null;
      removeSongAudio(oldAudio);
    }

    await song.save();
    await song.populate('addedBy', AUTHOR_FIELDS);

    return res.json({
      message: `Song "${song.title}" has been updated`,
      song: toSong(song, true),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Update song error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteSong = async (req, res) => {
  try {
    const song = await findSongOr404(req.params.songId, res);
    if (!song) return;

    const audio = song.audio;
    await song.deleteOne();
    removeSongAudio(audio);

    return res.json({ message: `Song "${song.title}" has been deleted` });
  } catch (error) {
    console.error('Delete song error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
