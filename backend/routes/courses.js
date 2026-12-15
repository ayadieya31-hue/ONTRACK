import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { createCourse, deleteCourse, listCourses, updateCourse } from '../controllers/coursesController.js';

// Mounted at /api/courses
const router = Router();

router.use(requireUser);

router.get('/', listCourses);
router.post('/', createCourse);
router.put('/:id', updateCourse);
router.delete('/:id', deleteCourse);

export default router;
