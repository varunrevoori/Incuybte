import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { errorMiddleware } from './middleware/errorMiddleware';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/AuthService';
import { BookingService } from './services/BookingService';
import { EventService } from './services/EventService';

export interface AppDependencies {
  authService: AuthService;
  eventService: EventService;
  bookingService: BookingService;
  corsOrigin?: string;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: deps.corsOrigin ?? '*',
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'event-ticket-booking-api' });
  });

  app.use('/api/auth', createAuthRouter(deps.authService));
  app.use(
    '/api/events',
    createEventRouter(deps.authService, deps.eventService, deps.bookingService)
  );
  app.use('/api/bookings', createBookingRouter(deps.authService, deps.bookingService));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found', code: 'ROUTE_NOT_FOUND' });
  });

  app.use(errorMiddleware);

  return app;
}
