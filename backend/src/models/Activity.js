import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['expense', 'settlement', 'chore', 'bill', 'shopping', 'announcement', 'household'],
      required: true,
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

activitySchema.index({ household: 1, createdAt: -1 });

const Activity = mongoose.model('Activity', activitySchema);
export default Activity;
