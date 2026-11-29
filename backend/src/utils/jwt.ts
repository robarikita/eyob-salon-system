import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UserRole } from "@prisma/client";

export interface TokenPayload {
  id: string;
  role: UserRole;
  branchId: string | null;
  phoneNumber: string;
  tokenVersion?: number;
  type?: "access" | "refresh";
}

export const generateTokens = (payload: TokenPayload) => {
  const { type: _ignored, ...basePayload } = payload;
  const accessToken = jwt.sign({ ...basePayload, type: "access" }, env.JWT_SECRET, { expiresIn: "15m" });
  const refreshToken = jwt.sign({ ...basePayload, type: "refresh" }, env.JWT_SECRET, { expiresIn: "7d" });

  return { accessToken, refreshToken };
};

export const verifyToken = (token: string): TokenPayload => {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
};
