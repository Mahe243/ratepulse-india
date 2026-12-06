import { Hono } from 'hono';
import { securityHeaders } from './middleware/security';
import { adminRoutes } from './routes/admin';
import { publicRoutes } from './routes/public';
import { reportRoutes } from './routes/reports';
import type { WorkerEnv } from './types';

export function createApp() {
  const app = new Hono<{ Bindings: WorkerEnv }>();

  app.use('/api/*', securityHeaders);

  app.route('/api/v1', publicRoutes);
  app.route('/api/v1/reports', reportRoutes);
  app.route('/api/v1/admin', adminRoutes);

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ error: 'API endpoint not found' }, 404);
    }
    return c.text('Not Found', 404);
  });

  app.onError((err, c) => {
    console.error('Unhandled API error:', err instanceof Error ? err.message : 'unknown');
    return c.json({ error: 'Internal server error' }, 500);
  });

  return app;
}
