import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import {
  listTickets,
  createTicket,
  getTicket,
  updateTicket,
  assignTicket,
  searchTickets,
  getTicketMessages,
  addTicketMessage,
  createTicketValidation,
  updateTicketValidation,
} from '../controllers/tickets.controller';

const router = Router();

// All ticket routes require authentication
router.use(authenticate);

// GET  /api/tickets          — paginated list with filters
router.get('/', requirePermission('tickets', 'READ'), listTickets);

// POST /api/tickets/search   — full-text + field search (must be before /:id)
router.post('/search', requirePermission('tickets', 'READ'), searchTickets);

// POST /api/tickets          — create ticket
router.post('/', requirePermission('tickets', 'CREATE'), createTicketValidation, createTicket);

// GET  /api/tickets/:id      — single ticket
router.get('/:id', requirePermission('tickets', 'READ'), getTicket);

// PATCH /api/tickets/:id     — update ticket fields
router.patch('/:id', requirePermission('tickets', 'UPDATE'), updateTicketValidation, updateTicket);

// POST /api/tickets/:id/assign — assign agent/team
router.post('/:id/assign', requirePermission('tickets', 'UPDATE'), assignTicket);

// GET  /api/tickets/:id/messages — list messages (agents see internal too)
router.get('/:id/messages', requirePermission('tickets', 'READ'), getTicketMessages);

// POST /api/tickets/:id/messages — add reply or private note
router.post('/:id/messages', requirePermission('messages', 'CREATE'), addTicketMessage);

export default router;
