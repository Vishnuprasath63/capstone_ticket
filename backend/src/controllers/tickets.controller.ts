import { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Types } from 'mongoose';
import { TicketModel, TicketDocument } from '../models/ticket.model';
import { TicketMessageModel } from '../models/ticket-message.model';
import { UserDocument } from '../models/user.model';
import { sendSuccess, sendCreated, sendError, sendPaginated } from '../utils/api-response';
import { AppError } from '../utils/error-handler';
import logger from '../utils/logger';

// ── Validation ─────────────────────────────────────────────────────────────
export const createTicketValidation = [
  body('subject').trim().notEmpty().withMessage('Subject is required.').isLength({ max: 250 }),
  body('description').notEmpty().withMessage('Description is required.'),
  body('source').isIn(['PORTAL', 'EMAIL', 'PHONE', 'CHAT', 'API', 'AGENT']).withMessage('Invalid source.'),
  body('requesterId').isMongoId().withMessage('Valid requesterId is required.'),
];

export const updateTicketValidation = [
  body('subject').optional().trim().notEmpty().isLength({ max: 250 }),
  body('status').optional().isIn(['NEW','OPEN','IN_PROGRESS','PENDING_CUSTOMER','PENDING_VENDOR','ESCALATED','RESOLVED','CLOSED','CANCELLED']),
  body('priority').optional().isIn(['LOW','MEDIUM','HIGH','CRITICAL']),
  body('impact').optional().isIn(['LOW','MEDIUM','HIGH','CRITICAL']),
  body('urgency').optional().isIn(['LOW','MEDIUM','HIGH','CRITICAL']),
  body('ticketType').optional().isIn(['INCIDENT','SERVICE_REQUEST','QUESTION','COMPLAINT']),
];

function extractValidationError(req: Request): string | null {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return errors.array()[0].msg as string;
  return null;
}

// Auto-generate a sequential ticket number: TF-{tenantSlug}-{count+1}
async function generateTicketNumber(tenantId: Types.ObjectId): Promise<string> {
  const count = await TicketModel.countDocuments({ tenantId });
  return `TF-${(count + 1).toString().padStart(6, '0')}`;
}

// ── GET /api/tickets ───────────────────────────────────────────────────────
export async function listTickets(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const page   = Math.max(1, parseInt(req.query['page']  as string) || 1);
  const limit  = Math.min(100, parseInt(req.query['limit'] as string) || 20);
  const skip   = (page - 1) * limit;

  const search      = (req.query['search']   as string | undefined)?.trim();
  const status      = req.query['status']    as string | undefined;
  const priority    = req.query['priority']  as string | undefined;
  const assignedTo  = req.query['assignedTo'] as string | undefined;  // 'me' or ObjectId
  const teamId      = req.query['teamId']    as string | undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filter: Record<string, any> = { tenantId, isDeleted: false };
  if (status)   filter['status']   = status;
  if (priority) filter['priority'] = priority;
  if (teamId && Types.ObjectId.isValid(teamId)) filter['assignedTeamId'] = new Types.ObjectId(teamId);
  if (assignedTo === 'me') {
    const me = req.user as unknown as UserDocument;
    filter['assignedAgentId'] = me._id;
  } else if (assignedTo && Types.ObjectId.isValid(assignedTo)) {
    filter['assignedAgentId'] = new Types.ObjectId(assignedTo);
  }
  if (search) {
    filter['$text'] = { $search: search };
  }

  const [tickets, total] = await Promise.all([
    TicketModel.find(filter)
      .select('ticketNumber subject status priority source ticketType assignedTeamId assignedAgentId requesterId resolutionDueAt createdAt updatedAt unreadByAgent tags')
      .populate('assignedAgentId', 'firstName lastName email')
      .populate('assignedTeamId', 'name code')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TicketModel.countDocuments(filter),
  ]);

  sendPaginated(res, tickets, total, page, limit);
}

