const mongoose = require('mongoose');
const User = require('../Models/User');
const { ROLES, ACCOUNT_STATUSES } = User;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toAdminUser = (user) => ({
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

const findUserOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'User not found' });
    return null;
  }
  const user = await User.findById(id);
  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return null;
  }
  return user;
};

exports.listUsers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const role = String(req.query.role || '').trim();
    const status = String(req.query.status || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 8));

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }];
    }
    if (ROLES.includes(role)) filter.roles = role;
    if (ACCOUNT_STATUSES.includes(status)) filter.status = status;

    const [users, total, countsRaw] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
      User.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const counts = { total: 0, active: 0, pending: 0, rejected: 0, disabled: 0 };
    countsRaw.forEach((item) => {
      if (ACCOUNT_STATUSES.includes(item._id)) counts[item._id] = item.count;
      counts.total += item.count;
    });

    return res.json({
      users: users.map(toAdminUser),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      limit,
      counts,
    });
  } catch (error) {
    console.error('List users error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getPendingRequests = async (req, res) => {
  try {
    const users = await User.find({ status: 'pending' }).sort({ createdAt: -1 });
    return res.json({ users: users.map(toAdminUser), count: users.length });
  } catch (error) {
    console.error('Pending requests error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getUser = async (req, res) => {
  try {
    const user = await findUserOr404(req.params.id, res);
    if (!user) return;
    return res.json({ user: toAdminUser(user) });
  } catch (error) {
    console.error('Get user error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

const sortRoles = (roles) => ROLES.filter((role) => roles.includes(role));
const sameRoles = (a = [], b = []) => a.length === b.length && a.every((role) => b.includes(role));

exports.updateRoles = async (req, res) => {
  try {
    const input = req.body?.roles;
    if (!Array.isArray(input) || input.length === 0) {
      return res.status(400).json({ message: 'Please select at least one role' });
    }
    if (!input.every((role) => ROLES.includes(role))) {
      return res.status(400).json({ message: 'Please select valid roles' });
    }
    const roles = sortRoles([...new Set(input)]);

    const user = await findUserOr404(req.params.id, res);
    if (!user) return;

    if (String(user._id) === String(req.user._id) && !sameRoles(user.roles, roles)) {
      return res.status(400).json({ message: 'You cannot change your own roles' });
    }

    user.roles = roles;
    await user.save();

    return res.json({
      message: `Roles updated for ${user.firstName} ${user.lastName}`,
      user: toAdminUser(user),
    });
  } catch (error) {
    console.error('Update roles error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'disabled'].includes(status)) {
      return res.status(400).json({ message: 'Status must be active or disabled' });
    }

    const user = await findUserOr404(req.params.id, res);
    if (!user) return;

    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot change the status of your own account' });
    }

    user.status = status;
    user.rejectionReason = '';
    await user.save();

    return res.json({
      message:
        status === 'active'
          ? `${user.firstName} ${user.lastName} is now active`
          : `${user.firstName} ${user.lastName} has been deactivated`,
      user: toAdminUser(user),
    });
  } catch (error) {
    console.error('Update status error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.approveRequest = async (req, res) => {
  try {
    const user = await findUserOr404(req.params.id, res);
    if (!user) return;

    if (user.status !== 'pending') {
      return res.status(400).json({ message: 'This account is not awaiting activation' });
    }

    user.status = 'active';
    user.rejectionReason = '';
    await user.save();

    return res.json({
      message: `${user.firstName} ${user.lastName} has been activated`,
      user: toAdminUser(user),
    });
  } catch (error) {
    console.error('Approve request error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.rejectRequest = async (req, res) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      return res.status(400).json({
        message: 'A refusal reason is required',
        errors: { reason: 'Please write the reason for refusing this account' },
      });
    }
    if (reason.length > 500) {
      return res.status(400).json({
        message: 'The refusal reason must not exceed 500 characters',
        errors: { reason: 'Reason must not exceed 500 characters' },
      });
    }

    const user = await findUserOr404(req.params.id, res);
    if (!user) return;

    if (user.status !== 'pending') {
      return res.status(400).json({ message: 'This account is not awaiting activation' });
    }

    user.status = 'rejected';
    user.rejectionReason = reason;
    await user.save();

    return res.json({
      message: `Account request for ${user.firstName} ${user.lastName} has been refused`,
      user: toAdminUser(user),
    });
  } catch (error) {
    console.error('Reject request error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
