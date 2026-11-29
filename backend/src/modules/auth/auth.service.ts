import crypto from "crypto";
import prisma from "../../utils/prisma";
import { hashPassword, comparePassword } from "../../utils/password";
import { generateTokens, verifyToken, TokenPayload } from "../../utils/jwt";
import { ValidationError, UnauthorizedError, ConflictError } from "../../errors/AppError";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { EmailService } from "../../services/email.service";
import { z } from "zod";
import { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, googleAuthSchema } from "./auth.schema";

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;
type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export class AuthService {
  private static sanitizeUser<
    T extends {
      password?: unknown;
      passwordResetToken?: unknown;
      passwordResetExpires?: unknown;
    }
  >(user: T) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _p, passwordResetToken: _prt, passwordResetExpires: _pre, ...safeUser } = user;
    return safeUser;
  }

  static async register(data: RegisterInput) {
    const existingUser = await prisma.user.findUnique({
      where: { phone: data.phone.trim() },
    });

    if (existingUser) {
      throw new ConflictError("Phone number is already registered");
    }

    if (data.email && data.email.trim() !== "") {
      const normalizedEmail = data.email.toLowerCase().trim();
      const existingEmail = await prisma.user.findFirst({
        where: { email: normalizedEmail },
      });
      if (existingEmail) {
        throw new ConflictError("Email is already registered");
      }
    }

    const hashedPassword = await hashPassword(data.password);

    let resolvedFirstName = data.firstName.trim();
    let resolvedLastName = (data.lastName || "").trim();
    if (!resolvedLastName) {
      const parts = resolvedFirstName.split(/\s+/);
      if (parts.length > 1) {
        resolvedFirstName = parts[0];
        resolvedLastName = parts.slice(1).join(" ");
      } else {
        resolvedLastName = "Customer";
      }
    }

    const user = await prisma.user.create({
      data: {
        firstName: resolvedFirstName,
        lastName: resolvedLastName,
        email: data.email && data.email.trim() !== "" ? data.email.toLowerCase().trim() : null,
        phone: data.phone.trim(),
        password: hashedPassword,
        role: "CUSTOMER", // Default role for open registration
        branchId: null,   // Explicitly null confirming global cross-branch eligibility
      },
    });

    const payload: TokenPayload = {
      id: user.id,
      role: user.role,
      branchId: user.branchId,
      phoneNumber: user.phone,
      tokenVersion: user.tokenVersion,
    };

    const tokens = generateTokens(payload);
    const permissions = await AuthService.getUserPermissions(user);

    return { user: { ...AuthService.sanitizeUser(user), permissions }, tokens };
  }

  static async getUserPermissions(user: { id: string; role: string; roleId?: string | null }): Promise<string[]> {
    if (user.role === "OWNER") {
      const all = await prisma.permission.findMany({ select: { name: true } });
      return all.map((p) => p.name);
    }

    if (user.roleId) {
      const customRole = await prisma.role.findUnique({
        where: { id: user.roleId },
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      });
      if (customRole && customRole.permissions.length > 0) {
        return customRole.permissions.map((rp) => rp.permission.name);
      }
    }

    const systemRole = await prisma.role.findUnique({
      where: { name: user.role },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (systemRole) {
      return systemRole.permissions.map((rp) => rp.permission.name);
    }

    return [];
  }

  static async login(data: LoginInput) {
    const lookup = data.identifier || data.phone || "";
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: lookup },
          { email: lookup },
        ],
      },
    });

    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }

    if (data.role && user.role !== data.role) {
      throw new UnauthorizedError("Invalid credentials for this account role / ለዚህ ሚና የተሳሳተ መለያ");
    }

    const isValid = await comparePassword(data.password, user.password);

    if (!isValid) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const payload: TokenPayload = {
      id: user.id,
      role: user.role,
      branchId: user.branchId,
      phoneNumber: user.phone,
      tokenVersion: user.tokenVersion,
    };

    const tokens = generateTokens(payload);
    const permissions = await AuthService.getUserPermissions(user);

    return { user: { ...AuthService.sanitizeUser(user), permissions }, tokens };
  }

  static async refresh(refreshToken: string) {
    try {
      const decoded = verifyToken(refreshToken);
      if (decoded.type !== "refresh") {
        throw new UnauthorizedError("Invalid token type");
      }
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
      });

      if (!user || user.tokenVersion !== (decoded.tokenVersion ?? 0)) {
        throw new UnauthorizedError("Invalid refresh token");
      }

      const payload: TokenPayload = {
        id: user.id,
        role: user.role,
        branchId: user.branchId,
        phoneNumber: user.phone,
        tokenVersion: user.tokenVersion,
      };

      return generateTokens(payload);
    } catch {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }
  }

  static async forgotPassword(data: ForgotPasswordInput) {
    const cleanId = data.identifier.trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: cleanId },
          { email: cleanId },
        ],
      },
    });

    let rawToken: string | undefined;

    if (user) {
      rawToken = crypto.randomBytes(32).toString("hex");
      const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
      const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: hashedToken,
          passwordResetExpires: expires,
        },
      });

      logger.info({ userId: user.id }, "Password reset requested");

      if (user.email) {
        EmailService.sendPasswordResetEmail(user.email, user.firstName, rawToken).catch(() => {});
      }
    }

    // Always return safe neutral message without leaking account existence or reset tokens
    return {
      message: "If an account exists with that email or phone, password reset instructions have been sent.",
    };
  }

  static async resetPassword(data: ResetPasswordInput) {
    const { token, newPassword } = data;

    if (!token || !newPassword) {
      throw new ValidationError("Reset token and new password are required");
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: hashedToken,
        passwordResetExpires: {
          gt: new Date(),
        },
      },
    });

    if (!user) {
      throw new ValidationError("Password reset token is invalid or has expired");
    }

    const hashedPassword = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpires: null,
        tokenVersion: {
          increment: 1, // Revoke all active sessions & refresh tokens
        },
      },
    });

    return {
      message: "Password has been successfully reset. Please log in with your new credentials.",
    };
  }

  static async googleAuth(data: z.infer<typeof googleAuthSchema>) {
    let profile: { email?: string; given_name?: string; family_name?: string; name?: string; aud?: string; email_verified?: string | boolean } = {};

    if (data.credential) {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(data.credential)}`
      );
      if (!tokenInfoRes.ok) {
        throw new UnauthorizedError("Invalid Google ID token");
      }
      profile = (await tokenInfoRes.json()) as any;
      if (env.GOOGLE_CLIENT_ID && profile.aud !== env.GOOGLE_CLIENT_ID) {
        throw new UnauthorizedError("Google token audience mismatch");
      }
    } else if (data.accessToken) {
      if (env.GOOGLE_CLIENT_ID) {
        const tokenInfoRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(data.accessToken)}`
        );
        if (!tokenInfoRes.ok) {
          throw new UnauthorizedError("Invalid Google access token");
        }
        const tokenMeta = (await tokenInfoRes.json()) as any;
        if (tokenMeta.aud !== env.GOOGLE_CLIENT_ID) {
          throw new UnauthorizedError("Google access token audience mismatch");
        }
      }
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${data.accessToken}` },
      });
      if (!userInfoRes.ok) {
        throw new UnauthorizedError("Invalid Google access token");
      }
      profile = (await userInfoRes.json()) as any;
    }

    const isEmailVerified =
      profile.email_verified === true || profile.email_verified === "true";
    if (!isEmailVerified) {
      throw new UnauthorizedError("Google email address is not verified");
    }

    const email = profile.email?.toLowerCase().trim();
    if (!email) {
      throw new ValidationError("Google account did not provide an email address");
    }

    let user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });

    if (!user) {
      const nameParts = (profile.name || "").trim().split(/\s+/);
      const firstName = (profile.given_name || nameParts[0] || "Eyob").trim();
      const lastName = (profile.family_name || nameParts.slice(1).join(" ") || "Guest").trim();
      const randomPassword = await hashPassword(crypto.randomBytes(24).toString("hex"));
      const uniquePlaceholderPhone = `+25100${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

      user = await prisma.user.create({
        data: {
          firstName,
          lastName,
          email,
          phone: uniquePlaceholderPhone,
          password: randomPassword,
          role: "CUSTOMER",
          branchId: null,
        },
      });
    }

    const payload: TokenPayload = {
      id: user.id,
      role: user.role,
      branchId: user.branchId,
      phoneNumber: user.phone,
      tokenVersion: user.tokenVersion,
    };

    const tokens = generateTokens(payload);
    const permissions = await AuthService.getUserPermissions(user);

    return { user: { ...AuthService.sanitizeUser(user), permissions }, tokens };
  }

  static async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedError("User not found");
    }

    const permissions = await AuthService.getUserPermissions(user);
    return { ...AuthService.sanitizeUser(user), permissions };
  }
}
