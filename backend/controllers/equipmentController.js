const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const EquipmentType = require('../Models/EquipmentType');
const EquipmentItem = require('../Models/EquipmentItem');
const User = require('../Models/User');
const { removeUploadedFile } = require('../middlewares/upload');
const { EQUIPMENT_STATUSES, DEFAULT_EQUIPMENT_PHOTO } = EquipmentItem;

const ASSIGNEE_FIELDS = 'firstName lastName email photo';

const STATUS_COUNT_KEYS = {
  available: 'available',
  broken: 'broken',
  maintenance: 'maintenance',
  in_use: 'inUse',
};

const emptyCounts = () => ({ total: 0, available: 0, broken: 0, maintenance: 0, inUse: 0 });

const removeEquipmentPhoto = (photoPath) => {
  if (!photoPath || !photoPath.startsWith('/uploads/equipment/')) return;
  const absolute = path.join(__dirname, '..', photoPath);
  fs.unlink(absolute, () => {});
};

const toEquipmentItem = (item) => {
  const assignee = item.assignedTo && item.assignedTo._id ? item.assignedTo : null;
  return {
    id: item._id,
    type: item.type && item.type._id ? item.type._id : item.type,
    name: item.name,
    photo: item.photo || DEFAULT_EQUIPMENT_PHOTO,
    status: item.status,
    assignedTo: assignee
      ? {
          id: assignee._id,
          firstName: assignee.firstName,
          lastName: assignee.lastName,
          email: assignee.email,
          photo: assignee.photo,
        }
      : null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
};

const findTypeOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'Equipment not found' });
    return null;
  }
  const type = await EquipmentType.findById(id);
  if (!type) {
    res.status(404).json({ message: 'Equipment not found' });
    return null;
  }
  return type;
};

const findItemOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'Equipment item not found' });
    return null;
  }
  const item = await EquipmentItem.findById(id);
  if (!item) {
    res.status(404).json({ message: 'Equipment item not found' });
    return null;
  }
  return item;
};

exports.listEquipment = async (req, res) => {
  try {
    const [types, grouped] = await Promise.all([
      EquipmentType.find().sort({ _id: 1 }),
      EquipmentItem.aggregate([
        { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } },
      ]),
    ]);

    const countsByType = new Map();
    const totals = { types: types.length, ...emptyCounts() };

    grouped.forEach((entry) => {
      const typeId = String(entry._id.type);
      const counts = countsByType.get(typeId) || emptyCounts();
      const key = STATUS_COUNT_KEYS[entry._id.status];
      if (key) counts[key] += entry.count;
      counts.total += entry.count;
      countsByType.set(typeId, counts);

      if (key) totals[key] += entry.count;
      totals.total += entry.count;
    });

    return res.json({
      types: types.map((type) => ({
        id: type._id,
        name: type.name,
        ...(countsByType.get(String(type._id)) || emptyCounts()),
      })),
      totals,
    });
  } catch (error) {
    console.error('List equipment error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const validateTypeName = async (rawName, excludeId = null) => {
  const errors = {};
  const name = String(rawName ?? '').trim();

  if (!name) errors.name = 'Equipment name is required';
  else if (name.length < 2) errors.name = 'Equipment name must be at least 2 characters';
  else if (name.length > 80) errors.name = 'Equipment name must not exceed 80 characters';

  if (!errors.name) {
    const query = { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } };
    if (excludeId) query._id = { $ne: excludeId };
    const existing = await EquipmentType.findOne(query);
    if (existing) errors.name = 'This equipment type already exists';
  }

  return { errors, name };
};

