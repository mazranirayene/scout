const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const DEFAULT_AVATAR = '/uploads/default-avatar.svg';

const ROLES = [
  'Scout_Group_Leader',
  'Assistant_Scout_Group_Leader',
  'Troop_Leader',
  'Assistant_Troop_Leader',
  'Troop_General_Secretary',
  'Troop_Equipment_Manager',
  'Troop_Song_Leader',
  'Troop_Treasurer',
  'Leader',
  'General_Secretary',
  'Equipment_Manager',
  'Treasurer',
  'Song_Leader',
  'Scout_Photography_Leader',
  'Scout',
];

const ACCOUNT_STATUSES = ['pending', 'active', 'rejected', 'disabled'];

const isScoutMember = function () {
  return !Array.isArray(this.roles) || !this.roles.includes('Scout_Group_Leader');
};

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    roles: {
      type: [{ type: String, enum: ROLES }],
      default: () => ['Scout'],
      validate: {
        validator: (value) =>
          Array.isArray(value) && value.length > 0 && new Set(value).size === value.length,
        message: 'At least one valid role is required',
      },
    },
    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      required: isScoutMember,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female'],
      required: isScoutMember,
    },
    phone: {
      type: String,
      trim: true,
      required: isScoutMember,
    },
    parentPhone: {
      type: String,
      trim: true,
      required: isScoutMember,
    },
    healthNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    photo: {
      type: String,
      default: DEFAULT_AVATAR,
    },
    birthCertificate: {
      type: String,
      required: isScoutMember,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.hasRole = function (role) {
  return Array.isArray(this.roles) && this.roles.includes(role);
};

module.exports = mongoose.model('User', userSchema);
module.exports.DEFAULT_AVATAR = DEFAULT_AVATAR;
module.exports.ROLES = ROLES;
module.exports.ACCOUNT_STATUSES = ACCOUNT_STATUSES;
