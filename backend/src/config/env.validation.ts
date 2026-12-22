import { z } from 'zod';

const frontendOriginSchema = z
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);

      return (
        ['http:', 'https:'].includes(url.protocol) &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  })
  .transform((value) => new URL(value).origin);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']),

    PORT: z.coerce.number().int().min(1).max(65535),

    FRONTEND_URL: frontendOriginSchema,

    SUPABASE_URL: z.url(),

    SUPABASE_PUBLISHABLE_KEY: z
      .string()
      .startsWith('sb_publishable_'),

    SUPABASE_SECRET_KEY: z
      .string()
      .startsWith('sb_secret_'),

    AUTH_COOKIE_SECRET: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/),
  })
  .superRefine((config, context) => {
    if (
      config.NODE_ENV === 'production' &&
      !config.FRONTEND_URL.startsWith('https://')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['FRONTEND_URL'],
        message: 'HTTPS is required in production',
      });
    }
  });

export function validateEnv(
  config: Record<string, unknown>,
) {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const fields = result.error.issues
      .map((issue) => issue.path.join('.'))
      .join(', ');

    throw new Error(
      `Invalid environment variables: ${fields}`,
    );
  }

  return result.data;
}