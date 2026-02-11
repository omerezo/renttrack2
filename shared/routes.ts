import { z } from 'zod';
import { 
  insertStoreSchema, 
  insertPaymentSchema, 
  insertExpenseSchema, 
  insertShareholderSchema, 
  insertDistributionSchema,
  stores, 
  payments, 
  expenses, 
  shareholders, 
  distributions 
} from './schema';

// ============================================
// SHARED ERROR SCHEMAS
// ============================================
export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// ============================================
// API CONTRACT
// ============================================
export const api = {
  stores: {
    list: {
      method: 'GET' as const,
      path: '/api/stores',
      responses: {
        200: z.array(z.custom<typeof stores.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/stores/:id',
      responses: {
        200: z.custom<typeof stores.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/stores',
      input: insertStoreSchema,
      responses: {
        201: z.custom<typeof stores.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/stores/:id',
      input: insertStoreSchema.partial(),
      responses: {
        200: z.custom<typeof stores.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/stores/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  payments: {
    list: {
      method: 'GET' as const,
      path: '/api/payments',
      input: z.object({
        month: z.string().optional(),
        year: z.string().optional(),
        storeId: z.string().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof payments.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/payments',
      input: insertPaymentSchema,
      responses: {
        201: z.custom<typeof payments.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/payments/:id',
      responses: {
        200: z.custom<typeof payments.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/payments/:id',
      input: insertPaymentSchema.partial(),
      responses: {
        200: z.custom<typeof payments.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/payments/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  expenses: {
    list: {
      method: 'GET' as const,
      path: '/api/expenses',
      responses: {
        200: z.array(z.custom<typeof expenses.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/expenses',
      input: insertExpenseSchema,
      responses: {
        201: z.custom<typeof expenses.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/expenses/:id',
      input: insertExpenseSchema.partial(),
      responses: {
        200: z.custom<typeof expenses.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/expenses/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  shareholders: {
    list: {
      method: 'GET' as const,
      path: '/api/shareholders',
      responses: {
        200: z.array(z.custom<typeof shareholders.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/shareholders',
      input: insertShareholderSchema,
      responses: {
        201: z.custom<typeof shareholders.$inferSelect>(),
      },
    },
  },
  distributions: {
    list: {
      method: 'GET' as const,
      path: '/api/distributions',
      responses: {
        200: z.array(z.custom<typeof distributions.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/distributions',
      input: insertDistributionSchema,
      responses: {
        201: z.custom<typeof distributions.$inferSelect>(),
      },
    },
  },
  stats: {
    dashboard: {
      method: 'GET' as const,
      path: '/api/stats/dashboard',
      responses: {
        200: z.object({
          totalStores: z.number(),
          activeStores: z.number(),
          totalCollectedThisMonth: z.number(),
          expectedMonthlyRent: z.number(),
          collectionPercentage: z.number(),
          recentPayments: z.array(z.custom<typeof payments.$inferSelect>()),
          stores: z.array(z.custom<typeof stores.$inferSelect>()),
        }),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
