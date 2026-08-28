import { Schema, model, Document, Types } from 'mongoose';
import { baseFields, baseSchemaOptions } from '../shared/database/base-fields';

// ── TicketMessage model ────────────────────────────────────────────────────
// Source: Team5 sheet in CapstoneProjectSchema.xlsx
// Stores every reply, private note, and system event on a ticket.

export interface ITicketMessage {
  tenantId: Types.ObjectId;
  ticketId: Types.ObjectId;
  messageType: 'CUSTOMER_MESSAGE' | 'AGENT_REPLY' | 'PRIVATE_NOTE' | 'FORWARDED_MESSAGE' | 'SYSTEM_MESSAGE';
  visibility: 'PUBLIC' | 'INTERNAL';
  channel?: 'PORTAL' | 'EMAIL' | 'PHONE' | 'CHAT' | 'API' | 'SYSTEM';
  senderUserId?: Types.ObjectId;
  senderCustomerId?: Types.ObjectId;
  senderEmail?: string;
  recipientEmails?: string[];
  ccEmails?: string[];
  bccEmails?: string[];
  subject?: string;
  bodyText?: string;
  bodyHtml?: string;
  attachmentIds?: Types.ObjectId[];
  isDraft: boolean;
  isDeleted: boolean;
}

export type TicketMessageDocument = ITicketMessage & Document;

const ticketMessageSchema = new Schema<TicketMessageDocument>(
  {
    ...baseFields,

    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },

    messageType: {
      type: String,
      enum: ['CUSTOMER_MESSAGE', 'AGENT_REPLY', 'PRIVATE_NOTE', 'FORWARDED_MESSAGE', 'SYSTEM_MESSAGE'],
      required: true,
    },

    visibility: {
      type: String,
      enum: ['PUBLIC', 'INTERNAL'],
      required: true,
    },

    channel: {
      type: String,
      enum: ['PORTAL', 'EMAIL', 'PHONE', 'CHAT', 'API', 'SYSTEM'],
    },

    senderUserId:     { type: Schema.Types.ObjectId, ref: 'User' },
    senderCustomerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    senderEmail: String,

    recipientEmails: [String],
    ccEmails:        [String],
    bccEmails:       [String],

    subject:  String,
    bodyText: String,
    bodyHtml: String,

    attachmentIds: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],

    isDraft: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

ticketMessageSchema.index({ tenantId: 1, ticketId: 1, createdAt: 1 });
ticketMessageSchema.index({ tenantId: 1, ticketId: 1, visibility: 1 });

export const TicketMessageModel = model<TicketMessageDocument>('TicketMessage', ticketMessageSchema);
