import { FastifyReply, FastifyRequest } from "fastify";

import {
  createLocationSchema,
  locationHistoryQuerySchema,
} from "../schemas/tracking.schema";

import * as trackingService from "../services/tracking.service";

interface VehicleParams {
  vehicleId: string;
}

interface TripParams {
  tripId: string;
}

export const createLocation = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  try {
    const parsed = createLocationSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        success: false,
        message: "Invalid location data",
        errors: parsed.error.flatten(),
      });
    }

    const user = request.user!;

    const location = await trackingService.createVehicleLocation(
      parsed.data,
      user.id,
      user.orgId,
    );

    return reply.code(201).send({
      success: true,
      message: "Vehicle location recorded successfully",
      data: location,
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      success: false,
      message: "Failed to record vehicle location",
    });
  }
};

export const getVehicleLocation = async (
  request: FastifyRequest<{
    Params: {
      vehicleId: string;
    };
  }>,
  reply: FastifyReply,
) => {
  try {
    const { vehicleId } = request.params;

    if (!vehicleId) {
      return reply.code(400).send({
        success: false,
        message: "Vehicle ID is required",
      });
    }

    const location = await trackingService.getLatestVehicleLocation(
      vehicleId,
      request.user!.orgId,
    );

    return reply.code(200).send({
      success: true,
      message: "Vehicle location retrieved successfully",
      data: location,
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(404).send({
      success: false,
      message:
        error instanceof Error ? error.message : "Vehicle location not found",
    });
  }
};

export const getVehicleHistory = async (
  request: FastifyRequest<{
    Params: VehicleParams;
    Querystring: Record<string, unknown>;
  }>,
  reply: FastifyReply,
) => {
  try {
    const parsed = locationHistoryQuerySchema.safeParse(request.query);

    if (!parsed.success) {
      return reply.code(400).send({
        success: false,
        message: "Invalid history query",
        errors: parsed.error.flatten(),
      });
    }

    const result = await trackingService.getVehicleLocationHistory(
      request.params.vehicleId,
      request.user!.orgId,
      parsed.data,
    );

    return reply.send({
      success: true,
      data: result.locations,
      pagination: result.pagination,
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      success: false,
      message: "Failed to retrieve vehicle history",
    });
  }
};

export const getLiveLocations = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  try {
    const locations = await trackingService.getLiveVehicleLocations(
      request.user!.orgId,
    );

    return reply.send({
      success: true,
      count: locations.length,
      data: locations,
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      success: false,
      message: "Failed to retrieve live vehicle locations",
    });
  }
};

export const getTripRoute = async (
  request: FastifyRequest<{
    Params: TripParams;
  }>,
  reply: FastifyReply,
) => {
  try {
    const locations = await trackingService.getTripRoute(
      request.params.tripId,
      request.user!.orgId,
    );

    return reply.send({
      success: true,
      count: locations.length,
      data: locations,
    });
  } catch (error) {
    return reply.code(404).send({
      success: false,
      message: error instanceof Error ? error.message : "Trip route not found",
    });
  }
};
