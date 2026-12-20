import { rawSiteSetting } from '../modules/site/service';
import { Hono } from 'hono';
import type { Env, SessionUser } from '../env';
import { requireUser } from '../modules/identity/session';
import { requireRole, ROLE_RANK } from '../modules/access/service';
import { badRequest, forbidden, notFound } from '../core/errors';
import { createId, nowIso } from '../core/utils';
import { insertAudit } from '../modules/moderation/audit';
import bcrypt from 'bcryptjs';
import {
  avatarDataUrlSchema,
  nicknameSchema,
  passwordSchema,
  realNameSchema,
  studentNumberSchema
} from '../core/validation';

type InvitationRole = 'member' | 'moderator' | 'admin';
type AccountType = 'student' | 'teacher';

interface InvitationRow {
  id: string;
  code: string;
  role: InvitationRole;
  account_type: AccountType;
  created_by: string | null;
  used_by: string | null;
  expires_at: string | null;
  revoked_at?: string | null;
  created_at: string;
}

const INVITATION_ROLES: InvitationRole[] = ['member', 'moderator', 'admin'];

function invitationRole(value: unknown): InvitationRole {
  const role = String(value ?? 'member') as InvitationRole;
  if (!INVITATION_ROLES.includes(role)) throw badRequest('邀请码角色无效');
  return role;
}

function assertCanIssue(actor: SessionUser, role: InvitationRole): void {
  if (ROLE_RANK[role] >= ROLE_RANK[actor.role]) {
    throw forbidden('不能生成同级或更高权限的邀请码');
  }
}

function assertCanApprove(actor: SessionUser, role: InvitationRole): void {
  if (ROLE_RANK[role] >= ROLE_RANK[actor.role]) {
    throw forbidden('不能激活同级或更高权限的账号');
  }
}

// Only active students with a recorded school number can vouch for peers.
const eligibleSponsor = `EXISTS (
  SELECT 1 FROM users sponsor WHERE sponsor.id = invitations.created_by
    AND sponsor.status = 'active' AND sponsor.is_teacher = 0 AND sponsor.student_number IS NOT NULL
)`;
const usable = `used_by IS NULL AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)
  AND (is_peer = 0 OR (role = 'member' AND account_type = 'student' AND ${eligibleSponsor}))`;

async function requireRegistration(env: Env) {
  if (!/^(1|true|yes|on)$/i.test(await rawSiteSetting(env, 'registration_enabled'))) throw forbidden('目前暂停注册');
}

async function availableInvitation(env: Env, value: unknown) {
  const code = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[a-f0-9]{32}$/.test(code)) throw badRequest('邀请码无效');
  const invitation = await env.DB.prepare(
    `SELECT id, role, account_type, is_peer FROM invitations WHERE code = ? AND ${usable}`
  ).bind(code, nowIso()).first<Pick<InvitationRow, 'id' | 'role' | 'account_type'> & { is_peer: number }>();
  if (!invitation) throw badRequest('邀请码无效、已使用或已过期，请联系邀请人');
  return invitation;
}

export const invitationRoutes = new Hono<{ Bindings: Env }>();

invitationRoutes.get('/peer-invitations', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'member');
  const eligible = await c.env.DB.prepare(
    'SELECT 1 FROM users WHERE id = ? AND student_number IS NOT NULL AND is_teacher = 0'
  ).bind(actor.id).first();
  if (!eligible) return c.json({ eligible: false, items: [] });
  const rows = await c.env.DB.prepare(
    `SELECT id, code, expires_at FROM invitations WHERE created_by = ? AND is_peer = 1
      AND ${usable} ORDER BY created_at DESC`
  ).bind(actor.id, nowIso()).all();
  return c.json({ eligible: true, items: rows.results });
});

