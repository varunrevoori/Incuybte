import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../errors/AppError';
import { IUserRepository } from '../repositories/interfaces';
import { AuthPayload, PublicUser, User, UserRole } from '../types/domain';
import { requireNonEmptyString, validateEmail, validatePassword } from '../utils/validation';

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
  adminInviteCode?: string;
}

export interface RegisterInput {
  name: unknown;
  email: unknown;
  password: unknown;
  role?: unknown;
  adminCode?: unknown;
}

export interface LoginInput {
  email: unknown;
  password: unknown;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

const BCRYPT_SALT_ROUNDS = 10;

export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly config: AuthConfig
  ) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    const name = requireNonEmptyString(input.name, 'Name');
    const email = validateEmail(input.email);
    const password = validatePassword(input.password);
    const role = this.resolveRole(input.role, input.adminCode);

    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'DUPLICATE_EMAIL');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await this.userRepository.create({
      name,
      email,
      passwordHash,
      role,
    });

    return this.buildAuthResponse(user);
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const email = validateEmail(input.email);
    const password = requireNonEmptyString(input.password, 'Password');

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    return this.buildAuthResponse(user);
  }

  verifyToken(token: string): AuthPayload {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as AuthPayload;
      if (!decoded || !decoded.userId || !decoded.email || !decoded.role) {
        throw new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN');
      }
      return {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        name: decoded.name,
      };
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token', 'INVALID_TOKEN');
    }
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User account no longer exists', 'USER_NOT_FOUND');
    }
    return this.toPublicUser(user);
  }

  private resolveRole(rawRole: unknown, adminCode: unknown): UserRole {
    if (adminCode !== undefined && adminCode !== null && adminCode !== '') {
      if (typeof adminCode !== 'string' || !this.config.adminInviteCode) {
        throw new ForbiddenError('Invalid admin invite code', 'INVALID_ADMIN_CODE');
      }
      if (adminCode.trim() !== this.config.adminInviteCode) {
        throw new ForbiddenError('Invalid admin invite code', 'INVALID_ADMIN_CODE');
      }
      return 'admin';
    }

    if (rawRole === undefined || rawRole === null || rawRole === '') {
      return 'user';
    }

    if (typeof rawRole !== 'string') {
      throw new BadRequestError('Role must be either "user" or "admin"', 'INVALID_ROLE');
    }

    const normalized = rawRole.trim().toLowerCase();
    if (normalized !== 'user' && normalized !== 'admin') {
      throw new BadRequestError('Role must be either "user" or "admin"', 'INVALID_ROLE');
    }

    return normalized;
  }

  private buildAuthResponse(user: User): AuthResponse {
    const payload: AuthPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    };

    const token = jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });

    return {
      token,
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}
