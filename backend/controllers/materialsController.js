import mongoose from 'mongoose';
import StudyMaterial from '../models/StudyMaterial.js';
import StudySet from '../models/StudySet.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { maxFileBytes } from '../services/generator.js';

// GET all study materials for current user
export const listMaterials = async (req, res) => {
  if (isDbReady()) {
    const list = await StudyMaterial.find({ user: req.userId }).sort({ createdAt: -1 }).select('-content').lean();
    return res.json(list);
  }
  const list = [];
  for (const item of memoryStore.materials.values()) {
    if (item.userId === req.userId) {
      const { content, ...rest } = item;
      list.push(rest);
    }
  }
  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
};

// POST new study material
export const createMaterial = async (req, res) => {
  const filename = String(req.body?.filename || '').trim();
  const content = String(req.body?.content || '');
  if (!filename || filename.length > 240)
    return res.status(400).json({ error: 'Provide a filename up to 240 characters.' });
  if (Buffer.byteLength(content, 'utf8') > maxFileBytes * 1.4)
    return res.status(413).json({ error: 'Files must be smaller than 8 MB.' });

  const source = ['upload', 'notes'].includes(req.body?.source) ? req.body.source : 'upload';
  const mimeType = String(req.body?.mimeType || 'text/plain').slice(0, 140);
  const studySetId = String(req.body?.studySetId || '').slice(0, 80);

  if (isDbReady()) {
    if (
      studySetId &&
      (!mongoose.isValidObjectId(studySetId) || !(await StudySet.exists({ _id: studySetId, user: req.userId })))
    ) {
      return res.status(404).json({ error: 'Study set not found.' });
    }
    const item = await StudyMaterial.create({ user: req.userId, studySetId, filename, content, mimeType, source });
    return res.status(201).json({
      id: item.id,
      _id: item.id,
      studySetId: item.studySetId,
      filename: item.filename,
      mimeType: item.mimeType,
      source: item.source,
      createdAt: item.createdAt
    });
  }

  const id = String(++memoryStore.idCounter);
  if (studySetId) {
    const set = memoryStore.studySets.get(studySetId);
    if (!set || set.userId !== req.userId) return res.status(404).json({ error: 'Study set not found.' });
  }
  const item = {
    id,
    _id: id,
    userId: req.userId,
    studySetId,
    filename,
    content,
    mimeType,
    source,
    createdAt: new Date()
  };
  memoryStore.materials.set(id, item);
  res.status(201).json({ id, _id: id, studySetId, filename, mimeType, source, createdAt: item.createdAt });
};

// GET material content by id
export const getMaterial = async (req, res) => {
  if (isDbReady()) {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Material not found.' });
    const item = await StudyMaterial.findOne({ _id: req.params.id, user: req.userId });
    if (!item) return res.status(404).json({ error: 'Material not found.' });
    return res.json({
      id: item.id,
      _id: item.id,
      studySetId: item.studySetId,
      filename: item.filename,
      mimeType: item.mimeType,
      content: item.content,
      source: item.source,
      createdAt: item.createdAt
    });
  }
  const item = memoryStore.materials.get(req.params.id);
  if (!item || item.userId !== req.userId) return res.status(404).json({ error: 'Material not found.' });
  res.json({
    id: item.id,
    _id: item.id,
    studySetId: item.studySetId,
    filename: item.filename,
    mimeType: item.mimeType,
    content: item.content,
    source: item.source,
    createdAt: item.createdAt
  });
};

// DELETE material
export const deleteMaterial = async (req, res) => {
  if (isDbReady()) {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Material not found.' });
    const result = await StudyMaterial.deleteOne({ _id: req.params.id, user: req.userId });
    if (!result.deletedCount) return res.status(404).json({ error: 'Material not found.' });
    return res.json({ ok: true });
  }
  const item = memoryStore.materials.get(req.params.id);
  if (!item || item.userId !== req.userId) return res.status(404).json({ error: 'Material not found.' });
  memoryStore.materials.delete(req.params.id);
  res.json({ ok: true });
};

// PATCH material (rename or move to another study set)
export const updateMaterial = async (req, res) => {
  const updates = {};
  if (req.body?.filename !== undefined) {
    const filename = String(req.body.filename || '').trim();
    if (!filename || filename.length > 240)
      return res.status(400).json({ error: 'Provide a filename up to 240 characters.' });
    updates.filename = filename;
  }
  if (req.body?.studySetId !== undefined) updates.studySetId = String(req.body.studySetId || '').slice(0, 80);
  if (!Object.keys(updates).length) return res.status(400).json({ error: 'Choose a filename or study set to update.' });

  if (isDbReady()) {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Material not found.' });
    if (
      updates.studySetId &&
      (!mongoose.isValidObjectId(updates.studySetId) ||
        !(await StudySet.exists({ _id: updates.studySetId, user: req.userId })))
    ) {
      return res.status(404).json({ error: 'Study set not found.' });
    }
    const item = await StudyMaterial.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-content');
    if (!item) return res.status(404).json({ error: 'Material not found.' });
    return res.json({
      id: item.id,
      _id: item.id,
      studySetId: item.studySetId,
      filename: item.filename,
      mimeType: item.mimeType,
      source: item.source,
      createdAt: item.createdAt
    });
  }
  const item = memoryStore.materials.get(req.params.id);
  if (!item || item.userId !== req.userId) return res.status(404).json({ error: 'Material not found.' });
  if (updates.studySetId) {
    const set = memoryStore.studySets.get(updates.studySetId);
    if (!set || set.userId !== req.userId) return res.status(404).json({ error: 'Study set not found.' });
  }
  Object.assign(item, updates);
  res.json({
    id: item.id,
    _id: item.id,
    studySetId: item.studySetId,
    filename: item.filename,
    mimeType: item.mimeType,
    source: item.source,
    createdAt: item.createdAt
  });
};
