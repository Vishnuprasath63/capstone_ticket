import { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Types } from 'mongoose';
import { ServiceCatalogItemModel } from '../models/service-catalog-item.model';
import { RequestFormSchemaModel } from '../models/request-form-schema.model';
import { UserDocument } from '../models/user.model';
import { sendSuccess, sendCreated, sendError } from '../utils/api-response';
import { AppError } from '../utils/error-handler';
import logger from '../utils/logger';

// ── Validation ─────────────────────────────────────────────────────────────
export const createCatalogItemValidation = [
  body('name').trim().notEmpty().withMessage('Name is required.'),
  body('code').trim().notEmpty().withMessage('Code is required.'),
];

function extractValidationError(req: Request): string | null {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return errors.array()[0].msg as string;
  return null;
}

// ── GET /api/service-catalogue ─────────────────────────────────────────────
export async function listCatalogItems(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const statusFilter = (req.query['status'] as string) ?? 'ACTIVE';

  const items = await ServiceCatalogItemModel.find({ tenantId, status: statusFilter, isDeleted: false })
    .select('name code description status displayOrder categoryId defaultTeamId')
    .sort({ displayOrder: 1, name: 1 })
    .lean();

  sendSuccess(res, items);
}

// ── GET /api/service-catalogue/:id ────────────────────────────────────────
export async function getCatalogItem(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid item ID.', 400, 'INVALID_ID');

  const item = await ServiceCatalogItemModel.findOne({ _id: id as string, tenantId, isDeleted: false }).lean();
  if (!item) throw new AppError('Service catalogue item not found.', 404, 'NOT_FOUND');

  sendSuccess(res, item);
}

// ── POST /api/service-catalogue ───────────────────────────────────────────
export async function createCatalogItem(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const tenantId = req.tenantId!;
  const me = req.user as unknown as UserDocument;

  const { name, code, description, categoryId, requestFormSchemaId,
    defaultWorkflowId, defaultSlaPolicyId, defaultTeamId, displayOrder, eligibilityRules } =
    req.body as Record<string, unknown>;

  const codeUpper = (code as string).trim().toUpperCase();
  const existing = await ServiceCatalogItemModel.findOne({ tenantId, code: codeUpper, isDeleted: false });
  if (existing) { sendError(res, 409, `A catalogue item with code "${codeUpper}" already exists.`, 'DUPLICATE_CODE'); return; }

  const item = await ServiceCatalogItemModel.create({
    tenantId,
    name,
    code: codeUpper,
    description,
    categoryId:          categoryId          ? new Types.ObjectId(categoryId as string)          : undefined,
    requestFormSchemaId: requestFormSchemaId ? new Types.ObjectId(requestFormSchemaId as string) : undefined,
    defaultWorkflowId:   defaultWorkflowId   ? new Types.ObjectId(defaultWorkflowId as string)   : undefined,
    defaultSlaPolicyId:  defaultSlaPolicyId  ? new Types.ObjectId(defaultSlaPolicyId as string)  : undefined,
    defaultTeamId:       defaultTeamId       ? new Types.ObjectId(defaultTeamId as string)       : undefined,
    displayOrder: displayOrder ?? 0,
    eligibilityRules,
    status: 'DRAFT',
    createdBy: me._id,
  });

  logger.info('Service catalogue item created', { itemId: item._id, code: codeUpper, tenantId });
  sendCreated(res, item, 'Service catalogue item created');
}

// ── PATCH /api/service-catalogue/:id ──────────────────────────────────────
export async function updateCatalogItem(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;
  const me = req.user as unknown as UserDocument;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid item ID.', 400, 'INVALID_ID');

  const item = await ServiceCatalogItemModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!item) throw new AppError('Service catalogue item not found.', 404, 'NOT_FOUND');

  const updatable = ['name', 'description', 'displayOrder', 'status', 'eligibilityRules'];
  for (const key of updatable) {
    if (req.body[key] !== undefined) (item as unknown as Record<string, unknown>)[key] = req.body[key];
  }
  (item as unknown as Record<string, unknown>)['updatedBy'] = me._id;
  await item.save();

  logger.info('Catalogue item updated', { itemId: id, tenantId });
  sendSuccess(res, item, 'Catalogue item updated');
}

// ── GET /api/service-catalogue/:id/form-schema ────────────────────────────
export async function getCatalogFormSchema(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid item ID.', 400, 'INVALID_ID');

  const item = await ServiceCatalogItemModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!item) throw new AppError('Service catalogue item not found.', 404, 'NOT_FOUND');

  if (!item.requestFormSchemaId) {
    sendSuccess(res, null);
    return;
  }

  const schema = await RequestFormSchemaModel.findOne({
    _id: item.requestFormSchemaId,
    tenantId,
    status: 'PUBLISHED',
    isDeleted: false,
  }).lean();

  sendSuccess(res, schema ?? null);
}
