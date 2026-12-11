const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const Report = require('../models/Report');
const Expense = require('../models/expense');
const { authenticate } = require('../middleware/auth');
const { getQueryFilter } = require('../utils/queryHelper');

router.use(authenticate);

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const handleError = (res, error) => {
  console.error('Reports API:', error);
  if (res.headersSent) return res.destroy(error);
  const status = error.status || (['ValidationError', 'CastError'].includes(error.name) ? 400 : 500);
  return res.status(status).json({ success: false, error: status === 500 ? 'Report operation failed.' : error.message });
};
const scoped = (req, filter = {}) => ({ $and: [getQueryFilter(req), filter, ...(req.user.role === 'Admin' ? [] : [{ user: req.user._id }])] });
const findReport = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw fail('Invalid report ID.');
  const report = await Report.findOne(scoped(req, { _id: req.params.id }));
  if (!report) throw fail('Report not found.', 404);
  return report;
};
const day = (value) => {
  if (!value) throw fail('Both report dates are required.');
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw fail('Invalid report date.');
  date.setUTCHours(0, 0, 0, 0);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && date.toISOString().slice(0,10) !== value) throw fail('Invalid calendar date.');
  return date;
};
const criteria = (input) => {
  const fromDate = day(input.fromDate);
  const toDate = day(input.toDate);
  if (fromDate > toDate) throw fail('From Date cannot be greater than To Date.');
  const reportType = String(input.reportType || '').trim();
  const fundCategory = String(input.fundCategory || '').trim();
  const format = String(input.format || 'PDF').trim().toUpperCase();
  if (!reportType || !fundCategory) throw fail('Report type and fund category are required.');
  if (reportType.toLowerCase() !== 'expense report') throw fail('This report type requires additional financial model mapping. Select Expense Report for now.');
  if (format !== 'PDF') throw fail('Only PDF export is currently supported.');
  return { reportType, fromDate, toDate, fundCategory, format };
};
const dateText = (value) => new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC' });
const money = (value) => Number(value).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function expenseData(req, input) {
  const c = criteria(input);
  const end = new Date(c.toDate);
  end.setUTCDate(end.getUTCDate() + 1);
  const filter = { expenseDate: { $gte: c.fromDate, $lt: end } };
  if (!['all', 'all funds', 'all fund categories'].includes(c.fundCategory.toLowerCase())) {
    filter.fundCategory = new RegExp(`^${escapeRegex(c.fundCategory)}$`, 'i');
  }
  const rows = await Expense.find(scoped(req, filter)).sort({ expenseDate: 1, _id: 1 }).lean();
  let totalMinor = 0;
  for (const row of rows) {
    if (row.amount == null || !Number.isFinite(Number(row.amount))) throw fail('An expense contains an invalid amount.');
    totalMinor += Math.round(Number(row.amount) * 100);
  }
  return { criteria: c, rows, total: totalMinor / 100, count: rows.length };
}

