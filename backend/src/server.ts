import { createApp } from './app';
import { loadConfig } from './config/env';
import { createSupabaseClient } from './repositories/supabase/supabaseClient';
import { SupabaseBookingRepository } from './repositories/supabase/SupabaseBookingRepository';
import { SupabaseEventRepository } from './repositories/supabase/SupabaseEventRepository';
import { SupabaseUserRepository } from './repositories/supabase/SupabaseUserRepository';
import { AuthService } from './services/AuthService';
import { BookingService } from './services/BookingService';
import { EventService } from './services/EventService';

function bootstrap(): void {
  const config = loadConfig();
  const supabase = createSupabaseClient(config.supabaseUrl, config.supabaseServiceRoleKey);

  const userRepository = new SupabaseUserRepository(supabase);
  const eventRepository = new SupabaseEventRepository(supabase);
  const bookingRepository = new SupabaseBookingRepository(supabase);

  const authService = new AuthService(userRepository, {
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn,
    adminInviteCode: config.adminInviteCode,
  });
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(bookingRepository, eventRepository);

  const app = createApp({
    authService,
    eventService,
    bookingService,
    corsOrigin: config.corsOrigin,
  });

  app.listen(config.port, () => {
    console.log(`StagePass API listening on http://localhost:${config.port} (Supabase connected)`);
  });
}

bootstrap();
