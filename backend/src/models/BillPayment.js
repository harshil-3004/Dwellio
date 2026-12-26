import mongoose from 'mongoose';

const billPaymentSchema = new mongoose.Schema(
  {
    bill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      required: true,
      index: true,
    },
    billName: {
      type: String,
      required: true,
      trim: true,
    },
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      index: true,
    },
    cycleKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}$/, 'cycleKey must be YYYY-MM'],
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer',
      },
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: 200,
    },
    linkedExpense: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    status: {
      type: String,
      enum: ['paid', 'reverted'],
      default: 'paid',
    },
    revertedAt: {
      type: Date,
      default: null,
    },
    revertedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

billPaymentSchema.index({ household: 1, billName: 1, cycleKey: -1 });

const BillPayment = mongoose.model('BillPayment', billPaymentSchema);
export default BillPayment;
