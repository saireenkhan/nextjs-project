
const mongoose = require("mongoose");

// ======================================================
// REPORT TRANSACTION SCHEMA
// ======================================================

const transactionSchema = new mongoose.Schema(
  {
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
    },

    date: {
      type: Date,
    },

    referenceNumber: {
      type: String,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    category: {
      type: String,
    },

    fundCategory: {
      type: String,
    },

    transactionType: {
      type: String,
      enum: ["Income", "Expense"],
    },

    amount: {
      type: Number,
      required: true,
    },

    source: {
      type: String,
    },

    status: {
      type: String,
    },
  },
  {
    _id: false,
  }
);

// ======================================================
// MAIN REPORT SCHEMA
// ======================================================

const reportSchema = new mongoose.Schema(
  {
    // Owner of this report
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserRole",
      required: true,
      index: true,
    },

    reportType: {
      type: String,
      required: true,
      trim: true,
    },

    fromDate: {
      type: Date,
      required: true,
    },

    toDate: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          return !this.fromDate || value >= this.fromDate;
        },
        message: "To Date cannot be earlier than From Date.",
      },
    },

    fundCategory: {
      type: String,
      trim: true,
    },

    format: {
      type: String,
      required: true,
      default: "PDF",
      trim: true,
    },

    generatedBy: {
      type: String,
      trim: true,
    },

    // ==================== FINANCIAL SUMMARY ====================

    openingBalance: {
      type: Number,
      default: null,
    },

    totalIncome: {
      type: Number,
      default: null,
    },

    totalExpenses: {
      type: Number,
      default: null,
    },

    closingBalance: {
      type: Number,
      default: null,
    },

    netBalance: {
      type: Number,
      default: null,
    },

    totalTransactions: {
      type: Number,
      default: null,
    },

    // ==================== TRANSACTION DETAILS ====================

    transactions: {
      type: [transactionSchema],
      default: [],
    },

    // ==================== REPORT STATUS ====================

    status: {
      type: String,
      enum: [
        "Pending",
        "Generated",
        "Failed",
      ],
      default: "Pending",
    },

    generatedAt: {
      type: Date,
      default: null,
    },

    // ==================== REPORT FILE ====================

    fileName: {
      type: String,
    },

    filePath: {
      type: String,
    },

    // ==================== ADDITIONAL INFORMATION ====================

    remarks: {
      type: String,
    },

    errorMessage: {
      type: String,
    },

    currency: {
      type: String,
      default: "PKR",
    },

    snapshotVersion: {
      type: Number,
      default: 1,
    },
  },

  {
    timestamps: true,
  }
);

// ======================================================
// DATABASE INDEXES
// ======================================================

reportSchema.index({
  user: 1,
  createdAt: -1,
});

reportSchema.index({
  reportType: 1,
  fromDate: 1,
  toDate: 1,
});

reportSchema.index({
  fundCategory: 1,
});

// ======================================================
// EXPORT MODEL
// ======================================================

module.exports = mongoose.model(
  "Report",
  reportSchema
);
