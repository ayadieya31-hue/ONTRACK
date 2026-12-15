import mongoose from 'mongoose';
import User from '../models/User.js';
import StudySet from '../models/StudySet.js';
import StudyMaterial from '../models/StudyMaterial.js';
import StudyActivity from '../models/StudyActivity.js';
import CalendarEvent from '../models/CalendarEvent.js';
import SupportTicket from '../models/SupportTicket.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { modelIsConfigured } from '../services/ai.js';

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getOverview = async (_req, res) => {
  try {
    if (isDbReady()) {
      const [totalUsers, admins, inactiveUsers, premiumUsers, maxUsers, studySets, materials, recentActivity] =
        await Promise.all([
          User.countDocuments(),
          User.countDocuments({ role: 'admin' }),
          User.countDocuments({ isActive: false }),
          User.countDocuments({ role: { $ne: 'admin' }, plan: 'premium' }),
          User.countDocuments({ role: { $ne: 'admin' }, plan: 'max' }),
          StudySet.countDocuments({ deletedAt: null }),
          StudyMaterial.countDocuments(),
          StudyActivity.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } })
        ]);
      return res.json({
        users: {
          total: totalUsers,
          students: totalUsers - admins,
          admins,
          active: totalUsers - inactiveUsers,
          inactive: inactiveUsers,
          premium: premiumUsers,
          max: maxUsers,
          paid: premiumUsers + maxUsers
        },
        content: { studySets, materials },
        recentActivity,
        services: { database: 'connected', ai: modelIsConfigured() ? 'configured' : 'offline fallback' }
      });
    }
    const users = [...memoryStore.users.values()];
    const admins = users.filter(user => user.role === 'admin').length;
    const inactive = users.filter(user => user.isActive === false).length;
    const premium = users.filter(user => user.role !== 'admin' && user.plan === 'premium').length;
    const max = users.filter(user => user.role !== 'admin' && user.plan === 'max').length;
    const recentActivity = memoryStore.activities.filter(
      item => new Date(item.createdAt || 0) >= new Date(Date.now() - 30 * 86400000)
    ).length;
    return res.json({
      users: {
        total: users.length,
        students: users.length - admins,
        admins,
        active: users.length - inactive,
        inactive,
        premium,
        max,
        paid: premium + max
      },
      content: {
        studySets: [...memoryStore.studySets.values()].filter(s => !s.deletedAt).length,
        materials: memoryStore.materials.size
      },
      recentActivity,
      services: { database: 'memory mode', ai: modelIsConfigured() ? 'configured' : 'offline fallback' }
    });
  } catch (error) {
    console.error('Admin overview failed:', error.message);
    return res.status(500).json({ error: 'Could not load the administration overview.' });
  }
};

