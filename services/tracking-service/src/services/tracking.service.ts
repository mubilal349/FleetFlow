import {
  CreateLocationInput,
  LocationHistoryQuery,
} from "../schemas/tracking.schema";

import * as trackingRepository from "../repositories/tracking.repository";

export const createVehicleLocation = async (
  input: CreateLocationInput,
  driverId: string,
  orgId: string,
) => {
  const location = await trackingRepository.saveLocation({
    input,
    driverId,
    orgId,
  });

  return location;
};

export const getLatestVehicleLocation = async (
  vehicleId: string,
  orgId: string,
) => {
  const location = await trackingRepository.findLatestVehicleLocation(
    vehicleId,
    orgId,
  );

  if (!location) {
    throw new Error("No location found for this vehicle");
  }

  return location;
};

export const getVehicleLocationHistory = async (
  vehicleId: string,
  orgId: string,
  query: LocationHistoryQuery,
) => {
  return trackingRepository.findVehicleLocationHistory(vehicleId, orgId, query);
};

export const getLiveVehicleLocations = async (orgId: string) => {
  return trackingRepository.findLiveVehicleLocations(orgId);
};

export const getTripRoute = async (tripId: string, orgId: string) => {
  const locations = await trackingRepository.findTripRoute(tripId, orgId);

  if (locations.length === 0) {
    throw new Error("No tracking history found for this trip");
  }

  return locations;
};
