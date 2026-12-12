import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { BookingService } from '../services/BookingService';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.bookingService.bookTickets(
        req.user!.userId,
        String(req.params.id),
        req.body?.tickets
      );
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const event = await this.bookingService.addSeats(String(req.params.id), req.body?.seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  myBookings = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const bookings = await this.bookingService.getMyBookings(req.user!.userId);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancel = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.bookingService.cancelBooking(
        String(req.params.id),
        req.user!.userId
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
