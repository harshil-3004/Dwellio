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
      min: [0, 'Amount must be positive'],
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
