import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestContext, TEST_ADMIN_INVITE_CODE } from './helpers/testApp';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Bookings & Seats API', () => {
  let ctx: ReturnType<typeof buildTestContext>;
  let adminToken: string;
  let userToken: string;
  let secondUserToken: string;
  let userId: string;

  beforeEach(async () => {
    ctx = buildTestContext();

    const adminRes = await request(ctx.app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@booking.com',
      password: 'Password123!',
      adminCode: TEST_ADMIN_INVITE_CODE,
    });
    adminToken = adminRes.body.token;

    const userRes = await request(ctx.app).post('/api/auth/register').send({
      name: 'Priya Verma',
      email: 'priya@booking.com',
      password: 'Password123!',
    });
    userToken = userRes.body.token;
    userId = userRes.body.user.id;

    const secondRes = await request(ctx.app).post('/api/auth/register').send({
      name: 'Karan Mehta',
      email: 'karan@booking.com',
      password: 'Password123!',
    });
    secondUserToken = secondRes.body.token;
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, calculates totalPrice, stores confirmed booking, and decrements seatsAvailable', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'BK-001',
        name: 'Jazz Evening',
        venue: 'Blue Note Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 499.5,
        seatsAvailable: 10,
      });

      const res = await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId,
        eventId: event.id,
        tickets: 3,
        unitPrice: 499.5,
        totalPrice: 1498.5,
        status: 'confirmed',
      });
      expect(res.body.booking.bookedAt).toBeTypeOf('string');
      expect(res.body.seatsAvailable).toBe(7);

      const updatedEvent = await ctx.eventRepo.findById(event.id);
      expect(updatedEvent?.seatsAvailable).toBe(7);
    });

    it('rejects non-integer, zero, negative, or missing ticket counts without changing seats', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'BK-VAL',
        name: 'Validation Show',
        venue: 'Arena',
        category: 'theatre',
        dateTime: futureIso(8),
        ticketPrice: 300,
        seatsAvailable: 15,
      });

      for (const badPayload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
        const res = await request(ctx.app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(badPayload);
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/whole number|at least 1/i);
      }

      const unchanged = await ctx.eventRepo.findById(event.id);
      expect(unchanged?.seatsAvailable).toBe(15);
    });

    it('rejects booking when requested tickets exceed seatsAvailable without changing seats', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'BK-CAP',
        name: 'Intimate Gig',
        venue: 'Club Loft',
        category: 'concert',
        dateTime: futureIso(4),
        ticketPrice: 800,
        seatsAvailable: 2,
      });

      const res = await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/seats/i);

      const unchanged = await ctx.eventRepo.findById(event.id);
      expect(unchanged?.seatsAvailable).toBe(2);
    });

    it('rejects booking for an event whose dateTime has already passed', async () => {
      const pastEvent = await ctx.eventRepo.create({
        eventCode: 'BK-PAST',
        name: 'Past Expo',
        venue: 'Old Grounds',
        category: 'conference',
        dateTime: pastIso(1),
        ticketPrice: 500,
        seatsAvailable: 50,
      });

      const res = await request(ctx.app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/started|passed|past/i);

      const unchanged = await ctx.eventRepo.findById(pastEvent.id);
      expect(unchanged?.seatsAvailable).toBe(50);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and rejects non-admin or invalid seat counts', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'SEATS-1',
        name: 'Tech Conf',
        venue: 'Hall C',
        category: 'conference',
        dateTime: futureIso(12),
        ticketPrice: 1200,
        seatsAvailable: 10,
      });

      const userAttempt = await request(ctx.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });
      expect(userAttempt.status).toBe(403);

      const badSeats = await request(ctx.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badSeats.status).toBe(400);

      const okRes = await request(ctx.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.seatsAvailable).toBe(60);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('lists only the logged-in user bookings with event details', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'ME-001',
        name: 'Indie Fest',
        venue: 'Open Park',
        category: 'concert',
        dateTime: futureIso(15),
        ticketPrice: 750,
        seatsAvailable: 20,
      });

      await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${secondUserToken}`)
        .send({ tickets: 4 });

      const myBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings).toHaveLength(1);
      expect(myBookings.body.bookings[0]).toMatchObject({
        tickets: 2,
        totalPrice: 1500,
        status: 'confirmed',
        event: {
          eventCode: 'ME-001',
          name: 'Indie Fest',
        },
      });
    });

    it('allows the booking owner to cancel before event starts, restores seats, and blocks double-cancel', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'CANC-1',
        name: 'Championship Final',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: futureIso(20),
        ticketPrice: 1500,
        seatsAvailable: 10,
      });

      const bookRes = await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      // Another user (and even admin) cannot cancel someone else's booking
      const otherUserCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${secondUserToken}`);
      expect(otherUserCancel.status).toBe(403);

      const adminCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);

      // Owner cancels
      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');
      expect(cancelRes.body.seatsAvailable).toBe(10);

      // Cannot cancel twice
      const secondCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(secondCancel.status).toBe(409);
    });

    it('rejects cancelling a booking after the event has started', async () => {
      const event = await ctx.eventRepo.create({
        eventCode: 'CANC-PAST',
        name: 'About To Start',
        venue: 'Stage 1',
        category: 'theatre',
        dateTime: futureIso(1),
        ticketPrice: 400,
        seatsAvailable: 10,
      });

      const bookRes = await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      // Simulate time passing so event has now started
      await ctx.eventRepo.update(event.id, { dateTime: pastIso(1) });

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started/i);

      const eventAfter = await ctx.eventRepo.findById(event.id);
      expect(eventAfter?.seatsAvailable).toBe(8);
    });
  });
});
