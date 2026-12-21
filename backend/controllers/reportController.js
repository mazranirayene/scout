const mongoose = require('mongoose');
const Report = require('../Models/Report');
const { REPORT_CATEGORIES, REPORT_STATUSES, MIN_YEAR, MAX_YEAR } = Report;

const AUTHOR_FIELDS = 'firstName lastName';
const YEAR_RE = /^\d{4}$/;

const toAuthor = (user) =>
  user && user.firstName !== undefined
    ? { id: user._id, firstName: user.firstName, lastName: user.lastName }
    : null;

const toReport = (report) => ({
  id: report._id,
  title: report.title,
  category: report.category,
  year: report.year,
  summary: report.summary,
  content: report.content,
  status: report.status,
  createdBy: toAuthor(report.createdBy),
  updatedBy: toAuthor(report.updatedBy),
  createdAt: report.createdAt,
  updatedAt: report.updatedAt,
});

const findReportOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }
  const report = await Report.findOne({ _id: id, troop: null });
  if (!report) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }
  return report;
};

const validateReportPayload = (body) => {
  const errors = {};

  const title = String(body?.title ?? '').trim();
  if (!title) errors.title = 'Title is required';
  else if (title.length < 2) errors.title = 'Title must be at least 2 characters';
  else if (title.length > 150) errors.title = 'Title must not exceed 150 characters';

  const category = String(body?.category ?? '').trim();
  if (!category) errors.category = 'Please select a category';
  else if (!REPORT_CATEGORIES.includes(category)) errors.category = 'Please select a valid category';

  let year = 0;
  const rawYear = String(body?.year ?? '').trim();
  if (!rawYear) errors.year = 'Year is required';
  else if (!YEAR_RE.test(rawYear) || Number(rawYear) < MIN_YEAR || Number(rawYear) > MAX_YEAR) {
    errors.year = `Year must be a whole number between ${MIN_YEAR} and ${MAX_YEAR}`;
  } else {
    year = Number(rawYear);
  }

  const summary = String(body?.summary ?? '').trim();
  if (!summary) errors.summary = 'Summary is required';
  else if (summary.length < 2) errors.summary = 'Summary must be at least 2 characters';
  else if (summary.length > 300) errors.summary = 'Summary must not exceed 300 characters';

  const content = String(body?.content ?? '').trim();
  if (!content) errors.content = 'Content is required';
  else if (content.length < 10) errors.content = 'Content must be at least 10 characters';
  else if (content.length > 20000) errors.content = 'Content must not exceed 20000 characters';

  const rawStatus = String(body?.status ?? 'published').trim();
  const status = rawStatus || 'published';
  if (!REPORT_STATUSES.includes(status)) errors.status = 'Please select a valid status';

  return { errors, data: { title, category, year, summary, content, status } };
};

const buildSummary = (reports) => {
  const byCategory = {};
  REPORT_CATEGORIES.forEach((category) => {
    byCategory[category] = 0;
  });
  let published = 0;
  let drafts = 0;
  const years = new Set();
  reports.forEach((report) => {
    byCategory[report.category] = (byCategory[report.category] || 0) + 1;
    if (report.status === 'published') published += 1;
    else drafts += 1;
    years.add(report.year);
  });
  return {
    total: reports.length,
    published,
    drafts,
    byCategory,
    years: [...years].sort((a, b) => b - a),
  };
};

exports.listReports = async (req, res) => {
  try {
    const reports = await Report.find({ troop: null })
      .populate('createdBy', AUTHOR_FIELDS)
      .populate('updatedBy', AUTHOR_FIELDS)
      .sort({ year: -1, createdAt: -1, _id: -1 });

    return res.json({
      reports: reports.map(toReport),
      summary: buildSummary(reports),
    });
  } catch (error) {
    console.error('List reports error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getReport = async (req, res) => {
  try {
    const report = await findReportOr404(req.params.reportId, res);
    if (!report) return;
    await report.populate('createdBy', AUTHOR_FIELDS);
    await report.populate('updatedBy', AUTHOR_FIELDS);
    return res.json({ report: toReport(report) });
  } catch (error) {
    console.error('Get report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.createReport = async (req, res) => {
  try {
    const { errors, data } = validateReportPayload(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const report = await Report.create({
      ...data,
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
    console.error('Create report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateReport = async (req, res) => {
  try {
    const report = await findReportOr404(req.params.reportId, res);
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
    console.error('Update report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteReport = async (req, res) => {
  try {
    const report = await findReportOr404(req.params.reportId, res);
    if (!report) return;

    await report.deleteOne();
    return res.json({ message: `Report "${report.title}" has been deleted` });
  } catch (error) {
    console.error('Delete report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.AUTHOR_FIELDS = AUTHOR_FIELDS;
exports.toReport = toReport;
exports.validateReportPayload = validateReportPayload;
exports.buildSummary = buildSummary;