// ── POST /api/tickets ─────────────────────────────────────────────────────
export async function createTicket(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const tenantId = req.tenantId!;
  const me = req.user as unknown as UserDocument;

  const {
    subject, description, source, requesterId, organizationId, contactId,
    serviceCatalogItemId, assetId, ticketType, categoryId, subcategoryId,
    impact, urgency, priority, assignedTeamId, assignedAgentId,
    tags, submittedFields, customFields,
  } = req.body as Record<string, unknown>;

  const ticketNumber = await generateTicketNumber(tenantId);

  const ticket = await TicketModel.create({
    tenantId,
    ticketNumber,
    subject,
    description,
    source,
    requesterId: new Types.ObjectId(requesterId as string),
    organizationId:      organizationId     ? new Types.ObjectId(organizationId as string)     : undefined,
    contactId:           contactId          ? new Types.ObjectId(contactId as string)           : undefined,
    serviceCatalogItemId: serviceCatalogItemId ? new Types.ObjectId(serviceCatalogItemId as string) : undefined,
    assetId:             assetId            ? new Types.ObjectId(assetId as string)             : undefined,
    ticketType:    ticketType    ?? 'INCIDENT',
    categoryId:    categoryId    ? new Types.ObjectId(categoryId as string)    : undefined,
    subcategoryId: subcategoryId ? new Types.ObjectId(subcategoryId as string) : undefined,
    impact:    impact    ?? 'MEDIUM',
    urgency:   urgency   ?? 'MEDIUM',
    priority:  priority  ?? 'MEDIUM',
    status: 'NEW',
    assignedTeamId:  assignedTeamId  ? new Types.ObjectId(assignedTeamId as string)  : undefined,
    assignedAgentId: assignedAgentId ? new Types.ObjectId(assignedAgentId as string) : undefined,
    tags: tags ?? [],
    submittedFields: submittedFields ?? {},
    customFields:    customFields    ?? {},
    createdBy: me._id,
  });

  logger.info('Ticket created', { ticketId: ticket._id, ticketNumber, tenantId });
  sendCreated(res, ticket, 'Ticket created successfully');
}

// ── GET /api/tickets/:id ──────────────────────────────────────────────────
export async function getTicket(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid ticket ID.', 400, 'INVALID_ID');

  const ticket = await TicketModel.findOne({ _id: id as string, tenantId, isDeleted: false })
    .populate('assignedAgentId', 'firstName lastName email')
    .populate('assignedTeamId', 'name code')
    .lean();

  if (!ticket) throw new AppError('Ticket not found.', 404, 'NOT_FOUND');

  sendSuccess(res, ticket);
}

// ── PATCH /api/tickets/:id ────────────────────────────────────────────────
export async function updateTicket(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const tenantId = req.tenantId!;
  const { id } = req.params;
  const me = req.user as unknown as UserDocument;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid ticket ID.', 400, 'INVALID_ID');

  const ticket = await TicketModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!ticket) throw new AppError('Ticket not found.', 404, 'NOT_FOUND');

  const allowed = ['subject', 'description', 'status', 'priority', 'impact', 'urgency',
    'ticketType', 'categoryId', 'subcategoryId', 'tags', 'assignedTeamId',
    'assignedAgentId', 'customFields', 'slaPolicyId'];

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      const val = req.body[key];
      // Convert ObjectId string fields
      if (['categoryId','subcategoryId','assignedTeamId','assignedAgentId','slaPolicyId'].includes(key) && val) {
        (ticket as unknown as Record<string, unknown>)[key] = new Types.ObjectId(val as string);
      } else {
        (ticket as unknown as Record<string, unknown>)[key] = val;
      }
    }
  }

  // Set resolved/closed timestamps automatically
  if (req.body['status'] === 'RESOLVED' && !ticket.resolvedAt) ticket.resolvedAt = new Date();
  if (req.body['status'] === 'CLOSED'   && !ticket.closedAt)   ticket.closedAt   = new Date();

  (ticket as unknown as Record<string, unknown>)['updatedBy'] = me._id;
  await ticket.save();

  logger.info('Ticket updated', { ticketId: id, tenantId });
  sendSuccess(res, ticket, 'Ticket updated');
}

