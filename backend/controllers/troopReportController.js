const mongoose = require('mongoose');
const Troop = require('../Models/Troop');
const Report = require('../Models/Report');
const {
  AUTHOR_FIELDS,
  validateReportPayload,
  toReport,
  buildSummary,
} = require('./reportController');

const ADMIN_ROLES = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader'];
const LEADER_FIELDS = 'firstName lastName email photo';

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

// The General Secretary of the troop is the Leader placed in the Troop_General_Secretary
// place of the structure tree.
const canAccessTroopReports = (user, troop) =>
  canManageTroop(user, troop) ||
  idOf(troop.structure ? troop.structure.Troop_General_Secretary : null) === String(user?._id);

const toLeaderSummary = (user) => {
  if (!user || !user._id) return null;
  return {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    photo: user.photo,
  };
};

const loadTroopForReports = async (req, res) => {
  const { troopId } = req.params;
  if (!mongoose.isValidObjectId(troopId)) {
    res.status(404).json({ message: 'Troop not found' });
    return null;
  }
  const troop = await Troop.findById(troopId).populate('troopLeader', LEADER_FIELDS);
  if (!troop) {
    res.status(404).json({ message: 'Troop not found' });
    return null;
  }
  if (!canAccessTroopReports(req.user, troop)) {
    res.status(403).json({ message: 'You can only manage the reports of your troop' });
    return null;
  }
  return troop;
};

const loadTroopReportOr404 = async (troop, reportId, res) => {
  if (!mongoose.isValidObjectId(reportId)) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }
  const report = await Report.findOne({ _id: reportId, troop: troop._id });
  if (!report) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }
  return report;
};

const toTroopHeader = (troop) => ({
  id: troop._id,
  name: troop.name,
  logo: troop.logo || null,
  troopLeader: toLeaderSummary(troop.troopLeader),
});

exports.listTroopReports = async (req, res) => {
  try {
    const troop = await loadTroopForReports(req, res);
    if (!troop) return;

    const reports = await Report.find({ troop: troop._id })
      .populate('createdBy', AUTHOR_FIELDS)
      .populate('updatedBy', AUTHOR_FIELDS)
      .sort({ year: -1, createdAt: -1, _id: -1 });

    return res.json({
      troop: toTroopHeader(troop),
      reports: reports.map(toReport),
      summary: buildSummary(reports),
      access: { canManageTroop: canManageTroop(req.user, troop) },
    });
  } catch (error) {
    console.error('List troop reports error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.createTroopReport = async (req, res) => {
  try {
    const troop = await loadTroopForReports(req, res);
    if (!troop) return;

    const { errors, data } = validateReportPayload(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const report = await Report.create({
      ...data,
      troop: troop._id,
      createdBy: req.user?._id || null,
      updatedBy: req.user?._id || null,
    });
    await report.populate('createdBy', AUTHOR_FIELDS);
    await report.populate('updatedBy', AUTHOR_FIELDS);

    return res.status(201).json({
      message: `Report "${report.title}" has been created`,
      report: toReport(report),
    });
  } catch (error) {
    console.error('Create troop report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateTroopReport = async (req, res) => {
  try {
    const troop = await loadTroopForReports(req, res);
    if (!troop) return;

    const report = await loadTroopReportOr404(troop, req.params.reportId, res);
    if (!report) return;

    const { errors, data } = validateReportPayload(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    report.title = data.title;
    report.category = data.category;
    report.year = data.year;
    report.summary = data.summary;
    report.content = data.content;
    report.status = data.status;
    report.updatedBy = req.user?._id || null;
    await report.save();
    await report.populate('createdBy', AUTHOR_FIELDS);
    await report.populate('updatedBy', AUTHOR_FIELDS);

    return res.json({
      message: `Report "${report.title}" has been updated`,
      report: toReport(report),
    });
  } catch (error) {
    console.error('Update troop report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteTroopReport = async (req, res) => {
  try {
    const troop = await loadTroopForReports(req, res);
    if (!troop) return;

    const report = await loadTroopReportOr404(troop, req.params.reportId, res);
    if (!report) return;

    await report.deleteOne();
    return res.json({ message: `Report "${report.title}" has been deleted` });
  } catch (error) {
    console.error('Delete troop report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
