import { Package } from '../models/Package.js';
import { recordActivity } from '../services/activityLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createPackage = asyncHandler(async (req, res) => {
  const { name, description, deliverables, isActive } = req.body;

  const pkg = await Package.create({
    name,
    description,
    deliverables,
    isActive,
  });

  await recordActivity({
    actorId: req.user._id,
    action: 'PACKAGE_CREATED',
    newValue: { name: pkg.name, deliverables: pkg.deliverables },
    description: `Created package template "${pkg.name}"`,
  });

  res.status(201).json({
    success: true,
    data: pkg,
  });
});

export const listPackages = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active === 'true') filter.isActive = true;
  if (req.query.active === 'false') filter.isActive = false;

  const packages = await Package.find(filter).sort({ createdAt: -1 }).lean();

  res.status(200).json({
    success: true,
    data: packages,
  });
});

export const updatePackage = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.id);
  if (!pkg) {
    throw new ApiError(404, 'Package not found');
  }

  const oldValue = {
    name: pkg.name,
    description: pkg.description,
    deliverables: pkg.deliverables,
    isActive: pkg.isActive,
  };

  if (req.body.name !== undefined) pkg.name = req.body.name;
  if (req.body.description !== undefined) pkg.description = req.body.description;
  if (req.body.deliverables !== undefined) pkg.deliverables = req.body.deliverables;
  if (req.body.isActive !== undefined) pkg.isActive = req.body.isActive;

  await pkg.save();

  await recordActivity({
    actorId: req.user._id,
    action: 'PACKAGE_UPDATED',
    oldValue,
    newValue: {
      name: pkg.name,
      description: pkg.description,
      deliverables: pkg.deliverables,
      isActive: pkg.isActive,
    },
    description: `Updated package template "${pkg.name}" (existing monthly snapshots unchanged)`,
  });

  res.status(200).json({
    success: true,
    data: pkg,
  });
});

export const deactivatePackage = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.id);
  if (!pkg) {
    throw new ApiError(404, 'Package not found');
  }

  pkg.isActive = false;
  await pkg.save();

  await recordActivity({
    actorId: req.user._id,
    action: 'PACKAGE_DEACTIVATED',
    oldValue: { isActive: true },
    newValue: { isActive: false },
    description: `Deactivated package template "${pkg.name}"`,
  });

  res.status(200).json({
    success: true,
    data: pkg,
    message: 'Package deactivated',
  });
});
