import { FastifyInstance } from "fastify";

import { authenticate, authorize } from "../middleware/authenticate";

import {
  createLocation,
  getVehicleLocation,
  getVehicleHistory,
  getLiveLocations,
  getTripRoute,
} from "../controllers/tracking.controller";

const trackingRoutes = async (fastify: FastifyInstance) => {
  // Submit GPS location
  fastify.post(
    "/location",
    {
      preHandler: [authenticate, authorize("admin", "manager", "driver")],
    },
    createLocation,
  );

  // Get latest location of a vehicle
  fastify.get<{
    Params: { vehicleId: string };
  }>(
    "/vehicles/:vehicleId/location",
    {
      preHandler: [authenticate],
    },
    getVehicleLocation,
  );

  // Get vehicle location history
  fastify.get<{
    Params: { vehicleId: string };
    Querystring: {
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
    };
  }>(
    "/vehicles/:vehicleId/history",
    {
      preHandler: [authenticate],
    },
    getVehicleHistory,
  );

  // Get latest location of all vehicles in organization
  fastify.get(
    "/vehicles/live",
    {
      preHandler: [authenticate, authorize("admin", "manager")],
    },
    getLiveLocations,
  );

  // Get route history for a trip
  fastify.get<{
    Params: { tripId: string };
  }>(
    "/trips/:tripId/route",
    {
      preHandler: [authenticate],
    },
    getTripRoute,
  );
};

export default trackingRoutes;
