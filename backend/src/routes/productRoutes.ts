import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Product } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from '../services/activityService.js';

const router = Router();
router.use(authenticate);

const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(140),
  unit: z.string().trim().max(40).optional().default('pcs'),
  defaultPriceMinor: z.number().int().min(0).optional().default(0),
  category: z.string().trim().max(80).optional().default('General'),
  notes: z.string().trim().max(500).optional().default(''),
});

const updateProductSchema = createProductSchema.partial().extend({
  isActive: z.boolean().optional(),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search ?? '').trim();
    const filter: Record<string, any> = {
      businessId: req.user!.businessId,
      isActive: true,
    };
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { category: rx }, { unit: rx }];
    }

    const docs = await Product.find(filter).sort({ name: 1 }).limit(300).lean();
    return sendSuccess(
      res,
      docs.map((p) => ({
        id: p._id.toString(),
        name: p.name,
        unit: p.unit,
        defaultPriceMinor: p.defaultPriceMinor,
        category: p.category,
        notes: p.notes ?? '',
        isActive: p.isActive,
        createdAt: p.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  validateBody(createProductSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const product = await Product.create({
        businessId: req.user!.businessId,
        name: req.body.name,
        unit: req.body.unit,
        defaultPriceMinor: req.body.defaultPriceMinor,
        category: req.body.category,
        notes: req.body.notes,
        isActive: true,
        createdBy: req.user!.userId,
      });

      await logActivity({
        user: req.user!,
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: product._id,
        description: `Added product "${product.name}" (${product.unit}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(
        res,
        {
          id: product._id.toString(),
          name: product.name,
          unit: product.unit,
          defaultPriceMinor: product.defaultPriceMinor,
          category: product.category,
          notes: product.notes ?? '',
          isActive: product.isActive,
          createdAt: product.createdAt,
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  validateBody(updateProductSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const product = await Product.findOne({
        _id: req.params.id,
        businessId: req.user!.businessId,
      });
      if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

      if (req.body.name !== undefined) product.name = req.body.name;
      if (req.body.unit !== undefined) product.unit = req.body.unit;
      if (req.body.defaultPriceMinor !== undefined) {
        product.defaultPriceMinor = req.body.defaultPriceMinor;
      }
      if (req.body.category !== undefined) product.category = req.body.category;
      if (req.body.notes !== undefined) product.notes = req.body.notes;
      if (req.body.isActive !== undefined) product.isActive = req.body.isActive;

      await product.save();
      return sendSuccess(res, {
        id: product._id.toString(),
        name: product.name,
        unit: product.unit,
        defaultPriceMinor: product.defaultPriceMinor,
        category: product.category,
        notes: product.notes ?? '',
        isActive: product.isActive,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      businessId: req.user!.businessId,
    });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    product.isActive = false;
    await product.save();
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
