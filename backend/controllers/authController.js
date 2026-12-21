const jwt = require('jsonwebtoken');
const User = require('../Models/User');
const { removeUploadedFiles } = require('../middlewares/upload');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\s()-]{8,15}$/;
const GENDERS = ['Male', 'Female'];

const signToken = (user) =>
  jwt.sign({ id: user._id, roles: user.roles }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const toPublicUser = (user) => ({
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

const createValidationErrors = (body, certificateFile) => {
  const errors = {};
  const {
    firstName,
    lastName,
    email,
    password,
    confirmPassword,
    dateOfBirth,
    gender,
    phone,
    parentPhone,
    healthNotes,
  } = body;

  if (!firstName || !firstName.trim()) errors.firstName = 'First name is required';
  else if (firstName.trim().length < 2) errors.firstName = 'First name must be at least 2 characters';

  if (!lastName || !lastName.trim()) errors.lastName = 'Last name is required';
  else if (lastName.trim().length < 2) errors.lastName = 'Last name must be at least 2 characters';

  if (!email || !email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_REGEX.test(email.trim())) errors.email = 'Please enter a valid email address';

  if (!password) errors.password = 'Password is required';
  else if (password.length < 6) errors.password = 'Password must be at least 6 characters';

  if (!confirmPassword) errors.confirmPassword = 'Please confirm your password';
  else if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match';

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

  if (!certificateFile) errors.birthCertificate = 'Birth certificate (PDF) is required';

  return errors;
};

exports.register = async (req, res) => {
  const files = req.files || {};
  const photoFile = files.photo?.[0];
  const certificateFile = files.birthCertificate?.[0];

  try {
    const errors = createValidationErrors(req.body, certificateFile);

    if (Object.keys(errors).length > 0) {
      removeUploadedFiles(files);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const email = req.body.email.trim().toLowerCase();
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      removeUploadedFiles(files);
      return res.status(409).json({
        message: 'An account with this email already exists',
        errors: { email: 'An account with this email already exists' },
      });
    }

    const user = await User.create({
      firstName: req.body.firstName.trim(),
      lastName: req.body.lastName.trim(),
      email,
      password: req.body.password,
      roles: ['Scout'],
      status: 'pending',
      rejectionReason: '',
      dateOfBirth: new Date(req.body.dateOfBirth),
      gender: req.body.gender,
      phone: req.body.phone.trim(),
      parentPhone: req.body.parentPhone.trim(),
      healthNotes: req.body.healthNotes ? req.body.healthNotes.trim() : '',
      photo: photoFile
        ? `/uploads/profiles/${photoFile.filename}`
        : User.DEFAULT_AVATAR,
      birthCertificate: `/uploads/certificates/${certificateFile.filename}`,
    });

    const token = signToken(user);

    return res.status(201).json({
      message: 'Account created successfully. Your activation request has been sent to the administration.',
      token,
      user: toPublicUser(user),
    });
  } catch (error) {
    removeUploadedFiles(files);

    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists',
        errors: { email: 'An account with this email already exists' },
      });
    }

    console.error('Register error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select(
      '+password'
    );

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user);

    return res.json({
      message: 'Login successful',
      token,
      user: toPublicUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