invitationRoutes.post('/peer-invitations', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'member');
  await requireRegistration(c.env);
  const id = createId();
  const code = crypto.randomUUID().replaceAll('-', '');
  const now = Date.now();
  const expires = new Date(now + 48 * 3600000).toISOString();
  const since = new Date(now - 24 * 3600000).toISOString();
  const created = await c.env.DB.prepare(
    `INSERT INTO invitations (id, code, role, account_type, created_by, expires_at, created_at, is_peer)
     SELECT ?, ?, 'member', 'student', u.id, ?, ?, 1 FROM users u
      WHERE u.id = ? AND u.status = 'active' AND u.is_teacher = 0 AND u.student_number IS NOT NULL
        AND (SELECT COUNT(*) FROM invitations WHERE created_by = u.id AND is_peer = 1
          AND created_at > ?) < 3`
  ).bind(id, code, expires, new Date(now).toISOString(), actor.id, since).run();
  if (!created.meta.changes) throw forbidden('仅已激活且有学号的学生可邀请，每 24 小时最多 3 次');
  await insertAudit(c.env, actor.id, 'invitation.create', 'invitation', id, '学生生成单次邀请链接', { peer: true });
  return c.json({ item: { id, code, expires_at: expires } }, 201);
});

invitationRoutes.post('/peer-invitations/:id/revoke', async c => {
  const actor = await requireUser(c);
  const id = c.req.param('id');
  const result = await c.env.DB.prepare(
    `UPDATE invitations SET revoked_at = ?, revoked_by = ? WHERE id = ? AND created_by = ?
       AND is_peer = 1 AND used_by IS NULL AND revoked_at IS NULL`
  ).bind(nowIso(), actor.id, id, actor.id).run();
  if (!result.meta.changes) throw notFound('邀请已使用或不可撤回');
  await insertAudit(c.env, actor.id, 'invitation.revoke', 'invitation', id, '邀请人撤回链接');
  return c.json({ success: true });
});

invitationRoutes.post('/invitations', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'admin');
  const body = await c.req.json().catch(() => ({}));
  const role = invitationRole(body?.role);
  const accountType = body?.account_type ?? 'student';
  if (accountType !== 'student' && accountType !== 'teacher') throw badRequest('邀请码身份类型无效');
  if (accountType === 'teacher' && role !== 'member') throw badRequest('教师邀请码只能授予成员权限');
  assertCanIssue(actor, role);
  const maxUses = body?.max_uses ?? 1;
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 500) throw badRequest('使用人数须为 1 至 500 的整数');
  const label = String(body?.label ?? '').trim();
  if (label.length > 40) throw badRequest('邀请备注最多 40 字');
  const ttlHours = Number(body?.ttl_hours ?? 168);
  if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > 24 * 30) throw badRequest('邀请有效期必须在 1 小时到 30 天之间');
  const code = crypto.randomUUID().replaceAll('-', '');
  const id = createId();
  const timestamp = nowIso();
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();
  await c.env.DB.prepare(
    'INSERT INTO invitations (id, code, role, account_type, created_by, used_by, expires_at, created_at, max_uses, label) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)'
  ).bind(id, code, role, accountType, actor.id, expiresAt, timestamp, maxUses, label).run();
  await insertAudit(c.env, actor.id, 'invitation.create', 'invitation', id, 'admin issued invitation', { ttl_hours: ttlHours, max_uses: maxUses, role, account_type: accountType });
  return c.json({ item: { id, code, role, account_type: accountType, expires_at: expiresAt, max_uses: maxUses, used_count: 0, label, used: false } }, 201);
});

invitationRoutes.get('/invitations', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'admin');
  const visibleRoles = INVITATION_ROLES.filter(role => ROLE_RANK[role] < ROLE_RANK[actor.role]);
  const placeholders = visibleRoles.map(() => '?').join(', ');
  const rows = await c.env.DB.prepare(
    `SELECT id, code, role, account_type, created_by, used_by, expires_at, revoked_by, revoked_at, created_at, max_uses, label,
            (SELECT COUNT(*) FROM invitation_uses WHERE invitation_id = invitations.id) AS used_count
       FROM invitations
      WHERE is_peer = 0 AND role IN (${placeholders})
      ORDER BY created_at DESC LIMIT 200`
  ).bind(...visibleRoles).all<InvitationRow>();
  return c.json({ items: rows.results ?? [] });
});

