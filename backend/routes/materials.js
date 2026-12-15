import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  listMaterials,
  createMaterial,
  getMaterial,
  deleteMaterial,
  updateMaterial
} from '../controllers/materialsController.js';

const router = Router();

router.get('/', requireUser, listMaterials);
router.post('/', requireUser, createMaterial);
router.get('/:id', requireUser, getMaterial);
router.patch('/:id', requireUser, updateMaterial);
router.delete('/:id', requireUser, deleteMaterial);

export default router;
