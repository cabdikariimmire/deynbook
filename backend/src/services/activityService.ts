import mongoose, { ClientSession } from 'mongoose';
import { ActivityLog } from '../models/index.js';
import { AuthUserContext } from '../middleware/auth.js';

export interface LogActivityInput {
  user: Pick<AuthUserContext, 'userId' | 'businessId' | 'fullName' | 'role'>;
  action: string;
  entityType: string;
  entityId?: mongoose.Types.ObjectId;
  entityCode?: string;
  description: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  session?: ClientSession;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  const payload = {
    businessId: input.user.businessId,
    actorId: input.user.userId,
    actorName: input.user.fullName,
    actorRole: input.user.role,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    entityCode: input.entityCode,
    description: input.description,
    metadata: input.metadata,
    ipAddress: input.ipAddress,
  };

  if (input.session) {
    await ActivityLog.create([payload], { session: input.session });
  } else {
    await ActivityLog.create(payload);
  }
}