invitationRoutes.get('/invitations/:id/uses', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'admin');
  const id = c.req.param('id');
  const invitation = await c.env.DB.prepare('SELECT role FROM invitations WHERE id = ? AND is_peer = 0')
    .bind(id).first<{ role: InvitationRole }>();
  if (!invitation) throw notFound('邀请链接不存在');
  assertCanIssue(actor, invitation.role);
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.real_name, u.username, u.status, r.used_at
       FROM invitation_uses r JOIN users u ON u.id = r.user_id
      WHERE r.invitation_id = ? ORDER BY r.used_at DESC`
  ).bind(id).all();
  return c.json({ items: rows.results });
});

invitationRoutes.post('/invitations/check', async c => {
  const body = await c.req.json().catch(() => null);
  const invitation = await availableInvitation(c.env, body?.invitation_code);
  return c.json({ account_type: invitation.account_type, ...(invitation.is_peer && { peer: true }) });
});

invitationRoutes.post('/register', async c => {
  await requireRegistration(c.env);
  const body = await c.req.json().catch(() => null);
  const invitation = await availableInvitation(c.env, body?.invitation_code);
  const isTeacher = invitation.account_type === 'teacher';
  const password = passwordSchema.parse(body?.password);
  const realName = realNameSchema.parse(body?.real_name);
  const studentNumber = isTeacher ? null : studentNumberSchema.parse(body?.student_number);
  const nickname = nicknameSchema.parse(body?.nickname);
  const avatarDataUrl = avatarDataUrlSchema.nullish().parse(body?.avatar_data_url) ?? null;
  const enrollmentYear = studentNumber?.slice(0, 4) ?? '';
  if (studentNumber !== null) {
    const existing = await c.env.DB.prepare(
      'SELECT 1 FROM users WHERE student_number = ? OR username = ? LIMIT 1'
    ).bind(studentNumber, studentNumber).first();
    if (existing) throw badRequest('该学号已注册');
  }
  const id = createId();
  const username = `${isTeacher ? 'teacher' : 'wfla'}_${id.replaceAll('-', '').slice(0, 16)}`;
  const role = invitationRole(invitation.role);
  const passwordHash = await bcrypt.hash(password, 12);
  const timestamp = nowIso();
  const year = new Date().getUTCFullYear();
  const unusualYear = Number(enrollmentYear) < year - 12 || Number(enrollmentYear) > year;
  const recent = new Date(Date.now() - 24 * 3600000).toISOString();
  // Decide and consume within one transaction. New peer accounts cannot
  // immediately form a chain of automatically approved registrations.
  // A code consumed, revoked, or expired since validation creates no user or profile.
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE invitations SET review_reason = CASE
        WHEN ? THEN '入学年份超出常规范围'
        WHEN ? THEN '姓名过短'
        WHEN EXISTS (SELECT 1 FROM users WHERE real_name = ? COLLATE NOCASE) THEN '已有同名账号'
        WHEN EXISTS (SELECT 1 FROM invitations parent JOIN users u ON u.id = parent.used_by
          WHERE parent.used_by = invitations.created_by AND parent.is_peer = 1 AND u.created_at > ?)
          THEN '新账号连续邀请'
        ELSE NULL END
       WHERE id = ? AND is_peer = 1 AND ${usable}`
    ).bind(Number(unusualYear), Number([...realName].length < 2), realName, recent, invitation.id, timestamp),
    c.env.DB.prepare(
      `INSERT INTO users
         (id, username, password_hash, real_name, enrollment_year, role, status, created_at, updated_at, student_number, is_teacher)
       SELECT ?, ?, ?, ?, ?, role,
         CASE WHEN is_peer = 1 AND review_reason IS NULL THEN 'active' ELSE 'pending' END,
         ?, ?, ?, ? FROM invitations
        WHERE id = ? AND ${usable}
          AND NOT EXISTS (SELECT 1 FROM users WHERE student_number = ? OR username = ?)`
    ).bind(id, username, passwordHash, realName, enrollmentYear, timestamp, timestamp, studentNumber,
      isTeacher ? 1 : 0, invitation.id, timestamp, studentNumber, studentNumber),
    c.env.DB.prepare(
      `INSERT INTO user_profiles (user_id, nickname, avatar_data_url, updated_at)
       SELECT id, ?, ?, ? FROM users WHERE id = ?`
    ).bind(nickname, avatarDataUrl, timestamp, id),
    c.env.DB.prepare(
      'INSERT INTO invitation_uses (invitation_id, user_id, used_at) SELECT ?, id, ? FROM users WHERE id = ?'
    ).bind(invitation.id, timestamp, id),
    c.env.DB.prepare(
      `UPDATE invitations SET used_by = ? WHERE id = ?
         AND EXISTS (SELECT 1 FROM invitation_uses WHERE invitation_id = ? AND user_id = ?)
         AND (SELECT COUNT(*) FROM invitation_uses WHERE invitation_id = ?) >= max_uses`
    ).bind(id, invitation.id, invitation.id, id, invitation.id)
  ]);
  const claimed = await c.env.DB.prepare(
    'SELECT u.status, i.created_by FROM invitations i JOIN invitation_uses r ON r.invitation_id = i.id JOIN users u ON u.id = r.user_id WHERE i.id = ? AND u.id = ?'
  ).bind(invitation.id, id).first<{ status: string; created_by: string | null }>();
  if (!claimed) throw badRequest('邀请已失效、名额已满或学号已注册，请核对后再试');
  await insertAudit(c.env, null, 'invitation.register', 'user', id,
    claimed.status === 'active' ? '同学邀请自动激活' : '邀请注册待审核', {
      invitation_id: invitation.id, invited_by: claimed.created_by, proposed_role: role,
      account_type: invitation.account_type, peer: Boolean(invitation.is_peer), status: claimed.status
    });
  return c.json({
    item: {
      id,
      username,
      student_number: studentNumber,
      real_name: realName,
      enrollment_year: enrollmentYear,
      nickname,
      avatar_data_url: avatarDataUrl,
      is_teacher: isTeacher,
      role,
      status: claimed.status
    }
  }, 201);
});

