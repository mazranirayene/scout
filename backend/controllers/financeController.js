const mongoose = require('mongoose');
const Transaction = require('../Models/Transaction');
const FinancialReport = require('../Models/FinancialReport');
const { TRANSACTION_TYPES } = Transaction;
const { removeUploadedFile } = require('../middlewares/upload');

const RECORDER_FIELDS = 'firstName lastName';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT_RE = /^\d+(\.\d{1,3})?$/;
const MAX_AMOUNT = 999999999.999;
const MAX_PERIOD_MS = 3660 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const roundAmount = (value) => Math.round(value * 1000) / 1000;

const parseDateOnly = (raw) => {
  const value = String(raw ?? '').trim();
  if (!DATE_ONLY_RE.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date;
};

const toDateOnly = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

const endOfDay = (date) => new Date(date.getTime() + DAY_MS - 1);

const formatDay = (date) =>
  `${String(date.getUTCDate()).padStart(2, '0')} ${MONTH_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;

const removeReceiptFile = (receiptPath) => {
  if (!receiptPath || !receiptPath.startsWith('/uploads/receipts/')) return;
  const absolute = require('path').join(__dirname, '..', receiptPath);
  require('fs').unlink(absolute, () => {});
};

const toTransaction = (tx) => {
  const user = tx.recordedBy && tx.recordedBy.firstName !== undefined ? tx.recordedBy : null;
  return {
    id: tx._id,
    type: tx.type,
    amount: tx.amount,
    date: toDateOnly(tx.date),
    source: tx.source || '',
    description: tx.description || '',
    receipt: tx.receipt || null,
    hasReceipt: Boolean(tx.receipt),
    recordedBy: user
      ? { id: user._id, firstName: user.firstName, lastName: user.lastName }
      : null,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };
};

const buildSummary = (transactions) => {
  const summary = {
    income: 0,
    expenses: 0,
    balance: 0,
    incomeCount: 0,
    expenseCount: 0,
    transactionCount: transactions.length,
  };
  transactions.forEach((tx) => {
    if (tx.type === 'income') {
      summary.income += tx.amount;
      summary.incomeCount += 1;
    } else {
      summary.expenses += tx.amount;
      summary.expenseCount += 1;
    }
  });
  summary.income = roundAmount(summary.income);
  summary.expenses = roundAmount(summary.expenses);
  summary.balance = roundAmount(summary.income - summary.expenses);
  return summary;
};

const transactionMessage = (tx, verb) =>
  tx.type === 'income'
    ? `Income from "${tx.source}" has been ${verb}`
    : `Expense "${tx.description}" has been ${verb}`;

const findTransactionOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'Transaction not found' });
    return null;
  }
  const transaction = await Transaction.findById(id);
  if (!transaction) {
    res.status(404).json({ message: 'Transaction not found' });
    return null;
  }
  return transaction;
};

const validateTransaction = (body, type) => {
  const errors = {};
  let amount = 0;
  let date = null;
  let source = '';
  let description = '';

  if (!TRANSACTION_TYPES.includes(type)) {
    errors.type = 'Please select a valid transaction type';
  }

  const rawAmount = String(body?.amount ?? '').trim();
  if (!rawAmount) {
    errors.amount = 'Amount is required';
  } else if (!AMOUNT_RE.test(rawAmount)) {
    errors.amount = 'Please enter a valid amount (up to 3 decimals)';
  } else {
    const parsed = Number(rawAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) errors.amount = 'Amount must be greater than zero';
    else if (parsed > MAX_AMOUNT) errors.amount = 'Amount is too large';
    else amount = roundAmount(parsed);
  }

  date = parseDateOnly(body?.date);
  if (!date) errors.date = 'Please select a valid date';

  if (type === 'income') {
    source = String(body?.source ?? '').trim();
    if (!source) errors.source = 'Money source is required';
    else if (source.length < 2) errors.source = 'Money source must be at least 2 characters';
    else if (source.length > 120) errors.source = 'Money source must not exceed 120 characters';
  } else if (type === 'expense') {
    description = String(body?.description ?? '').trim();
    if (!description) errors.description = 'Description is required';
    else if (description.length < 2) errors.description = 'Description must be at least 2 characters';
    else if (description.length > 300) errors.description = 'Description must not exceed 300 characters';
  }

  return { errors, data: { type, amount, date, source, description } };
};

exports.listTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .populate('recordedBy', RECORDER_FIELDS)
      .sort({ date: -1, createdAt: -1, _id: -1 });

    return res.json({
      transactions: transactions.map(toTransaction),
      summary: buildSummary(transactions),
    });
  } catch (error) {
    console.error('List transactions error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.createTransaction = async (req, res) => {
  const file = req.file;
  try {
    const type = String(req.body?.type ?? '').trim();
    const { errors, data } = validateTransaction(req.body, type);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    let receipt = null;
    if (data.type === 'expense' && file) {
      receipt = `/uploads/receipts/${file.filename}`;
    } else {
      removeUploadedFile(file);
    }

    const transaction = await Transaction.create({
      type: data.type,
      amount: data.amount,
      date: data.date,
      source: data.source,
      description: data.description,
      receipt,
      recordedBy: req.user?._id || null,
    });
    await transaction.populate('recordedBy', RECORDER_FIELDS);

    return res.status(201).json({
      message: transactionMessage(transaction, 'added'),
      transaction: toTransaction(transaction),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Create transaction error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.updateTransaction = async (req, res) => {
  const file = req.file;
  try {
    const transaction = await findTransactionOr404(req.params.transactionId, res);
    if (!transaction) {
      removeUploadedFile(file);
      return;
    }

    const { errors, data } = validateTransaction(req.body, transaction.type);
    if (Object.keys(errors).length > 0) {
      removeUploadedFile(file);
      return res.status(400).json({ message: 'Please check the form fields', errors });
    }

    const oldReceipt = transaction.receipt;
    transaction.amount = data.amount;
    transaction.date = data.date;
    transaction.source = data.source;
    transaction.description = data.description;

    const removeReceipt = req.body?.removeReceipt === 'true' || req.body?.removeReceipt === true;
    if (transaction.type === 'expense' && file) {
      transaction.receipt = `/uploads/receipts/${file.filename}`;
      removeReceiptFile(oldReceipt);
    } else if (transaction.type === 'expense' && removeReceipt) {
      transaction.receipt = null;
      removeReceiptFile(oldReceipt);
    } else {
      removeUploadedFile(file);
    }

    await transaction.save();
    await transaction.populate('recordedBy', RECORDER_FIELDS);

    return res.json({
      message: transactionMessage(transaction, 'updated'),
      transaction: toTransaction(transaction),
    });
  } catch (error) {
    removeUploadedFile(file);
    console.error('Update transaction error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.deleteTransaction = async (req, res) => {
  try {
    const transaction = await findTransactionOr404(req.params.transactionId, res);
    if (!transaction) return;

    const message = transactionMessage(transaction, 'deleted');
    const receipt = transaction.receipt;
    await transaction.deleteOne();
    removeReceiptFile(receipt);

    return res.json({ message });
  } catch (error) {
    console.error('Delete transaction error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

const buildMonths = (start, end) => {
  const months = [];
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();
  const endYear = end.getUTCFullYear();
  const endMonth = end.getUTCMonth();
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push({
      key: `${year}-${String(month + 1).padStart(2, '0')}`,
      label: `${MONTH_SHORT[month]} ${year}`,
      income: 0,
      expenses: 0,
    });
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  return months;
};

const buildSnapshot = async (start, end) => {
  const transactions = await Transaction.find({ date: { $gte: start, $lte: endOfDay(end) } }).sort({
    date: 1,
    createdAt: 1,
    _id: 1,
  });

  const totals = buildSummary(transactions);
  const monthly = buildMonths(start, end);
  const monthIndex = new Map(monthly.map((month) => [month.key, month]));
  const sourceMap = new Map();
  const income = [];
  const expenses = [];

  transactions.forEach((tx) => {
    const dateStr = toDateOnly(tx.date);
    const month = monthIndex.get(dateStr.slice(0, 7));
    if (tx.type === 'income') {
      if (month) month.income = roundAmount(month.income + tx.amount);
      const label = tx.source || 'Unspecified';
      const key = label.trim().toLowerCase();
      const entry = sourceMap.get(key) || { source: label.trim(), amount: 0, count: 0 };
      entry.amount = roundAmount(entry.amount + tx.amount);
      entry.count += 1;
      sourceMap.set(key, entry);
      income.push({ id: tx._id, date: dateStr, source: tx.source || '', amount: tx.amount });
    } else {
      if (month) month.expenses = roundAmount(month.expenses + tx.amount);
      expenses.push({
        id: tx._id,
        date: dateStr,
        description: tx.description || '',
        amount: tx.amount,
        receipt: tx.receipt || null,
        hasReceipt: Boolean(tx.receipt),
      });
    }
  });

  const incomeBySource = [...sourceMap.values()].sort(
    (a, b) => b.amount - a.amount || a.source.localeCompare(b.source)
  );

  return {
    generatedAt: new Date().toISOString(),
    currency: 'TND',
    totals,
    monthly,
    incomeBySource,
    income,
    expenses,
  };
};

const toReportUser = (report) =>
  report.createdBy && report.createdBy.firstName !== undefined
    ? { id: report.createdBy._id, firstName: report.createdBy.firstName, lastName: report.createdBy.lastName }
    : null;

const emptyTotals = () => ({
  income: 0,
  expenses: 0,
  balance: 0,
  incomeCount: 0,
  expenseCount: 0,
  transactionCount: 0,
});

const toReportSummary = (report) => ({
  id: report._id,
  name: report.name,
  periodStart: toDateOnly(report.periodStart),
  periodEnd: toDateOnly(report.periodEnd),
  totals: report.snapshot?.totals || emptyTotals(),
  createdBy: toReportUser(report),
  createdAt: report.createdAt,
  updatedAt: report.updatedAt,
});

const toReportDetail = (report) => ({
  ...toReportSummary(report),
  snapshot: report.snapshot,
});

const findReportOr404 = async (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }
  const report = await FinancialReport.findById(id);
  if (!report) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }
  return report;
};

const validateReportPayload = (body) => {
  const errors = {};
  const rawName = String(body?.name ?? '').trim();
  if (rawName) {
    if (rawName.length < 2) errors.name = 'Report name must be at least 2 characters';
    else if (rawName.length > 120) errors.name = 'Report name must not exceed 120 characters';
  }

  const start = parseDateOnly(body?.periodStart);
  const end = parseDateOnly(body?.periodEnd);
  if (!start) errors.periodStart = 'Please select a valid start date';
  if (!end) errors.periodEnd = 'Please select a valid end date';
  if (start && end) {
    if (end < start) errors.periodEnd = 'Period end must be on or after the start date';
    else if (end.getTime() - start.getTime() > MAX_PERIOD_MS) errors.periodEnd = 'The period must not exceed 10 years';
  }

  const name = rawName || (start && end ? `Financial report ${formatDay(start)} to ${formatDay(end)}` : '');

  return { errors, name, start, end };
};

exports.listReports = async (req, res) => {
  try {
    const reports = await FinancialReport.find()
      .populate('createdBy', RECORDER_FIELDS)
      .sort({ periodStart: -1, createdAt: -1 });
    return res.json({ reports: reports.map(toReportSummary) });
  } catch (error) {
    console.error('List reports error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.getReport = async (req, res) => {
  try {
    const report = await findReportOr404(req.params.reportId, res);
    if (!report) return;
    await report.populate('createdBy', RECORDER_FIELDS);
    return res.json({ report: toReportDetail(report) });
  } catch (error) {
    console.error('Get report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};

exports.createReport = async (req, res) => {
  try {
    const { errors, name, start, end } = validateReportPayload(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the report fields', errors });
    }

    const snapshot = await buildSnapshot(start, end);
    const report = await FinancialReport.create({
      name,
      periodStart: start,
      periodEnd: end,
      snapshot,
      createdBy: req.user?._id || null,
    });
    await report.populate('createdBy', RECORDER_FIELDS);

    return res.status(201).json({
      message: `Report "${report.name}" has been created`,
      report: toReportDetail(report),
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

    const { errors, name, start, end } = validateReportPayload(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Please check the report fields', errors });
    }

    report.name = name;
    report.periodStart = start;
    report.periodEnd = end;
    report.snapshot = await buildSnapshot(start, end);
    await report.save();
    await report.populate('createdBy', RECORDER_FIELDS);

    return res.json({
      message: `Report "${report.name}" has been updated`,
      report: toReportDetail(report),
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
    return res.json({ message: `Report "${report.name}" has been deleted` });
  } catch (error) {
    console.error('Delete report error:', error);
    return res.status(500).json({ message: 'Server error, please try again later' });
  }
};
