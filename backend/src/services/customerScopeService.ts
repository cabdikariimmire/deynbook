import mongoose, { FilterQuery } from 'mongoose';
import { Customer, ICustomer } from '../models/index.js';
import { AuthUserContext } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';

/**
 * Returns a MongoDB filter scoping Customers to the user's business AND employee permissions.
 */
export function buildCustomerScopeFilter(user: AuthUserContext): FilterQuery<ICustomer> {
  const filter: FilterQuery<ICustomer> = { businessId: user.businessId };
  if (user.role === 'EMPLOYEE' && user.customerAccessMode === 'ASSIGNED') {
    filter.$or = [
      { _id: { $in: user.permittedCustomerIds } },
      { createdBy: user.userId },
    ];
  }
  return filter;
}

/**
 * Returns the list of permitted customer IDs if user is an ASSIGNED employee; null if unrestricted within business.
 */
export async function getPermittedCustomerIds(
  user: AuthUserContext
): Promise<mongoose.Types.ObjectId[] | null> {
  if (user.role !== 'EMPLOYEE' || user.customerAccessMode !== 'ASSIGNED') {
    return null;
  }
  const docs = await Customer.find(buildCustomerScopeFilter(user)).select('_id').lean();
  return docs.map((d) => d._id);
}

/**
 * Verifies a customer belongs to user's business (404 if cross-business) and is permitted for the user's role (403 if restricted).
 */
export function assertCustomerAccessible(
  user: AuthUserContext,
  customer: Pick<ICustomer, '_id' | 'businessId' | 'createdBy'> | null
): asserts customer is Pick<ICustomer, '_id' | 'businessId' | 'createdBy'> {
  if (!customer || !customer.businessId.equals(user.businessId)) {
    throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
  }
  if (user.role === 'EMPLOYEE' && user.customerAccessMode === 'ASSIGNED') {
    const allowed =
      customer.createdBy.equals(user.userId) ||
      user.permittedCustomerIds.some((id) => id.equals(customer._id));
    if (!allowed) {
      throw new AppError(403, 'CUSTOMER_ACCESS_DENIED', 'You do not have access to this customer.');
    }
  }
}
