const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Troop = require('../Models/Troop');
const User = require('../Models/User');
const Report = require('../Models/Report');
const { removeUploadedFile } = require('../middlewares/upload');

const { STRUCTURE_ROLES, MAX_SIMPLE_PLACES, MAX_MEMBERS_LIMIT, MIN_FOUNDED_YEAR } = Troop;

const ADMIN_ROLES = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader'];
const USER_FIELDS = 'firstName lastName email photo';
const LOGO_PREFIX = '/uploads/troops/';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isAdminUser = (user) =>
  Array.isArray(user?.roles) && user.roles.some((role) => ADMIN_ROLES.includes(role));

const idOf = (value) => (value && value._id ? String(value._id) : value ? String(value) : '');

const canManageTroop = (user, troop) => {
  if (isAdminUser(user)) return true;
  return (
    Array.isArray(user?.roles) &&
    user.roles.includes('Troop_Leader') &&
    idOf(troop.troopLeader) === String(user._id)
  );
};

const removeTroopLogo = (logoPath) => {
  if (!logoPath || !logoPath.startsWith(LOGO_PREFIX)) return;
  fs.unlink(path.join(__dirname, '..', logoPath), () => {});
};

const toUserSummary = (user) => {
  if (!user || !user._id) return null;
  return {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    photo: user.photo,
  };
};

const populateTroop = (query) =>
  query.populate([
    { path: 'troopLeader', select: USER_FIELDS },
    { path: 'leaders', select: USER_FIELDS },
    ...STRUCTURE_ROLES.map((role) => ({ path: `structure.${role}`, select: USER_FIELDS })),
    { path: 'leaderSlots.leader', select: USER_FIELDS },
  ]);

const countPlaces = (troop) => {
  let assigned = 0;
  const slots = troop.structure || {};
  STRUCTURE_ROLES.forEach((role) => {
    if (slots[role]) assigned += 1;
  });
  (troop.leaderSlots || []).forEach((slot) => {
    if (slot.leader) assigned += 1;
  });
  return { assigned, total: STRUCTURE_ROLES.length + (troop.leaderSlots || []).length };
};

const toSummary = (troop) => {
  const { assigned, total } = countPlaces(troop);
  return {
    id: troop._id,
    name: troop.name,
    logo: troop.logo || null,
    foundedAt: troop.foundedAt,
    maxMembers: troop.maxMembers,
    troopLeader: toUserSummary(troop.troopLeader),
    leadersCount: (troop.leaders || []).length,
    assignedPlaces: assigned,
    totalPlaces: total,
    createdAt: troop.createdAt,
    updatedAt: troop.updatedAt,
  };
};

const toDetail = (troop) => {
  const { assigned, total } = countPlaces(troop);
  const slots = {};
  STRUCTURE_ROLES.forEach((role) => {
    slots[role] = toUserSummary(troop.structure ? troop.structure[role] : null);
  });
  return {
    id: troop._id,
    name: troop.name,
    logo: troop.logo || null,
    foundedAt: troop.foundedAt,
    maxMembers: troop.maxMembers,
    troopLeader: toUserSummary(troop.troopLeader),
    leaders: (troop.leaders || []).map(toUserSummary).filter(Boolean),
    structure: {
      slots,
      leaderSlots: (troop.leaderSlots || []).map((slot) => toUserSummary(slot.leader)),
    },
    assignedPlaces: assigned,
    totalPlaces: total,
    createdAt: troop.createdAt,
    updatedAt: troop.updatedAt,
  };
};

const loadTroopForUser = async (req, res) => {
  const { troopId } = req.params;
  if (!mongoose.isValidObjectId(troopId)) {
    res.status(404).json({ message: 'Troop not found' });
    return null;
  }
  const troop = await populateTroop(Troop.findById(troopId));
  if (!troop) {
    res.status(404).json({ message: 'Troop not found' });
    return null;
  }
  if (!canManageTroop(req.user, troop)) {
    res.status(403).json({ message: 'You can only manage the troops assigned to you' });
    return null;
  }
  return troop;
};