const countTypeItems = async (typeId) => {
  const grouped = await EquipmentItem.aggregate([
    { $match: { type: typeId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const counts = emptyCounts();
  grouped.forEach((entry) => {
    const key = STATUS_COUNT_KEYS[entry._id];
    if (key) counts[key] += entry.count;
    counts.total += entry.count;
  });
  return counts;
};

exports.createEquipmentType = async (req, res) => {
  try {
    const { errors, name } = await validateTypeName(req.body?.name);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const type = await EquipmentType.create({ name });
    return res.status(201).json({
      message: `Equipment type "${type.name}" has been added`,
      type: { id: type._id, name: type.name, ...emptyCounts() },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        message: 'Please check the form fields',
        errors: { name: 'This equipment type already exists' },
      });
    }
    console.error('Create equipment type error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateEquipmentType = async (req, res) => {
  try {
    const type = await findTypeOr404(req.params.typeId, res);
    if (!type) return;

    const { errors, name } = await validateTypeName(req.body?.name, type._id);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    type.name = name;
    await type.save();
    const counts = await countTypeItems(type._id);

    return res.json({
      message: `Equipment type "${type.name}" has been updated`,
      type: { id: type._id, name: type.name, ...counts },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        message: 'Please check the form fields',
        errors: { name: 'This equipment type already exists' },
      });
    }
    console.error('Update equipment type error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteEquipmentType = async (req, res) => {
  try {
    const type = await findTypeOr404(req.params.typeId, res);
    if (!type) return;

    const itemCount = await EquipmentItem.countDocuments({ type: type._id });
    if (itemCount > 0) {
      return res.status(400).json({
        message: `Cannot delete "${type.name}": it still contains ${itemCount} item${itemCount === 1 ? '' : 's'}. Delete its items first.`,
      });
    }

    await type.deleteOne();
    return res.json({ message: `Equipment type "${type.name}" has been deleted` });
  } catch (error) {
    console.error('Delete equipment type error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.listAssignableUsers = async (req, res) => {
  try {
    const users = await User.find({ status: 'active' })
      .sort({ firstName: 1, lastName: 1 })
      .select('firstName lastName email roles photo');
    return res.json({
      users: users.map((user) => ({
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        roles: user.roles,
        photo: user.photo,
      })),
    });
  } catch (error) {
    console.error('List assignable users error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getEquipment = async (req, res) => {
  try {
    const type = await findTypeOr404(req.params.typeId, res);
    if (!type) return;

    const items = await EquipmentItem.find({ type: type._id })
      .populate('assignedTo', ASSIGNEE_FIELDS)
      .sort({ createdAt: 1, _id: 1 });

    return res.json({
      type: { id: type._id, name: type.name },
      items: items.map(toEquipmentItem),
    });
  } catch (error) {
    console.error('Get equipment error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

const validateItemPayload = async (body) => {
  const errors = {};
  const name = String(body?.name ?? '').trim();
  const status = String(body?.status ?? '').trim();
  let assignedTo = null;

  if (!name) errors.name = 'Equipment name is required';
  else if (name.length < 2) errors.name = 'Equipment name must be at least 2 characters';
  else if (name.length > 80) errors.name = 'Equipment name must not exceed 80 characters';

  if (!EQUIPMENT_STATUSES.includes(status)) {
    errors.status = 'Please select a valid status';
  } else if (status === 'in_use') {
    const userId = String(body?.assignedTo ?? '').trim();
    if (!userId) {
      errors.assignedTo = 'Please select the user using this equipment';
    } else if (!mongoose.isValidObjectId(userId)) {
      errors.assignedTo = 'Please select a valid user';
    } else {
      const user = await User.findById(userId);
      if (!user || user.status !== 'active') {
        errors.assignedTo = 'Please select an active user';
      } else {
        assignedTo = user._id;
      }
    }
  }

  return { errors, data: { name, status, assignedTo } };
};

exports.createEquipmentItem = async (req, res) => {
  const file = req.file;
  try {
    const type = await findTypeOr404(req.params.typeId, res);
    if (!type) {
      removeUploadedFile(file);
      return;
    }

    const { errors, data } = await validateItemPayload(req.body);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const item = await EquipmentItem.create({
      type: type._id,
      name: data.name,
      status: data.status,
      assignedTo: data.assignedTo,
      photo: file ? `/uploads/equipment/${file.filename}` : DEFAULT_EQUIPMENT_PHOTO,
    });
    await item.populate('assignedTo', ASSIGNEE_FIELDS);

    return res.status(201).json({
      message: `Equipment "${item.name}" has been added`,
      item: toEquipmentItem(item),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Create equipment error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateEquipmentItem = async (req, res) => {
  const file = req.file;
  try {
    const item = await findItemOr404(req.params.itemId, res);
    if (!item) {
      removeUploadedFile(file);
      return;
    }

    const { errors, data } = await validateItemPayload(req.body);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const oldPhoto = item.photo;
    item.name = data.name;
    item.status = data.status;
    item.assignedTo = data.assignedTo;

    const removePhoto = req.body?.removePhoto === 'true' || req.body?.removePhoto === true;
    if (file) {
      item.photo = `/uploads/equipment/${file.filename}`;
      removeEquipmentPhoto(oldPhoto);
    } else if (removePhoto) {
      item.photo = DEFAULT_EQUIPMENT_PHOTO;
      removeEquipmentPhoto(oldPhoto);
    }

    await item.save();
    await item.populate('assignedTo', ASSIGNEE_FIELDS);

    return res.json({
      message: `Equipment "${item.name}" has been updated`,
      item: toEquipmentItem(item),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Update equipment error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteEquipmentItem = async (req, res) => {
  try {
    const item = await findItemOr404(req.params.itemId, res);
    if (!item) return;

    const photo = item.photo;
    await item.deleteOne();
    removeEquipmentPhoto(photo);

    return res.json({ message: `Equipment "${item.name}" has been deleted` });
  } catch (error) {
    console.error('Delete equipment error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
