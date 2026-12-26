import mongoose from 'mongoose';

const recurringExpenseSchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['Rent', 'Groceries', 'Utilities', 'Internet', 'Food', 'Household', 'Transport', 'Other'],
      default: 'Other',
    },
    amountPaise: {
      type: Number,
      required: [true, 'Amount in paise is required'],
      min: [1, 'Amount must be at least 1 paisa'],
    },
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    splitType: {
      type: String,
      enum: ['equal', 'custom', 'exact', 'percentage', 'shares'],
      default: 'equal',
    },
    shares: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        amountPaise: { type: Number, default: null },
        percentage: { type: Number, default: null },
        shares: { type: Number, default: null },
      },
    ],
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'yearly'],
      default: 'monthly',
    },
    nextDueDate: {
      type: Date,
      required: true,
    },
    anchorDay: {
      type: Number,
      min: 1,
      max: 31,
      default: null,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        if (ret.amountPaise !== undefined) {
          ret.amount = ret.amountPaise / 100;
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const RecurringExpense = mongoose.model('RecurringExpense', recurringExpenseSchema);
export default RecurringExpense;