export const getSystemStatus = async (_req, res) => {
  try {
    let database = { status: 'memory mode', detail: 'In-memory fallback store active', latencyMs: null };
    if (isDbReady()) {
      const start = Date.now();
      await mongoose.connection.db.admin().ping();
      database = {
        status: 'connected',
        detail: `MongoDB (${mongoose.connection.name || 'ontrack'})`,
        latencyMs: Date.now() - start
      };
    }

    let ai = {
      status: modelIsConfigured() ? 'configured' : 'offline fallback',
      detail: process.env.OPENROUTER_API_KEY
        ? `OpenRouter (${process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini'})`
        : process.env.OLLAMA_BASE_URL
          ? `Ollama (${process.env.OLLAMA_MODEL || 'qwen2.5:3b'})`
          : process.env.OPENAI_API_KEY
            ? `OpenAI (${process.env.AI_MODEL || 'gpt-4o-mini'})`
            : 'Offline heuristic study generator',
      reachable: false
    };

    if (process.env.OPENROUTER_API_KEY) {
      try {
        const probe = await fetch('https://openrouter.ai/api/v1/auth/key', {
          headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
          signal: AbortSignal.timeout(4000)
        });
        ai.reachable = probe.ok;
        ai.status = probe.ok ? 'healthy' : `warning (${probe.status})`;
      } catch {
        ai.status = 'configured (probe timed out)';
      }
    } else if (process.env.OLLAMA_BASE_URL) {
      try {
        const probe = await fetch(`${process.env.OLLAMA_BASE_URL.replace(/\/$/, '')}/api/tags`, {
          signal: AbortSignal.timeout(2500)
        });
        ai.reachable = probe.ok;
        ai.status = probe.ok ? 'healthy' : 'configured (unreachable)';
      } catch {
        ai.status = 'configured (offline)';
      }
    }

    const counts = isDbReady()
      ? await Promise.all([
          User.countDocuments(),
          StudySet.countDocuments({ deletedAt: null }),
          StudySet.countDocuments({ deletedAt: { $ne: null } }),
          StudyMaterial.countDocuments(),
          CalendarEvent.countDocuments(),
          SupportTicket.countDocuments()
        ])
      : [
          memoryStore.users.size,
          [...memoryStore.studySets.values()].filter(s => !s.deletedAt).length,
          [...memoryStore.studySets.values()].filter(s => Boolean(s.deletedAt)).length,
          memoryStore.materials.size,
          memoryStore.calendarEvents.size,
          (memoryStore.supportTickets || []).length
        ];

    return res.json({
      database,
      ai,
      integrations: {
        googleOAuth: process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? 'configured' : 'not configured',
        emailDelivery: process.env.RESEND_API_KEY ? 'configured' : 'console fallback',
        videoRenderer: process.env.FAL_KEY
          ? `configured (${process.env.FAL_VIDEO_MODEL || 'fal-ai/wan/v2.7/text-to-video'}) + storyboard fallback`
          : 'interactive storyboard mode'
      },
      runtime: {
        nodeVersion: process.version,
        uptimeSeconds: Math.round(process.uptime()),
        environment: process.env.NODE_ENV || 'development'
      },
      collections: {
        users: counts[0],
        activeStudySets: counts[1],
        trashedStudySets: counts[2],
        materials: counts[3],
        calendarEvents: counts[4],
        supportTickets: counts[5]
      }
    });
  } catch (error) {
    console.error('Admin system check failed:', error.message);
    return res.status(500).json({ error: 'Could not run system diagnostics.' });
  }
};

export const listSupportTickets = async (_req, res) => {
  try {
    if (isDbReady()) {
      const tickets = await SupportTicket.find().sort({ createdAt: -1 }).limit(50).lean();
      return res.json({ tickets });
    }
    const tickets = [...(memoryStore.supportTickets || [])]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 50);
    return res.json({ tickets });
  } catch (error) {
    return res.status(500).json({ error: 'Could not load support tickets.' });
  }
};