invitationRoutes.post('/users/:id/activate', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'admin');
  const targetId = c.req.param('id');
  const target = await c.env.DB.prepare(
    `SELECT u.id, u.status, u.role, i.id AS invitation_id, i.created_by, i.is_peer
       FROM users u LEFT JOIN invitation_uses r ON r.user_id = u.id
       LEFT JOIN invitations i ON i.id = r.invitation_id WHERE u.id = ?`
  ).bind(targetId).first<Pick<SessionUser, 'status' | 'role'> & {
    invitation_id: string | null; created_by: string | null; is_peer: number;
  }>();
  if (!target || target.status !== 'pending') throw notFound('待激活用户不存在');
  if (!INVITATION_ROLES.includes(target.role as InvitationRole)) throw forbidden('待激活账号角色无效');
  assertCanApprove(actor, target.role as InvitationRole);
  if (target.is_peer) {
    if (target.created_by === actor.id) throw forbidden('请由另一位管理员核验你邀请的同学');
    const body = await c.req.json().catch(() => null);
    if (body?.identity_checked !== true) throw badRequest('请核对学籍姓名与学号后再激活');
  }
  const timestamp = nowIso();
  const activated = await c.env.DB.prepare(
    `UPDATE users SET status = 'active', updated_at = ? WHERE id = ? AND status = 'pending' AND role = ?`
  ).bind(timestamp, targetId, target.role).run();
  if (!activated.meta.changes) throw badRequest('账号已变更，请刷新后重试');
  await insertAudit(c.env, actor.id, 'user.activate', 'user', targetId, 'invitation registration approved', {
    role: target.role, invitation_id: target.invitation_id, invited_by: target.created_by,
    peer_identity_checked: Boolean(target.is_peer)
  });
  return c.json({ success: true });
});

invitationRoutes.post('/invitations/:id/revoke', async c => {
  const actor = await requireUser(c);
  requireRole(actor, 'admin');
  const id = c.req.param('id');
  const item = await c.env.DB.prepare('SELECT id, role, used_by, revoked_at FROM invitations WHERE id = ?').bind(id).first<{ id: string; role: InvitationRole; used_by: string | null; revoked_at: string | null }>();
  if (!item) throw notFound('邀请码不存在');
  assertCanIssue(actor, item.role);
  if (item.used_by) throw badRequest('已使用的邀请码不能吊销');
  if (item.revoked_at) return c.json({ success: true });
  const timestamp = nowIso();
  const revoked = await c.env.DB.prepare('UPDATE invitations SET revoked_by = ?, revoked_at = ? WHERE id = ? AND used_by IS NULL AND revoked_at IS NULL')
    .bind(actor.id, timestamp, id).run();
  if (!revoked.meta.changes) throw badRequest('链接已用完或已停用，请刷新');
  await insertAudit(c.env, actor.id, 'invitation.revoke', 'invitation', id, 'admin revoked invitation', { role: item.role });
  return c.json({ success: true });
});
