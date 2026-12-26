import mongoose from 'mongoose';

const billSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Bill name is required'],
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    due: {
      type: String,
      default: '',
    },
    dueDate: {
      type: Date,
    },
    daysLeft: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['upcoming', 'due-soon', 'overdue', 'paid'],
      default: 'upcoming',
    },
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    linkedExpense: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    icon: {
      type: String,
      default: 'Zap',
    },
    recurringFrequency: {
      type: String,
      enum: ['none', 'weekly', 'monthly', 'quarterly', 'yearly'],
      default: 'none',
    },
    anchorDay: {
      type: Number,
      min: 1,
      max: 31,
      default: null,
    },
    nextCycleCreated: {
      type: Boolean,
      default: false,
    },
    lastReminderSentAt: {
      type: Date,
      default: null,
    },
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

billSchema.index({ household: 1, status: 1 });

const Bill = mongoose.model('Bill', billSchema);
export default Bill;
