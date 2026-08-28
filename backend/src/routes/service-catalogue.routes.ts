import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import {
  listCatalogItems,
  getCatalogItem,
  createCatalogItem,
  updateCatalogItem,
  getCatalogFormSchema,
  createCatalogItemValidation,
} from '../controllers/service-catalogue.controller';

const router = Router();

router.use(authenticate);

// GET  /api/service-catalogue                 — list active items
router.get('/', requirePermission('service_catalogue', 'READ'), listCatalogItems);

// GET  /api/service-catalogue/:id             — single item
router.get('/:id', requirePermission('service_catalogue', 'READ'), getCatalogItem);

// GET  /api/service-catalogue/:id/form-schema — published form schema for item
router.get('/:id/form-schema', requirePermission('service_catalogue', 'READ'), getCatalogFormSchema);

// POST /api/service-catalogue                 — create item (admin)
router.post('/', requirePermission('service_catalogue', 'CREATE'), createCatalogItemValidation, createCatalogItem);

// PATCH /api/service-catalogue/:id            — update item (admin)
router.patch('/:id', requirePermission('service_catalogue', 'UPDATE'), updateCatalogItem);

export default router;
