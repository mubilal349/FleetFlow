import { z } from "zod";

export const createLocationSchema = z.object({
  vehicleId: z.string().min(1, "Vehicle ID is required"),

  tripId: z.string().optional(),

  latitude: z.number().min(-90).max(90),

  longitude: z.number().min(-180).max(180),

  speed: z.number().min(0).max(500).default(0),

  heading: z.number().min(0).max(360).optional(),

  altitude: z.number().optional(),

  accuracy: z.number().min(0).optional(),

  recordedAt: z.coerce.date().optional(),
});

export const locationHistoryQuerySchema = z.object({
  startDate: z.coerce.date().optional(),

  endDate: z.coerce.date().optional(),

  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;

export type LocationHistoryQuery = z.infer<typeof locationHistoryQuerySchema>;
