import { Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { EventController } from '../controllers/EventController';
import { createAuthMiddleware, requireAdmin } from '../middleware/authMiddleware';
import { AuthService } from '../services/AuthService';
import { BookingService } from '../services/BookingService';
import { EventService } from '../services/EventService';

export function createEventRouter(
  authService: AuthService,
  eventService: EventService,
  bookingService: BookingService
): Router {
  const router = Router();
  const controller = new EventController(eventService);
  const bookingController = new BookingController(bookingService);
  const authenticate = createAuthMiddleware(authService);

  router.use(authenticate);

  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);
  router.post('/:id/book', bookingController.book);
  router.post('/:id/add-seats', requireAdmin, bookingController.addSeats);

  return router;
}