export const listUsers = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(10, Number.parseInt(req.query.limit, 10) || 25));
  const search = String(req.query.search || '')
    .trim()
    .slice(0, 120);
  const role = ['student', 'admin'].includes(req.query.role) ? req.query.role : '';
  const plan = ['free', 'premium', 'max'].includes(req.query.plan) ? req.query.plan : '';
  const status = ['active', 'inactive'].includes(req.query.status) ? req.query.status : '';
  try {
    if (isDbReady()) {
      const query = {};
      if (role === 'student') query.role = { $in: ['student', null] };
      else if (role) query.role = role;
      if (plan === 'free') query.plan = { $in: ['free', null] };
      else if (plan) query.plan = plan;
      if (status === 'active') query.isActive = { $ne: false };
      if (status === 'inactive') query.isActive = false;
      if (search)
        query.$or = [{ name: new RegExp(escapeRegex(search), 'i') }, { email: new RegExp(escapeRegex(search), 'i') }];
      const [users, total] = await Promise.all([
        User.find(query)
          .select('name email role plan billingCycle isActive createdAt')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        User.countDocuments(query)
      ]);
      return res.json({
        users: users.map(user => ({
          ...user,
          role: user.role || 'student',
          plan: user.role === 'admin' ? 'max' : user.plan || 'free',
          billingCycle: user.billingCycle || 'yearly',
          isActive: user.isActive !== false
        })),
        total,
        page,
        limit
      });
    }
    const matches = [...memoryStore.users.values()]
      .filter(user => {
        const normalizedRole = user.role || 'student';
        const normalizedPlan = normalizedRole === 'admin' ? 'max' : user.plan || 'free';
        return (
          (!role || normalizedRole === role) &&
          (!plan || normalizedPlan === plan) &&
          (!status || (status === 'inactive') === (user.isActive === false)) &&
          (!search || `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase()))
        );
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    const users = matches
      .slice((page - 1) * limit, page * limit)
      .map(({ id, _id, name, email, role: userRole, plan: userPlan, billingCycle, isActive, createdAt }) => ({
        id: _id || id,
        name,
        email,
        role: userRole || 'student',
        plan: userRole === 'admin' ? 'max' : userPlan || 'free',
        billingCycle: billingCycle || 'yearly',
        isActive: isActive !== false,
        createdAt
      }));
    return res.json({ users, total: matches.length, page, limit });
  } catch (error) {
    console.error('Admin user list failed:', error.message);
    return res.status(500).json({ error: 'Could not load user accounts.' });
  }
};

export const updateUserAccount = async (req, res) => {
  const { role, plan, isActive } = req.body || {};
  if (role === undefined && plan === undefined && isActive === undefined)
    return res.status(400).json({ error: 'Choose an account role, plan, or status to update.' });
  if (role !== undefined && !['student', 'admin'].includes(role))
    return res.status(400).json({ error: 'Role must be student or admin.' });
  if (plan !== undefined && !['free', 'premium', 'max'].includes(plan))
    return res.status(400).json({ error: 'Plan must be free, premium, or max.' });
  if (isActive !== undefined && typeof isActive !== 'boolean')
    return res.status(400).json({ error: 'Account status must be active or inactive.' });
  const targetId = String(req.params.id || '');
  if (targetId === String(req.userId) && (role === 'student' || isActive === false)) {
    return res
      .status(400)
      .json({ error: 'You cannot remove your own administrator access or disable your own account.' });
  }

  try {
    let target;
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(targetId)) return res.status(404).json({ error: 'Account not found.' });
      target = await User.findById(targetId);
    } else target = memoryStore.users.get(targetId);
    if (!target) return res.status(404).json({ error: 'Account not found.' });

    const nextRole = role ?? target.role ?? 'student';
    const nextPlan = nextRole === 'admin' ? 'max' : (plan ?? target.plan ?? 'free');
    const nextActive = isActive ?? target.isActive !== false;
    const wouldRemoveActiveAdmin =
      target.role === 'admin' && target.isActive !== false && (nextRole !== 'admin' || !nextActive);
    if (wouldRemoveActiveAdmin) {
      const activeAdminCount = isDbReady()
        ? await User.countDocuments({ role: 'admin', isActive: { $ne: false } })
        : [...memoryStore.users.values()].filter(user => user.role === 'admin' && user.isActive !== false).length;
      if (activeAdminCount <= 1)
        return res.status(400).json({ error: 'Keep at least one active administrator account.' });
    }

    const sessionChanged = nextRole !== (target.role || 'student') || nextActive !== (target.isActive !== false);
    target.role = nextRole;
    if (plan !== undefined || nextRole !== 'admin') {
      target.plan = nextPlan;
      if (plan !== undefined) target.planUpdatedAt = new Date();
    }
    target.isActive = nextActive;
    if (sessionChanged) target.sessionVersion = (target.sessionVersion || 0) + 1;
    if (isDbReady()) await target.save();
    else memoryStore.users.set(target._id || target.id, target);
    return res.json({
      user: {
        id: target._id?.toString() || target.id,
        name: target.name,
        email: target.email,
        role: target.role,
        plan: target.role === 'admin' ? 'max' : target.plan || 'free',
        billingCycle: target.billingCycle || 'yearly',
        isActive: target.isActive,
        createdAt: target.createdAt
      }
    });
  } catch (error) {
    console.error('Admin account update failed:', error.message);
    return res.status(500).json({ error: 'Could not update this account.' });
  }
};
