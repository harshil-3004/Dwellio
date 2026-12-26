import mongoose from 'mongoose';

const deductionSchema = new mongoose.Schema(
  {
    reason: {
      type: String,
      required: [true, 'Deduction reason is required'],
      trim: true,
      maxlength: 200,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Deduction amountPaise must be an integer',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const depositSchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      index: true,
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Deposit amountPaise must be an integer',
      },
    },
    paidDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'paidDate must be YYYY-MM-DD'],
    },
    heldBy: {
      type: String,
      trim: true,
      default: 'Landlord',
      maxlength: 100,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    deductions: {
      type: [deductionSchema],
      default: [],
    },
    refundStatus: {
      type: String,
      enum: ['held', 'partially_refunded', 'refunded'],
      default: 'held',
    },
    refundedAmountPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'refundedAmountPaise must be an integer',
      },
    },
    refundedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        ret.amount = (ret.amountPaise || 0) / 100;
        const totalDeductionsPaise = (ret.deductions || []).reduce(
          (sum, d) => sum + (d.amountPaise || 0),
          0
        );
        ret.totalDeductionsPaise = totalDeductionsPaise;
        ret.netRefundablePaise = Math.max(0, (ret.amountPaise || 0) - totalDeductionsPaise);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Deposit = mongoose.model('Deposit', depositSchema);
export default Deposit;
