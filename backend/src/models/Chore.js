import mongoose from 'mongoose';

const choreSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Chore label is required'],
      trim: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Assignee is required'],
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    section: {
      type: String,
      enum: ['today', 'mine', 'house'],
      default: 'today',
    },
    done: {
      type: Boolean,
      default: false,
    },
    dueDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    frequency: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'biweekly'],
      default: 'none',
    },
    rotate: {
      type: Boolean,
      default: false,
    },
    rotationPool: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    nextInstanceCreated: {
      type: Boolean,
      default: false,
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

choreSchema.index({ household: 1, section: 1 });

const Chore = mongoose.model('Chore', choreSchema);
export default Chore;
