const fs = require('fs');
const path = require('path');
const User = require('../Models/User');
const { removeUploadedFile } = require('../middlewares/upload');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\s()-]{8,15}$/;
const GENDERS = ['Male', 'Female'];
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const toProfileUser = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  roles: user.roles,
  status: user.status,
  rejectionReason: user.rejectionReason || '',
  dateOfBirth: user.dateOfBirth,
  gender: user.gender,
  phone: user.phone,
  parentPhone: user.parentPhone,
  healthNotes: user.healthNotes,
  photo: user.photo,
  birthCertificate: user.birthCertificate,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const removeOldPhoto = (photoPath) => {
  if (!photoPath || !photoPath.startsWith('/uploads/profiles/')) return;
  const abs = path.join(__dirname, '..', photoPath);
  fs.unlink(abs, () => {});
};

const validateProfile = (body) => {
  const errors = {};
  const { firstName, lastName, email, dateOfBirth, gender, phone, parentPhone, healthNotes } = body || {};

  if (!firstName || !firstName.trim()) errors.firstName = 'First name is required';
  else if (firstName.trim().length < 2) errors.firstName = 'First name must be at least 2 characters';
  else if (firstName.trim().length > 50) errors.firstName = 'First name must not exceed 50 characters';

  if (!lastName || !lastName.trim()) errors.lastName = 'Last name is required';
  else if (lastName.trim().length < 2) errors.lastName = 'Last name must be at least 2 characters';
  else if (lastName.trim().length > 50) errors.lastName = 'Last name must not exceed 50 characters';

  if (!email || !email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_REGEX.test(email.trim())) errors.email = 'Please enter a valid email address';

  if (!dateOfBirth) {
    errors.dateOfBirth = 'Date of birth is required';
  } else {
    const birthDate = new Date(dateOfBirth);
    if (Number.isNaN(birthDate.getTime())) errors.dateOfBirth = 'Invalid date of birth';
    else if (birthDate > new Date()) errors.dateOfBirth = 'Date of birth cannot be in the future';
  }

  if (!gender) errors.gender = 'Gender is required';
  else if (!GENDERS.includes(gender)) errors.gender = 'Gender must be Male or Female';

  if (!phone || !phone.trim()) errors.phone = 'Phone number is required';
  else if (!PHONE_REGEX.test(phone.trim())) errors.phone = 'Please enter a valid phone number';

  if (!parentPhone || !parentPhone.trim()) errors.parentPhone = 'Parent phone number is required';
  else if (!PHONE_REGEX.test(parentPhone.trim())) {
    errors.parentPhone = 'Please enter a valid phone number';
  }

  if (healthNotes && healthNotes.trim().length > 500) {
    errors.healthNotes = 'Health notes must not exceed 500 characters';
  }

  return errors;
};

exports.getProfile = (req, res) => {
  return res.json({ user: toProfileUser(req.user) });
};

exports.updateProfile = async (req, res) => {
  const file = req.file;

  try {
    const errors = validateProfile(req.body);
    if (file && file.size > MAX_PHOTO_SIZE) {
      errors.photo = 'Profile photo is too large (maximum 5 MB)';
    }

    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const email = req.body.email.trim().toLowerCase();
    const existing = await User.findOne({ email, _id: { $ne: req.user._id } });
    if (existing) {
      removeUploadedFile(file);
      return res.status(409).json({
        message: 'An account with this email already exists',
        errors: { email: 'An account with this email already exists' },
      });
    }

    const user = req.user;
    const oldPhoto = user.photo;

    user.firstName = req.body.firstName.trim();
    user.lastName = req.body.lastName.trim();
    user.email = email;
    user.dateOfBirth = new Date(req.body.dateOfBirth);
    user.gender = req.body.gender;
    user.phone = req.body.phone.trim();
    user.parentPhone = req.body.parentPhone.trim();
    user.healthNotes = req.body.healthNotes ? req.body.healthNotes.trim() : '';

    const wantsDefaultPhoto = req.body.removePhoto === 'true' || req.body.removePhoto === true;
    if (file) {
      user.photo = `/uploads/profiles/${file.filename}`;
      removeOldPhoto(oldPhoto);
    } else if (wantsDefaultPhoto) {
      user.photo = User.DEFAULT_AVATAR;
      removeOldPhoto(oldPhoto);
    }

    await user.save();

    return res.json({
      message: 'Your profile has been updated successfully',
      user: toProfileUser(user),
    });
  } catch (error) {
    removeUploadedFile(file);

    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists',
        errors: { email: 'An account with this email already exists' },
      });
    }

    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    const errors = {};

    if (!currentPassword) errors.currentPassword = 'Current password is required';

    if (!newPassword) errors.newPassword = 'New password is required';
    else if (newPassword.length < 6) errors.newPassword = 'New password must be at least 6 characters';

    if (!confirmPassword) errors.confirmPassword = 'Please confirm your new password';
    else if (newPassword !== confirmPassword) errors.confirmPassword = 'Passwords do not match';

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists' });
    }

    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({
        message: 'Current password is incorrect',
        errors: { currentPassword: 'Current password is incorrect' },
      });
    }

    user.password = newPassword;
    await user.save();

    return res.json({ message: 'Your password has been updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
