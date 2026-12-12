import { createApp } from '../../src/app';
import { AuthService } from '../../src/services/AuthService';
import { BookingService } from '../../src/services/BookingService';
import { EventService } from '../../src/services/EventService';
import {
  InMemoryBookingRepository,
  InMemoryEventRepository,
  InMemoryTestStore,
  InMemoryUserRepository,
} from './InMemoryRepositories';

export const TEST_JWT_SECRET = 'test-jwt-secret-key-for-unit-tests-only-12345';
export const TEST_ADMIN_INVITE_CODE = 'ADMIN-SECRET-2026';

export function buildTestContext() {
  const store = new InMemoryTestStore();
  const userRepo = new InMemoryUserRepository(store);
  const eventRepo = new InMemoryEventRepository(store);
  const bookingRepo = new InMemoryBookingRepository(store);

  const authService = new AuthService(userRepo, {
    jwtSecret: TEST_JWT_SECRET,
    jwtExpiresIn: '1h',
    adminInviteCode: TEST_ADMIN_INVITE_CODE,
  });
  const eventService = new EventService(eventRepo);
  const bookingService = new BookingService(bookingRepo, eventRepo);

  const app = createApp({ authService, eventService, bookingService });

  return {
    app,
    store,
    userRepo,
    eventRepo,
    bookingRepo,
    authService,
    eventService,
    bookingService,
  };
}