const validateTroopPayload = async (body, excludeId = null) => {
  const errors = {};
  const name = String(body?.name ?? '').trim();

  if (!name) errors.name = 'Troop name is required';
  else if (name.length < 2) errors.name = 'Troop name must be at least 2 characters';
  else if (name.length > 80) errors.name = 'Troop name must not exceed 80 characters';

  if (!errors.name) {
    const query = { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } };
    if (excludeId) query._id = { $ne: excludeId };
    const existing = await Troop.findOne(query);
    if (existing) errors.name = 'A troop with this name already exists';
  }

  let foundedAt = null;
  const rawDate = String(body?.foundedAt ?? '').trim();
  if (!rawDate) {
    errors.foundedAt = 'Creation date is required';
  } else {
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) {
      errors.foundedAt = 'Please enter a valid creation date';
    } else {
      const now = new Date();
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      if (parsed.getTime() > endOfToday.getTime()) {
        errors.foundedAt = 'Creation date cannot be in the future';
      } else if (parsed.getUTCFullYear() < MIN_FOUNDED_YEAR) {
        errors.foundedAt = `Creation date must be after ${MIN_FOUNDED_YEAR}`;
      } else {
        foundedAt = parsed;
      }
    }
  }

  let maxMembers = null;
  const rawMax = String(body?.maxMembers ?? '').trim();
  if (!rawMax) {
    errors.maxMembers = 'Maximum number of members is required';
  } else if (!/^\d+$/.test(rawMax)) {
    errors.maxMembers = 'Maximum number of members must be a whole number';
  } else {
    const value = Number(rawMax);
    if (value < 1 || value > MAX_MEMBERS_LIMIT) {
      errors.maxMembers = `Maximum number of members must be between 1 and ${MAX_MEMBERS_LIMIT}`;
    } else {
      maxMembers = value;
    }
  }

  let troopLeader = null;
  const rawLeader = String(body?.troopLeader ?? '').trim();
  if (!rawLeader) {
    errors.troopLeader = 'Please select a Troop Leader';
  } else if (!mongoose.isValidObjectId(rawLeader)) {
    errors.troopLeader = 'Please select a valid Troop Leader';
  } else {
    const leader = await User.findById(rawLeader);
    if (!leader || leader.status !== 'active' || !leader.hasRole('Troop_Leader')) {
      errors.troopLeader = 'Please select an active user with the Troop Leader role';
    } else {
      troopLeader = leader._id;
    }
  }

  return { errors, data: { name, foundedAt, maxMembers, troopLeader } };
};

