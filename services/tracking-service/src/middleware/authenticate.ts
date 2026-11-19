import { FastifyReply, FastifyRequest } from "fastify";

import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";

interface AuthTokenPayload extends JwtPayload {
  id?: string;
  userId?: string;
  role?: string;
  orgId?: string;
  organizationId?: string;
}

export const authenticate = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  try {
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return reply.code(401).send({
        success: false,
        message: "Authentication token is required",
      });
    }

    const token = authorization.split(" ")[1];

    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;

    const id = decoded.id || decoded.userId;
    const orgId = decoded.orgId || decoded.organizationId;

    if (!id || !orgId || !decoded.role) {
      return reply.code(401).send({
        success: false,
        message: "Invalid authentication payload",
      });
    }

    request.user = {
      id,
      role: decoded.role,
      orgId,
    };
  } catch {
    return reply.code(401).send({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }
};

export const authorize = (...roles: string[]) => {
  return async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    if (!request.user) {
      return reply.code(401).send({
        success: false,
        message: "Unauthorized access",
      });
    }

    if (!roles.includes(request.user.role)) {
      return reply.code(403).send({
        success: false,
        message: "You do not have permission to perform this action",
      });
    }
  };
};
