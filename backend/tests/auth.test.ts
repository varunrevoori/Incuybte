import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestContext, TEST_ADMIN_INVITE_CODE } from './helpers/testApp';

describe('Auth API (/api/auth)', () => {
  let ctx: ReturnType<typeof buildTestContext>;

  beforeEach(() => {
    ctx = buildTestContext();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new standard user and returns a JWT token', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'user',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('registers an admin user when role is "admin" or valid adminCode is provided', async () => {
      const viaRole = await request(ctx.app).post('/api/auth/register').send({
        name: 'Admin By Role',
        email: 'admin-role@example.com',
        password: 'AdminPassword123!',
        role: 'admin',
      });
      expect(viaRole.status).toBe(201);
      expect(viaRole.body.user.role).toBe('admin');

      const viaCode = await request(ctx.app).post('/api/auth/register').send({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
        adminCode: TEST_ADMIN_INVITE_CODE,
      });

      expect(viaCode.status).toBe(201);
      expect(viaCode.body.user.role).toBe('admin');
    });

    it('rejects registration with an invalid role', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Bad Role',
        email: 'badrole@example.com',
        password: 'Password123!',
        role: 'superadmin',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/role/i);
    });

    it('rejects registration with an invalid adminCode', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        adminCode: 'WRONG-CODE',
      });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/admin/i);
    });

    it('rejects duplicate email registration (case-insensitive)', async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists/i);
    });

    it('rejects invalid email or short password', async () => {
      const badEmail = await request(ctx.app).post('/api/auth/register').send({
        name: 'Bad Email',
        email: 'not-an-email',
        password: 'Password123!',
      });
      expect(badEmail.status).toBe(400);

      const shortPass = await request(ctx.app).post('/api/auth/register').send({
        name: 'Short Pass',
        email: 'valid@example.com',
        password: '123',
      });
      expect(shortPass.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user with valid credentials and returns JWT', async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Meera Nair',
        email: 'meera@example.com',
        password: 'SecurePass99!',
      });

      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'MEERA@example.com',
        password: 'SecurePass99!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Meera Nair',
        email: 'meera@example.com',
        role: 'user',
      });
    });

    it('rejects wrong password or non-existent user with 401', async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Meera Nair',
        email: 'meera@example.com',
        password: 'SecurePass99!',
      });

      const wrongPass = await request(ctx.app).post('/api/auth/login').send({
        email: 'meera@example.com',
        password: 'WrongPassword',
      });
      expect(wrongPass.status).toBe(401);

      const unknownUser = await request(ctx.app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'SecurePass99!',
      });
      expect(unknownUser.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the authenticated user profile when valid token is supplied', async () => {
      const reg = await request(ctx.app).post('/api/auth/register').send({
        name: 'Rohan',
        email: 'rohan@example.com',
        password: 'Password123!',
      });

      const res = await request(ctx.app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        email: 'rohan@example.com',
        name: 'Rohan',
        role: 'user',
      });
    });

    it('rejects unauthenticated or malformed tokens with 401', async () => {
      const noHeader = await request(ctx.app).get('/api/auth/me');
      expect(noHeader.status).toBe(401);

      const badToken = await request(ctx.app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);
    });
  });
});