exports.listTroops = async (req, res) => {
  try {
    const troops = await populateTroop(Troop.find().sort({ name: 1, _id: 1 }));
    const summaries = troops.map(toSummary);
    const totals = {
      troops: summaries.length,
      leaders: summaries.reduce((sum, troop) => sum + troop.leadersCount, 0),
      assigned: summaries.reduce((sum, troop) => sum + troop.assignedPlaces, 0),
      slots: summaries.reduce((sum, troop) => sum + troop.totalPlaces, 0),
    };
    return res.json({ troops: summaries, totals });
  } catch (error) {
    console.error('List troops error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.listMyTroops = async (req, res) => {
  try {
    const troops = await Troop.find({ troopLeader: req.user._id })
      .sort({ name: 1, _id: 1 })
      .select('name logo');
    return res.json({
      troops: troops.map((troop) => ({ id: troop._id, name: troop.name, logo: troop.logo || null })),
    });
  } catch (error) {
    console.error('List my troops error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.listSecretaryTroops = async (req, res) => {
  try {
    const troops = await Troop.find({ 'structure.Troop_General_Secretary': req.user._id })
      .sort({ name: 1, _id: 1 })
      .select('name logo');
    return res.json({
      troops: troops.map((troop) => ({ id: troop._id, name: troop.name, logo: troop.logo || null })),
    });
  } catch (error) {
    console.error('List secretary troops error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getTroopOptions = async (req, res) => {
  try {
    const [troopLeaders, leaders] = await Promise.all([
      User.find({ status: 'active', roles: 'Troop_Leader' })
        .sort({ firstName: 1, lastName: 1 })
        .select(USER_FIELDS),
      User.find({ status: 'active', roles: 'Leader' })
        .sort({ firstName: 1, lastName: 1 })
        .select(USER_FIELDS),
    ]);
    return res.json({
      troopLeaders: troopLeaders.map(toUserSummary),
      leaders: leaders.map(toUserSummary),
    });
  } catch (error) {
    console.error('Get troop options error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.createTroop = async (req, res) => {
  const file = req.file;
  try {
    const { errors, data } = await validateTroopPayload(req.body);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const created = await Troop.create({
      name: data.name,
      foundedAt: data.foundedAt,
      maxMembers: data.maxMembers,
      troopLeader: data.troopLeader,
      logo: file ? `${LOGO_PREFIX}${file.filename}` : null,
      createdBy: req.user._id,
    });
    const troop = await populateTroop(Troop.findById(created._id));

    return res.status(201).json({
      message: `Troop "${created.name}" has been created`,
      troop: toDetail(troop),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Create troop error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getTroop = async (req, res) => {
  try {
    const troop = await loadTroopForUser(req, res);
    if (!troop) return;
    return res.json({ troop: toDetail(troop) });
  } catch (error) {
    console.error('Get troop error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateTroop = async (req, res) => {
  const file = req.file;
  try {
    const troop = await loadTroopForUser(req, res);
    if (!troop) {
      removeUploadedFile(file);
      return;
    }

    const { errors, data } = await validateTroopPayload(req.body, troop._id);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    if (!isAdminUser(req.user) && String(data.troopLeader) !== idOf(troop.troopLeader)) {
      removeUploadedFile(file);
      return res.status(403).json({ message: 'Only Scout Group Leaders can reassign the Troop Leader' });
    }

    const oldLogo = troop.logo;
    troop.name = data.name;
    troop.foundedAt = data.foundedAt;
    troop.maxMembers = data.maxMembers;
    troop.troopLeader = data.troopLeader;

    const removeLogo = req.body?.removeLogo === 'true' || req.body?.removeLogo === true;
    if (file) {
      troop.logo = `${LOGO_PREFIX}${file.filename}`;
      removeTroopLogo(oldLogo);
    } else if (removeLogo) {
      troop.logo = null;
      removeTroopLogo(oldLogo);
    }

    await troop.save();
    const updated = await populateTroop(Troop.findById(troop._id));

    return res.json({
      message: `Troop "${troop.name}" has been updated`,
      troop: toDetail(updated),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Update troop error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteTroop = async (req, res) => {
  try {
    const { troopId } = req.params;
    if (!mongoose.isValidObjectId(troopId)) {
      return res.status(404).json({ message: 'Troop not found' });
    }
    const troop = await Troop.findById(troopId);
    if (!troop) {
      return res.status(404).json({ message: 'Troop not found' });
    }

    const logo = troop.logo;
    await troop.deleteOne();
    await Report.deleteMany({ troop: troop._id });
    removeTroopLogo(logo);

    return res.json({ message: `Troop "${troop.name}" has been deleted` });
  } catch (error) {
    console.error('Delete troop error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.addLeader = async (req, res) => {
  try {
    const troop = await loadTroopForUser(req, res);
    if (!troop) return;

    const userId = String(req.body?.userId ?? '').trim();
    const errors = {};
    let leader = null;

    if (!userId) errors.userId = 'Please select a leader';
    else if (!mongoose.isValidObjectId(userId)) errors.userId = 'Please select a valid leader';
    else {
      leader = await User.findById(userId);
      if (!leader || leader.status !== 'active' || !leader.hasRole('Leader')) {
        errors.userId = 'Please select an active user with the Leader role';
      } else if ((troop.leaders || []).some((member) => idOf(member) === String(leader._id))) {
        errors.userId = 'This leader is already part of the troop';
      }
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    await Troop.updateOne({ _id: troop._id }, { $addToSet: { leaders: leader._id } });
    const updated = await populateTroop(Troop.findById(troop._id));

    return res.status(201).json({
      message: `${leader.firstName} ${leader.lastName} has been added to the troop`,
      troop: toDetail(updated),
    });
  } catch (error) {
    console.error('Add troop leader error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.removeLeader = async (req, res) => {
  try {
    const troop = await loadTroopForUser(req, res);
    if (!troop) return;

    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(404).json({ message: 'Leader not found in this troop' });
    }

    const member = (troop.leaders || []).find((entry) => idOf(entry) === String(userId));
    if (!member) {
      return res.status(404).json({ message: 'Leader not found in this troop' });
    }
    const memberName = member.firstName ? `${member.firstName} ${member.lastName}` : 'Leader';

    const setFields = {};
    STRUCTURE_ROLES.forEach((role) => {
      if (idOf(troop.structure ? troop.structure[role] : null) === String(userId)) {
        setFields[`structure.${role}`] = null;
      }
    });
    (troop.leaderSlots || []).forEach((slot, index) => {
      if (idOf(slot.leader) === String(userId)) {
        setFields[`leaderSlots.${index}.leader`] = null;
      }
    });

    const update = { $pull: { leaders: new mongoose.Types.ObjectId(userId) } };
    if (Object.keys(setFields).length > 0) update.$set = setFields;
    await Troop.updateOne({ _id: troop._id }, update);

    const updated = await populateTroop(Troop.findById(troop._id));
    return res.json({
      message: `${memberName} has been removed from the troop`,
      troop: toDetail(updated),
    });
  } catch (error) {
    console.error('Remove troop leader error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateStructure = async (req, res) => {
  try {
    const troop = await loadTroopForUser(req, res);
    if (!troop) return;

    const body = req.body || {};
    const errors = {};
    const leaderIds = new Set((troop.leaders || []).map((member) => idOf(member)));
    const usedBy = new Map();

    const incomingSlots =
      body.slots && typeof body.slots === 'object' && !Array.isArray(body.slots) ? body.slots : {};
    const nextSlots = {};

    STRUCTURE_ROLES.forEach((role) => {
      const raw = incomingSlots[role];
      const value = raw === null || raw === undefined ? '' : String(raw).trim();
      if (!value) {
        nextSlots[role] = null;
        return;
      }
      if (!mongoose.isValidObjectId(value)) {
        errors[role] = 'Please select a valid leader';
        nextSlots[role] = null;
        return;
      }
      if (!leaderIds.has(value)) {
        errors[role] = 'This leader is not part of the troop';
        nextSlots[role] = null;
        return;
      }
      if (usedBy.has(value)) {
        errors[role] = 'Each leader can only hold one place in the structure';
        nextSlots[role] = null;
        return;
      }
      usedBy.set(value, role);
      nextSlots[role] = value;
    });

    const currentSimple = (troop.leaderSlots || []).map((slot) => idOf(slot.leader) || null);
    let rawSimple = body.leaderSlots;
    if (rawSimple === undefined) rawSimple = currentSimple;
    if (!Array.isArray(rawSimple)) {
      errors.leaderSlots = 'Invalid leader places';
      rawSimple = [];
    }
    if (!errors.leaderSlots && rawSimple.length > MAX_SIMPLE_PLACES) {
      errors.leaderSlots = `A troop can have at most ${MAX_SIMPLE_PLACES} extra leader places`;
    }
    if (!errors.leaderSlots && rawSimple.length < currentSimple.length) {
      const dropped = currentSimple.slice(rawSimple.length);
      if (dropped.some(Boolean)) {
        errors.leaderSlots = 'Remove the leader from a place before deleting it';
      }
    }

    const nextSimple = [];
    if (!errors.leaderSlots) {
      rawSimple.forEach((raw, index) => {
        const value = raw === null || raw === undefined ? '' : String(raw).trim();
        if (!value) {
          nextSimple.push(null);
          return;
        }
        if (!mongoose.isValidObjectId(value) || !leaderIds.has(value)) {
          errors[`leaderSlots.${index}`] = 'This leader is not part of the troop';
          nextSimple.push(null);
          return;
        }
        if (usedBy.has(value)) {
          errors[`leaderSlots.${index}`] = 'Each leader can only hold one place in the structure';
          nextSimple.push(null);
          return;
        }
        usedBy.set(value, `simple:${index}`);
        nextSimple.push(value);
      });
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    await Troop.updateOne(
      { _id: troop._id },
      { $set: { structure: nextSlots, leaderSlots: nextSimple.map((leader) => ({ leader })) } }
    );
    const updated = await populateTroop(Troop.findById(troop._id));

    return res.json({ message: 'Troop structure updated', troop: toDetail(updated) });
  } catch (error) {
    console.error('Update troop structure error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
