import Location from "../models/location.model";
import {
  CreateLocationInput,
  LocationHistoryQuery,
} from "../schemas/tracking.schema";

interface SaveLocationData {
  input: CreateLocationInput;
  driverId: string;
  orgId: string;
}

export const saveLocation = async ({
  input,
  driverId,
  orgId,
}: SaveLocationData) => {
  return Location.create({
    vehicleId: input.vehicleId,
    tripId: input.tripId,
    driverId,
    orgId,

    location: {
      type: "Point",
      coordinates: [input.longitude, input.latitude],
    },

    speed: input.speed,
    heading: input.heading,
    altitude: input.altitude,
    accuracy: input.accuracy,
    recordedAt: input.recordedAt || new Date(),
  });
};

export const findLatestVehicleLocation = async (
  vehicleId: string,
  orgId: string,
) => {
  return Location.findOne({
    vehicleId,
    orgId,
  })
    .sort({ recordedAt: -1 })
    .lean();
};

export const findVehicleLocationHistory = async (
  vehicleId: string,
  orgId: string,
  query: LocationHistoryQuery,
) => {
  const filter: Record<string, unknown> = {
    vehicleId,
    orgId,
  };

  if (query.startDate || query.endDate) {
    const recordedAt: Record<string, Date> = {};

    if (query.startDate) {
      recordedAt.$gte = query.startDate;
    }

    if (query.endDate) {
      recordedAt.$lte = query.endDate;
    }

    filter.recordedAt = recordedAt;
  }

  const skip = (query.page - 1) * query.limit;

  const [locations, total] = await Promise.all([
    Location.find(filter)
      .sort({ recordedAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),

    Location.countDocuments(filter),
  ]);

  return {
    locations,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const findLiveVehicleLocations = async (orgId: string) => {
  return Location.aggregate([
    {
      $match: {
        orgId,
      },
    },
    {
      $sort: {
        recordedAt: -1,
      },
    },
    {
      $group: {
        _id: "$vehicleId",
        latestLocation: {
          $first: "$$ROOT",
        },
      },
    },
    {
      $replaceRoot: {
        newRoot: "$latestLocation",
      },
    },
    {
      $sort: {
        recordedAt: -1,
      },
    },
  ]);
};

export const findTripRoute = async (tripId: string, orgId: string) => {
  return Location.find({
    tripId,
    orgId,
  })
    .sort({ recordedAt: 1 })
    .lean();
};
