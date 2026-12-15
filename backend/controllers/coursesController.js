import mongoose from 'mongoose';
import Course from '../models/Course.js';
import StudySet from '../models/StudySet.js';
import { isDbReady, memoryStore } from '../config/db.js';

// GET all courses
export const listCourses = async (req, res) => {
  try {
    const sets = isDbReady()
      ? await StudySet.find({ user: req.userId, deletedAt: null }).select('course').lean()
      : [...memoryStore.studySets.values()].filter(set => set.userId === req.userId && !set.deletedAt);
    const counts = new Map();
    for (const set of sets) {
      const name = String(set.course || 'General').trim();
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    const savedCourses = isDbReady()
      ? await Course.find({ user: req.userId }).lean()
      : [...memoryStore.courses.values()].filter(course => course.userId === req.userId);
    const byName = new Map(
      savedCourses.map(course => [
        String(course.name).toLocaleLowerCase(),
        {
          id: String(course._id || course.id),
          name: course.name,
          code: course.code || '',
          color: course.color || 'lavender',
          setsCount: 0
        }
      ])
    );
    for (const [name, setsCount] of counts) {
      const key = name.toLocaleLowerCase();
      const course = byName.get(key) || { id: name, name, code: '', color: 'lavender', setsCount: 0 };
      course.setsCount = setsCount;
      byName.set(key, course);
    }
    res.json([...byName.values()].sort((a, b) => a.name.localeCompare(b.name)));
  } catch (error) {
    res.status(500).json({ error: 'Could not load courses.' });
  }
};

// CREATE course
export const createCourse = async (req, res) => {
  const name = String(req.body?.name || '')
    .trim()
    .slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Enter a name for this group.' });
  try {
    if (isDbReady()) {
      const existing = await Course.findOne({ user: req.userId, name });
      if (existing) return res.status(409).json({ error: 'A group with that name already exists.' });
      const course = await Course.create({ user: req.userId, name, color: String(req.body?.color || 'lavender') });
      return res.status(201).json({ id: course.id, name: course.name, setsCount: 0 });
    }
    const duplicate = [...memoryStore.courses.values()].some(
      course => course.userId === req.userId && course.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) return res.status(409).json({ error: 'A group with that name already exists.' });
    const id = String(++memoryStore.idCounter);
    const course = {
      id,
      _id: id,
      userId: req.userId,
      name,
      color: String(req.body?.color || 'lavender'),
      createdAt: new Date()
    };
    memoryStore.courses.set(id, course);
    return res.status(201).json({ id, name, setsCount: 0 });
  } catch (error) {
    res.status(500).json({ error: 'Could not create this group.' });
  }
};

// UPDATE course (rename, code or colour)
export const updateCourse = async (req, res) => {
  const updates = {};
  if (req.body?.name !== undefined) {
    const name = String(req.body.name || '')
      .trim()
      .slice(0, 80);
    if (!name) return res.status(400).json({ error: 'Enter a name for this group.' });
    updates.name = name;
  }
  if (req.body?.code !== undefined)
    updates.code = String(req.body.code || '')
      .trim()
      .slice(0, 30);
  if (req.body?.color !== undefined) updates.color = String(req.body.color || 'lavender').slice(0, 24);
  if (!Object.keys(updates).length) return res.status(400).json({ error: 'Choose a name, code, or colour to update.' });

  if (isDbReady()) {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Group not found.' });
    if (updates.name && (await Course.exists({ user: req.userId, name: updates.name, _id: { $ne: req.params.id } }))) {
      return res.status(409).json({ error: 'A group with that name already exists.' });
    }
    const course = await Course.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    if (!course) return res.status(404).json({ error: 'Group not found.' });
    return res.json({
      id: String(course._id),
      name: course.name,
      code: course.code || '',
      color: course.color || 'lavender'
    });
  }
  const course = memoryStore.courses.get(req.params.id);
  if (!course || course.userId !== req.userId) return res.status(404).json({ error: 'Group not found.' });
  const duplicate =
    updates.name &&
    [...memoryStore.courses.values()].some(
      item =>
        item.userId === req.userId && item.id !== course.id && item.name.toLowerCase() === updates.name.toLowerCase()
    );
  if (duplicate) return res.status(409).json({ error: 'A group with that name already exists.' });
  Object.assign(course, updates);
  res.json({ id: course.id, name: course.name, code: course.code || '', color: course.color || 'lavender' });
};

// DELETE course (study sets keep their course label)
export const deleteCourse = async (req, res) => {
  if (isDbReady()) {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Group not found.' });
    const result = await Course.deleteOne({ _id: req.params.id, user: req.userId });
    if (!result.deletedCount) return res.status(404).json({ error: 'Group not found.' });
    return res.status(204).end();
  }
  const course = memoryStore.courses.get(req.params.id);
  if (!course || course.userId !== req.userId) return res.status(404).json({ error: 'Group not found.' });
  memoryStore.courses.delete(req.params.id);
  res.status(204).end();
};
