import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { EventService } from '../services/EventService';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body ?? {}, req.user?.userId);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const includePast = req.user?.role === 'admin' && req.query.includePast === 'true';
      const events = await this.eventService.listUpcomingEvents(includePast);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.searchEvents({
        name: req.query.name,
        venue: req.query.venue,
        category: req.query.category,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
        minPrice: req.query.minPrice,
        maxPrice: req.query.maxPrice,
        includePast: req.user?.role === 'admin' && req.query.includePast === 'true',
      });
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.updateEvent(String(req.params.id), req.body ?? {});
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  };
}