// ── POST /api/tickets/:id/assign ──────────────────────────────────────────
export async function assignTicket(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;
  const me = req.user as unknown as UserDocument;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid ticket ID.', 400, 'INVALID_ID');

  const ticket = await TicketModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!ticket) throw new AppError('Ticket not found.', 404, 'NOT_FOUND');

  const { agentId, teamId } = req.body as { agentId?: string; teamId?: string };
  if (agentId && Types.ObjectId.isValid(agentId)) ticket.assignedAgentId = new Types.ObjectId(agentId);
  if (teamId  && Types.ObjectId.isValid(teamId))  ticket.assignedTeamId  = new Types.ObjectId(teamId);
  if (ticket.status === 'NEW') ticket.status = 'OPEN';
  (ticket as unknown as Record<string, unknown>)['updatedBy'] = me._id;
  await ticket.save();

  logger.info('Ticket assigned', { ticketId: id, agentId, teamId });
  sendSuccess(res, ticket, 'Ticket assigned');
}

// ── POST /api/tickets/search ──────────────────────────────────────────────
export async function searchTickets(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { query: textQuery, filters = {}, page = 1, limit = 20 } =
    req.body as { query?: string; filters?: Record<string, unknown>; page?: number; limit?: number };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mongoFilter: Record<string, any> = { tenantId, isDeleted: false, ...filters };
  if (textQuery?.trim()) mongoFilter['$text'] = { $search: textQuery.trim() };

  const skip = (Number(page) - 1) * Math.min(Number(limit), 100);

  const [results, total] = await Promise.all([
    TicketModel.find(mongoFilter)
      .select('ticketNumber subject status priority source assignedAgentId assignedTeamId requesterId createdAt updatedAt')
      .sort(textQuery ? { score: { $meta: 'textScore' } } : { updatedAt: -1 })
      .skip(skip)
      .limit(Math.min(Number(limit), 100))
      .lean(),
    TicketModel.countDocuments(mongoFilter),
  ]);

  sendPaginated(res, results, total, Number(page), Math.min(Number(limit), 100));
}

// ── GET /api/tickets/:id/messages ─────────────────────────────────────────
export async function getTicketMessages(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;
  const me = req.user as unknown as UserDocument;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid ticket ID.', 400, 'INVALID_ID');

  // Agents can see INTERNAL messages; customers see only PUBLIC
  const userRoles = (me as unknown as { roleIds: Array<{ code: string }> }).roleIds ?? [];
  const isAgent = userRoles.some(r => ['ADMIN','SECURITY_ADMIN','AGENT'].includes(r.code));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filter: Record<string, any> = { tenantId, ticketId: new Types.ObjectId(id as string), isDeleted: false, isDraft: false };
  if (!isAgent) filter['visibility'] = 'PUBLIC';

  const messages = await TicketMessageModel.find(filter)
    .populate('senderUserId', 'firstName lastName email')
    .sort({ createdAt: 1 })
    .lean();

  sendSuccess(res, messages);
}

// ── POST /api/tickets/:id/messages ────────────────────────────────────────
export async function addTicketMessage(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;
  const me = req.user as unknown as UserDocument;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid ticket ID.', 400, 'INVALID_ID');

  const ticket = await TicketModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!ticket) throw new AppError('Ticket not found.', 404, 'NOT_FOUND');

  const { bodyText, bodyHtml, messageType = 'AGENT_REPLY', visibility = 'PUBLIC', isDraft = false } =
    req.body as { bodyText?: string; bodyHtml?: string; messageType?: string; visibility?: string; isDraft?: boolean };

  if (!bodyText && !bodyHtml) {
    sendError(res, 422, 'Message body is required.', 'VALIDATION_ERROR');
    return;
  }

  const message = await TicketMessageModel.create({
    tenantId,
    ticketId: ticket._id,
    messageType,
    visibility,
    channel: 'PORTAL',
    senderUserId: me._id,
    bodyText,
    bodyHtml,
    isDraft,
    createdBy: me._id,
  });

  // Update ticket's last agent reply time and unread flag
  if (!isDraft && visibility === 'PUBLIC') {
    ticket.lastAgentReplyAt = new Date();
    ticket.unreadByCustomer = true;
    if (ticket.status === 'PENDING_CUSTOMER') ticket.status = 'OPEN';
    (ticket as unknown as Record<string, unknown>)['updatedBy'] = me._id;
    await ticket.save();
  }

  logger.info('Ticket message added', { ticketId: id, messageId: message._id, messageType });
  sendCreated(res, message, 'Message added');
}
