import mongoose from 'mongoose';

const rentConfigSchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      unique: true,
    },
    monthlyRentPaise: {
      type: Number,
      required: [true, 'Monthly rent in paise is required'],
      min: [1, 'Monthly rent must be greater than 0'],
      validate: {
        validator: Number.isInteger,
        message: 'monthlyRentPaise must be an integer',
      },
    },
    dueDay: {
      type: Number,
      default: 1,
      min: 1,
      max: 31,
    },
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    splitMode: {
      type: String,
      enum: ['equal', 'custom'],
      default: 'equal',
    },
    memberShares: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        sharePaise: {
          type: Number,
          required: true,
          min: 0,
          validate: {
            validator: Number.isInteger,
            message: 'sharePaise must be an integer',
          },
        },
      },
    ],
    vacantHandling: {
      type: String,
      enum: ['split', 'unallocated'],
      default: 'unallocated',
    },
    updatedBy: {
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
        ret.monthlyRent = (ret.monthlyRentPaise || 0) / 100;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const RentConfig = mongoose.model('RentConfig', rentConfigSchema);
export default RentConfig;