function makePdf(report, data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    try {
      const c = data.criteria;
      doc.font('Helvetica-Bold').fontSize(23).fillColor('#166534').text('HISAB-UL-KHAIR', { align: 'center' });
      doc.fontSize(15).fillColor('#1e293b').text('Expense Report', { align: 'center' });
      doc.moveDown().font('Helvetica').fontSize(10).fillColor('#475569');
      doc.text(`Period: ${dateText(c.fromDate)} - ${dateText(c.toDate)}`);
      doc.text(`Fund: ${c.fundCategory}`);
      doc.text(`Requested by: ${report.generatedBy || 'Unknown'}`);
      doc.text(`Exported: ${new Date().toISOString()}`);
      doc.text('Live report: all matching expense statuses; not a cash-paid-only statement.');
      doc.moveDown().font('Helvetica-Bold').fontSize(12).fillColor('#166534');
      doc.text(`Transactions: ${data.count}     Total recorded expenses: Rs. ${money(data.total)}`);
      doc.moveDown();
      let y = doc.y;
      const cols = [ [40,65,'Date'], [105,120,'Vendor'], [225,105,'Expense type'], [330,85,'Receipt'], [415,55,'Status'], [470,85,'Amount'] ];
      const header = () => {
        doc.rect(40,y,515,24).fill('#1e3a4c');
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
        cols.forEach(([x,w,label]) => doc.text(label,x+4,y+7,{width:w-8,lineBreak:false}));
        y += 24;
      };
      header();
      if (!data.rows.length) {
        doc.font('Helvetica').fontSize(10).fillColor('#475569').text('No matching expenses found.',40,y+10,{width:515});
        y += 36;
      }
      data.rows.forEach((row,index) => {
        const values = [dateText(row.expenseDate), row.vendor, row.expenseType, row.receiptNumber, row.status, money(row.amount)].map(v => String(v ?? '-'));
        doc.font('Helvetica').fontSize(8);
        const height = Math.min(120, Math.max(26,...values.map((v,i) => doc.heightOfString(v,{width:cols[i][1]-8})+12)));
        if (y+height > 740) { doc.addPage(); y=40; header(); }
        if (index%2===0) doc.rect(40,y,515,height).fill('#f1f5f9');
        doc.font('Helvetica').fontSize(8).fillColor('#1e293b');
        values.forEach((v,i) => doc.text(v,cols[i][0]+4,y+6,{width:cols[i][1]-8,height:height-10,ellipsis:true,align:i===5?'right':'left'}));
        y += height;
      });
      if (y+50 > 740) { doc.addPage(); y=40; }
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#166534').text(`Grand total: Rs. ${money(data.total)}`,40,y+15,{width:515,align:'right'});
      const pages = doc.bufferedPageRange();
      for (let i=0;i<pages.count;i++) {
        doc.switchToPage(pages.start+i);
        doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(`System generated | Page ${i+1} of ${pages.count}`,40,780,{width:515,align:'center',lineBreak:false});
      }
      doc.end();
    } catch (error) { reject(error); doc.destroy(); }
  });
}

// GET all reports (preserves existing records, including legacy types)
router.get('/', async (req,res) => {
  try {
    const data = await Report.find(scoped(req)).sort({ createdAt:-1 });
    res.json({success:true,data});
  } catch(error) { handleError(res,error); }
});

// GET actual PDF, with ownership checks for report and source data
router.get('/:id/pdf', async (req,res) => {
  try {
    const report = await findReport(req);
    const data = await expenseData(req,report);
    const pdf = await makePdf(report,data);
    res.set({'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="Expense-Report-${report._id}.pdf"`,'Cache-Control':'no-store'});
    res.send(pdf);
  } catch(error) { handleError(res,error); }
});

router.get('/:id', async (req,res) => {
  try { res.json({success:true,data:await findReport(req)}); }
  catch(error) { handleError(res,error); }
});

// POST: query actual expenses and generate a PDF before saving the report definition.
// The PDF is regenerated from live records on export; no snapshot is stored.
router.post('/', async (req,res) => {
  try {
    const data = await expenseData(req,req.body);
    const report = new Report({...data.criteria, generatedBy: req.user.name || req.user.fullName || req.user.username || String(req.user._id), user:req.user._id});
    await report.validate();
    await makePdf(report,data);
    const savedReport = await report.save();
    res.status(201).json({success:true,data:savedReport,summary:{count:data.count,totalExpenses:data.total},pdfEndpoint:`/api/reports/${savedReport._id}/pdf`});
  } catch(error) { handleError(res,error); }
});

router.put('/:id', async (req,res) => {
  try {
    const report = await findReport(req);
    const allowed = ['reportType','fromDate','toDate','fundCategory','format'];
    const input = report.toObject();
    for(const key of allowed) if(Object.prototype.hasOwnProperty.call(req.body,key)) input[key]=req.body[key];
    const data = await expenseData(req,input);
    const updated = await Report.findOneAndUpdate(scoped(req,{_id:report._id}),{$set:data.criteria},{new:true,runValidators:true});
    if(!updated) throw fail('Report not found.',404);
    res.json({success:true,data:updated});
  } catch(error) { handleError(res,error); }
});

router.delete('/:id', async (req,res) => {
  try {
    const report = await findReport(req);
    const deleted = await Report.findOneAndDelete(scoped(req,{_id:report._id}));
    if(!deleted) throw fail('Report not found.',404);
    res.json({success:true,message:'Report deleted successfully.',data:deleted});
  } catch(error) { handleError(res,error); }
});

module.exports = router;