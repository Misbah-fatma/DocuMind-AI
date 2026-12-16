import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { config } from './config/env.js';
import { openapiSpec } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // behind Render/Vercel proxies
  app.disable('x-powered-by');

  // Swagger UI is mounted before helmet so its inline assets are not blocked by CSP.
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, { customSiteTitle: 'DocuMind AI API' }));
  app.get('/api/openapi.json', (_req, res) => res.json(openapiSpec));

  // CLIENT_URL=* allows every origin; otherwise only the listed client URLs (plus requests with no Origin header).
  const allowAllOrigins = config.clientUrls.includes('*');
  app.use(helmet({ crossOriginResourcePolicy: { policy: allowAllOrigins ? 'cross-origin' : 'same-site' } }));
  app.use(
    cors({
      origin(origin, cb) {
        cb(null, allowAllOrigins || !origin || config.clientUrls.includes(origin));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!config.isTest) app.use(morgan(config.isProd ? 'combined' : 'dev'));

  app.use('/api', apiLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
