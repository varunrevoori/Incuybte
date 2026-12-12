import { Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { createAuthMiddleware } from '../middleware/authMiddleware';
import { AuthService } from '../services/AuthService';
import { BookingService } from '../services/BookingService';

export function createBookingRouter(
  authService: AuthService,
  bookingService: BookingService
): Router {
  const router = Router();
  const controller = new BookingController(bookingService);
  const authenticate = createAuthMiddleware(authService);

  router.use(authenticate);

  router.get('/me', controller.myBookings);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
