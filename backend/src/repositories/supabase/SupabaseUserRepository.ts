import { SupabaseClient } from '@supabase/supabase-js';
import { ConflictError } from '../../errors/AppError';
import { User, UserRole } from '../../types/domain';
import { CreateUserRecord, IUserRepository } from '../interfaces';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseUserRepository implements IUserRepository {
  constructor(private readonly client: SupabaseClient) {}

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .eq('email', normalized)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch user by email: ${error.message}`);
    }

    return data ? mapRowToUser(data as UserRow) : null;
  }

  async findById(id: string): Promise<User | null> {
    const { data, error } = await this.client
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch user by ID: ${error.message}`);
    }

    return data ? mapRowToUser(data as UserRow) : null;
  }

  async create(input: CreateUserRecord): Promise<User> {
    const { data, error } = await this.client
      .from('users')
      .insert({
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password_hash: input.passwordHash,
        role: input.role,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('An account with this email already exists', 'DUPLICATE_EMAIL');
      }
      throw new Error(`Failed to create user: ${error.message}`);
    }

    return mapRowToUser(data as UserRow);
  }
}
