import mongoose, { Document, Schema } from "mongoose";

export interface ILocation extends Document {
  vehicleId: string;
  tripId?: string;
  driverId: string;
  orgId: string;

  location: {
    type: "Point";
    coordinates: [number, number];
  };

  speed: number;
  heading?: number;
  altitude?: number;
  accuracy?: number;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const locationSchema = new Schema<ILocation>(
  {
    vehicleId: {
      type: String,
      required: true,
      index: true,
    },

    tripId: {
      type: String,
      index: true,
    },

    driverId: {
      type: String,
      required: true,
    },

    orgId: {
      type: String,
      required: true,
      index: true,
    },

    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
        required: true,
      },

      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coordinates: number[]) => coordinates.length === 2,
          message: "Coordinates must contain longitude and latitude",
        },
      },
    },

    speed: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    heading: {
      type: Number,
      min: 0,
      max: 360,
    },

    altitude: Number,

    accuracy: {
      type: Number,
      min: 0,
    },

    recordedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

locationSchema.index({
  location: "2dsphere",
});

locationSchema.index({
  orgId: 1,
  vehicleId: 1,
  recordedAt: -1,
});

locationSchema.index({
  orgId: 1,
  tripId: 1,
  recordedAt: 1,
});

const Location = mongoose.model<ILocation>("Location", locationSchema);

export default Location;
