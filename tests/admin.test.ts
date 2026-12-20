import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import type { Env, Role } from '../src/env';
import { sha256 } from '../src/modules/identity/session';
import { createTestEnv } from './test-env';

let env: Env;
let mf: Awaited<ReturnType<typeof createTestEnv>>['mf'];

async function migrate() {
  const files = ['0001_init.sql', '0002_invitations_external_auth.sql', '0003_microsoft_oauth.sql', '0004_engagement.sql', '0005_oauth_providers.sql', '0006_app_settings.sql', '0007_site_settings.sql', '0008_user_preferences.sql', '0009_user_profiles.sql', '0010_admin_console.sql', '0011_enrollment_year.sql', '0012_invitation_roles.sql', '0013_moderation_automation.sql', '0014_chat.sql', '0015_claude_skin.sql', '0016_group_chat_management.sql', '0017_student_registration_profile.sql', '0018_teacher_invitations.sql', '0019_peer_invitations.sql', '0020_invitation_uses.sql'];
  for (const file of files) {
    const sql = readFileSync(`src/migrations/${file}`, 'utf8');
    for (const statement of sql.split(/;\s*(?:\r?\n|$)/).map(value => value.replace(/^\s*--.*$/gm, '').trim()).filter(value => value && !/^PRAGMA\b/i.test(value))) {
      try { await env.DB.prepare(statement).run(); } catch (error) {
        if (!String(error).includes('duplicate column name')) throw error;
      }
    }
  }
}

async function user(id: string, username: string, role: Role): Promise<string> {
  const now = new Date().toISOString();
  await env.DB.prepare('INSERT INTO users (id, username, password_hash, real_name, enrollment_year, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, username, bcrypt.hashSync('TestPass1!', 4), '测试用户', '2026', role, 'active', now, now).run();
  const token = `admin-test-${id}`;
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), id, new Date(Date.now() + 3_600_000).toISOString(), now).run();
  return token;
}
const cookie = (token: string) => ({ Cookie: `wfla_session=${token}` });
const json = (_body: unknown) => ({ 'Content-Type': 'application/json' });

beforeEach(async () => { const created = await createTestEnv(); env = created.env; mf = created.mf; await migrate(); });
afterEach(async () => { await mf.dispose(); });

describe('admin hierarchy', () => {
  it('prevents an admin from creating or promoting to admin', async () => {
    const token = await user('admin-1', 'admin', 'admin');
    const create = await app.request('/api/v1/users', { method: 'POST', headers: { ...cookie(token), ...json({}) }, body: JSON.stringify({ username: 'peer', password: 'TestPass1!', real_name: '测试甲', enrollment_year: '2026', role: 'admin' }) }, env);
    expect(create.status).toBe(403);
    const memberToken = await user('member-1', 'member', 'member');
    const promote = await app.request('/api/v1/users/member-1/role', { method: 'POST', headers: { ...cookie(token), ...json({}) }, body: JSON.stringify({ role: 'admin', reason: 'test' }) }, env);
    expect(promote.status).toBe(403);
    const password = await app.request('/api/v1/users/admin-1/password', { method: 'POST', headers: { ...cookie(token), ...json({}) }, body: JSON.stringify({ password: 'OtherPass1!' }) }, env);
    expect(password.status).toBe(200);
    expect(memberToken).toBeTruthy();
  });

  it('allows owner to promote an admin and protects owner-only settings', async () => {
    const owner = await user('owner-1', 'owner', 'owner');
    const admin = await user('admin-1', 'admin', 'admin');
    const promote = await app.request('/api/v1/users/admin-1/role', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'admin', reason: 'owner test' }) }, env);
    expect(promote.status).toBe(200);
    const settings = await app.request('/api/v1/admin/settings', { headers: cookie(admin) }, env);
    expect(settings.status).toBe(403);
  });

  it('serves the aggregated admin overview only to admins', async () => {
    const admin = await user('admin-1', 'admin', 'admin');
    const member = await user('member-1', 'member', 'member');
    const allowed = await app.request('/api/v1/admin/overview', { headers: cookie(admin) }, env);
    expect(allowed.status).toBe(200);
    const denied = await app.request('/api/v1/admin/overview', { headers: cookie(member) }, env);
    expect(denied.status).toBe(403);
  });
});

describe('role-bearing invitations', () => {
  it('returns a readable validation error instead of HTTP 500 for invalid student numbers', async () => {
    const code = 'a'.repeat(32);
    await env.DB.prepare('INSERT INTO invitations (id, code, created_at) VALUES (?, ?, ?)').bind('legacy-student', code, new Date().toISOString()).run();
    const checked = await app.request('/api/v1/invitations/check', { method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: code }) }, env);
    expect(await checked.json()).toEqual({ account_type: 'student' });
    const response = await app.request('/api/v1/register', {
      method: 'POST',
      headers: json({}),
      body: JSON.stringify({
        invitation_code: code,
        account_type: 'teacher',
        student_number: '1234',
        password: 'TestPass1!',
        real_name: '测试戊',
        nickname: '小戊',
        avatar_data_url: 'data:image/png;base64,iVBORw0KGgo='
      })
    }, env);
    expect(response.status).toBe(422);
    const body = await response.json() as { error: { code: string; message: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.message).toContain('学号');
  });

  it('lets the owner issue admin invites and rejects admin-issued admin invites', async () => {
    const owner = await user('owner-invite', 'owner-invite', 'owner');
    const admin = await user('admin-invite', 'admin-invite', 'admin');
    const ownerInvite = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'admin', ttl_hours: 168 }) }, env);
    expect(ownerInvite.status).toBe(201);
    const ownerBody = await ownerInvite.json() as { item: { role: string } };
    expect(ownerBody.item.role).toBe('admin');
    const adminInvite = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(admin), ...json({}) }, body: JSON.stringify({ role: 'admin', ttl_hours: 168 }) }, env);
    expect(adminInvite.status).toBe(403);
    const moderatorInvite = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(admin), ...json({}) }, body: JSON.stringify({ role: 'moderator', ttl_hours: 168 }) }, env);
    expect(moderatorInvite.status).toBe(201);
  });

  it('registers pending with the invitation role and only lets an eligible admin activate it', async () => {
    const owner = await user('owner-activate', 'owner-activate', 'owner');
    const admin = await user('admin-activate', 'admin-activate', 'admin');
    const issued = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'admin', ttl_hours: 168 }) }, env);
    const issuedBody = await issued.json() as { item: { code: string } };
    const avatar = 'data:image/png;base64,iVBORw0KGgo=';
    const registered = await app.request('/api/v1/register', { method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: issuedBody.item.code, student_number: '20260001', password: 'TestPass1!', real_name: '测试乙', nickname: '小乙', avatar_data_url: avatar }) }, env);
    expect(registered.status).toBe(201);
    const registeredBody = await registered.json() as { item: { id: string; role: string; status: string } };
    expect(registeredBody.item.role).toBe('admin');
    expect(registeredBody.item.status).toBe('pending');
    const denied = await app.request(`/api/v1/users/${registeredBody.item.id}/activate`, { method: 'POST', headers: cookie(admin) }, env);
    expect(denied.status).toBe(403);
    const approved = await app.request(`/api/v1/users/${registeredBody.item.id}/activate`, { method: 'POST', headers: cookie(owner) }, env);
    expect(approved.status).toBe(200);
    const row = await env.DB.prepare('SELECT username, student_number, enrollment_year, role, status FROM users WHERE id = ?').bind(registeredBody.item.id).first<{ username: string; student_number: string; enrollment_year: string; role: string; status: string }>();
    expect(row).toMatchObject({ student_number: '20260001', enrollment_year: '2026', role: 'admin', status: 'active' });
    expect(row?.username).toMatch(/^wfla_[a-f0-9]{16}$/);
    const profile = await env.DB.prepare('SELECT nickname, avatar_data_url FROM user_profiles WHERE user_id = ?').bind(registeredBody.item.id).first<{ nickname: string; avatar_data_url: string }>();
    expect(profile).toEqual({ nickname: '小乙', avatar_data_url: avatar });
    const adminList = await app.request('/api/v1/admin/users?query=20260001', { headers: cookie(owner) }, env);
    expect(adminList.status).toBe(200);
    expect((await adminList.json() as { items: { id: string; student_number: string }[] }).items).toEqual([
      expect.objectContaining({ id: registeredBody.item.id, student_number: '20260001' })
    ]);
    const adminDetail = await app.request(`/api/v1/admin/users/${registeredBody.item.id}`, { headers: cookie(owner) }, env);
    expect((await adminDetail.json() as { user: { student_number: string } }).user.student_number).toBe('20260001');
    const publicProfile = await app.request(`/api/v1/users/${registeredBody.item.id}`, { headers: cookie(owner) }, env);
    expect((await publicProfile.json() as { user: Record<string, unknown> }).user).not.toHaveProperty('student_number');
    const login = await app.request('/api/v1/login', {
      method: 'POST', headers: json({}), body: JSON.stringify({ username: '20260001', password: 'TestPass1!' })
    }, env);
    expect(login.status).toBe(200);
  });

  it('keeps student numbers unique and allows registration without an avatar', async () => {
    const owner = await user('owner-student-number', 'owner-student-number', 'owner');
    const issue = async () => {
      const response = await app.request('/api/v1/invitations', {
        method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'member' })
      }, env);
      return (await response.json() as { item: { code: string } }).item.code;
    };
    const avatar = 'data:image/png;base64,iVBORw0KGgo=';
    const payload = {
      student_number: '20260004', password: 'TestPass1!', real_name: '测试己', nickname: '小己', avatar_data_url: avatar
    };
    const first = await app.request('/api/v1/register', {
      method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: await issue(), ...payload })
    }, env);
    expect(first.status).toBe(201);
    const duplicate = await app.request('/api/v1/register', {
      method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: await issue(), ...payload })
    }, env);
    expect(duplicate.status).toBe(400);
    expect((await duplicate.json() as { error: { message: string } }).error.message).toContain('学号');
    const missingAvatar = await app.request('/api/v1/register', {
      method: 'POST', headers: json({}), body: JSON.stringify({
        invitation_code: await issue(), student_number: '20260005', password: 'TestPass1!', real_name: '测试庚', nickname: '小庚'
      })
    }, env);
    expect(missingAvatar.status).toBe(201);
    expect((await missingAvatar.json() as { item: unknown }).item).toMatchObject({ avatar_data_url: null, student_number: '20260005', is_teacher: false });
    const invalidAvatar = await app.request('/api/v1/register', {
      method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: await issue(), ...payload, student_number: '20260006', avatar_data_url: 'data:image/svg+xml;base64,AAAA' })
    }, env);
    expect(invalidAvatar.status).toBe(422);
  });

  it('does not expose admin invitations to a regular admin', async () => {
    const owner = await user('owner-visibility', 'owner-visibility', 'owner');
    const admin = await user('admin-visibility', 'admin-visibility', 'admin');
    const adminInvite = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'admin', ttl_hours: 168 }) }, env);
    const moderatorInvite = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'moderator', ttl_hours: 168 }) }, env);
    expect(adminInvite.status).toBe(201);
    expect(moderatorInvite.status).toBe(201);
    const list = await app.request('/api/v1/invitations', { headers: cookie(admin) }, env);
    expect(list.status).toBe(200);
    const body = await list.json() as { items: { role: string }[] };
    expect(body.items.map(item => item.role)).toEqual(['moderator']);
    const ownerList = await app.request('/api/v1/invitations', { headers: cookie(owner) }, env);
    const ownerBody = await ownerList.json() as { items: { role: string }[] };
    expect(ownerBody.items.map(item => item.role)).toEqual(expect.arrayContaining(['admin', 'moderator']));
  });

  it('does not let the same invitation be consumed twice', async () => {
    const owner = await user('owner-single-use', 'owner-single-use', 'owner');
    const issued = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ role: 'member', ttl_hours: 168 }) }, env);
    const code = (await issued.json() as { item: { code: string } }).item.code;
    const avatar = 'data:image/png;base64,iVBORw0KGgo=';
    const [first, second] = await Promise.all([
      app.request('/api/v1/register', { method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: code, student_number: '20260002', password: 'TestPass1!', real_name: '测试丙', nickname: '小丙', avatar_data_url: avatar }) }, env),
      app.request('/api/v1/register', { method: 'POST', headers: json({}), body: JSON.stringify({ invitation_code: code, student_number: '20260003', password: 'TestPass1!', real_name: '测试丁', nickname: '小丁', avatar_data_url: avatar }) }, env)
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 400]);
    const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM users WHERE student_number IN (?, ?)').bind('20260002', '20260003').first<{ total: number }>();
    expect(Number(count?.total)).toBe(1);
  });
  it('lets an admin issue a teacher invitation and approve registration without a student number', async () => {
    const admin = await user('teacher-admin', 'teacher-admin', 'admin');
    const member = await user('teacher-test-member', 'teacher-test-member', 'member');
    const post = (route: string, payload: unknown, actor?: string) => app.request('/api/v1' + route, {
      method: 'POST', headers: { ...json({}), ...(actor ? cookie(actor) : {}) }, body: JSON.stringify(payload)
    }, env);
    expect((await post('/invitations', { account_type: 'teacher' }, member)).status).toBe(403);
    expect((await post('/invitations', { account_type: 'teacher', role: 'moderator' }, admin)).status).toBe(400);
    const issued = await post('/invitations', { account_type: 'teacher' }, admin);
    expect(issued.status).toBe(201);
    const { item: invite } = await issued.json() as { item: { id: string; code: string } };
    expect(invite).toMatchObject({ role: 'member', account_type: 'teacher' });
    const listed = await app.request('/api/v1/invitations', { headers: cookie(admin) }, env);
    expect((await listed.json() as { items: unknown[] }).items).toEqual([expect.objectContaining({ id: invite.id, account_type: 'teacher', used_by: null })]);
    const check = { invitation_code: invite.code.toUpperCase() };
    expect(await (await post('/invitations/check', check)).json()).toEqual({ account_type: 'teacher' });
    const password = 'TestPass1!';
    const registered = await post('/register', { ...check, password, real_name: 'Anne-Marie 李', nickname: '测试教师', role: 'admin' });
    expect(registered.status).toBe(201);
    const { item } = await registered.json() as { item: { id: string; username: string } };
    expect(item).toMatchObject({ username: expect.stringMatching(/^teacher_/), real_name: 'Anne-Marie 李', student_number: null, is_teacher: true, avatar_data_url: null, role: 'member', status: 'pending' });
    const detail = await app.request('/api/v1/admin/users/' + item.id, { headers: cookie(admin) }, env);
    expect((await detail.json() as { user: unknown }).user).toMatchObject({ is_teacher: 1, student_number: null });
    expect((await post('/invitations/check', check)).status).toBe(400);
    expect((await post('/login', { username: item.username, password })).status).toBe(401);
    expect((await post('/users/' + item.id + '/activate', {}, admin)).status).toBe(200);
    expect((await post('/login', { username: item.username, password })).status).toBe(200);

    const revoked = await post('/invitations', { account_type: 'teacher' }, admin);
    const { item: unused } = await revoked.json() as { item: { id: string; code: string } };
    expect((await post('/invitations/' + unused.id + '/revoke', {}, admin)).status).toBe(200);
    expect((await post('/invitations/check', { invitation_code: unused.code })).status).toBe(400);
    expect((await post('/register', { invitation_code: unused.code, password, real_name: '测试老师', nickname: '测试教师' })).status).toBe(400);
  });

  it('keeps legacy invitations as member invitations by default', async () => {
    const owner = await user('owner-default', 'owner-default', 'owner');
    const issued = await app.request('/api/v1/invitations', { method: 'POST', headers: { ...cookie(owner), ...json({}) }, body: JSON.stringify({ ttl_hours: 168 }) }, env);
    const body = await issued.json() as { item: { role: string } };
    expect(body.item.role).toBe('member');
  });
});

describe('student invitation links', () => {
  const post = (path: string, token = '', body = {}) => app.request('/api/v1' + path, {
    method: 'POST', headers: { ...cookie(token), ...json({}) }, body: JSON.stringify(body)
  }, env);
  const get = (path: string, token: string) => app.request('/api/v1' + path, { headers: cookie(token) }, env);
  async function sponsor() {
    const token = await user('peer', 'peer', 'member');
    await env.DB.prepare("UPDATE users SET student_number = '20250020' WHERE id = 'peer'").run();
    return token;
  }
  async function issue(token: string) {
    const result = await post('/peer-invitations', token, { role: 'admin', account_type: 'teacher' });
    expect(result.status).toBe(201);
    return (await result.json() as { item: { code: string; id: string } }).item;
  }
  const student = { password: 'TestPass1!', real_name: '林同学', student_number: '20250123', nickname: '小林' };

  it('activates once, preserves a private sponsor trail and prevents identity rewrites', async () => {
    const token = await sponsor();
    const admin = await user('reviewer', 'reviewer', 'admin');
    const mod = await user('mod', 'mod', 'moderator');
    const { code } = await issue(token);
    const body = { ...student, invitation_code: code, role: 'admin' };
    expect(await (await post('/invitations/check', '', body)).json()).toEqual({ account_type: 'student', peer: true });
    const response = await post('/register', '', body);
    expect(response.status).toBe(201);
    const { item } = await response.json() as { item: { id: string } };
    expect(item).toMatchObject({ status: 'active', role: 'member', is_teacher: false });
    expect((await post('/register', '', body)).status).toBe(400);
    expect((await post('/login', '', { username: student.student_number, password: student.password })).status).toBe(200);
    expect(await (await get('/peer-invitations', token)).json()).toEqual({ eligible: true, items: [] });
    const detail = '/admin/users/' + item.id;
    expect(await (await get(detail, admin)).json()).toMatchObject({ invitation: { created_by: 'peer', is_peer: 1, review_reason: null } });
    expect(await (await get('/admin/users/peer', admin)).json()).toMatchObject({ referrals: [{ id: item.id }] });
    expect(await (await get(detail, mod)).json()).toMatchObject({ user: { student_number: null }, invitation: null });
    expect(await (await get('/admin/users?query=' + student.student_number, mod)).json()).toMatchObject({ total: 0 });
    expect((await get(detail, token)).status).toBe(403);
    expect((await app.request('/api/v1/users/peer', { method: 'PATCH', headers: { ...cookie(token), ...json({}) },
      body: JSON.stringify({ real_name: '化名' }) }, env)).status).toBe(403);
  });

  it('holds ambiguous names for explicit review and blocks generic status changes', async () => {
    const token = await sponsor();
    const admin = await user('reviewer', 'reviewer', 'admin');
    const { code } = await issue(token);
    const result = await post('/register', '', { ...student, real_name: '测试用户', invitation_code: code });
    const { item } = await result.json() as { item: { id: string; status: string } };
    expect(item.status).toBe('pending');
    const path = '/users/' + item.id;
    expect((await post(path + '/status', admin, { status: 'active' })).status).toBe(403);
    expect((await post(path + '/activate', admin)).status).toBe(400);
    expect((await post(path + '/activate', admin, { identity_checked: true })).status).toBe(200);
    expect(await (await get('/admin' + path, admin)).json()).toMatchObject({
      invitation: { review_reason: '已有同名账号', reviewer_name: '测试用户' }
    });
  });

  it('enforces personal ownership, withdrawal, limits, sponsor status and site closure', async () => {
    const token = await sponsor();
    const other = await user('other', 'other', 'member');
    expect((await post('/peer-invitations', other)).status).toBe(403);
    const link = await issue(token);
    const revoke = '/peer-invitations/' + link.id + '/revoke';
    expect((await post(revoke, other)).status).toBe(404);
    expect((await post(revoke, token)).status).toBe(200);
    expect((await post('/invitations/check', '', { invitation_code: link.code })).status).toBe(400);
    const next = await issue(token);
    await issue(token);
    expect((await post('/peer-invitations', token)).status).toBe(403);
    await env.DB.prepare("UPDATE users SET status = 'muted' WHERE id = 'peer'").run();
    expect((await post('/invitations/check', '', { invitation_code: next.code })).status).toBe(400);
    await env.DB.prepare("UPDATE app_settings SET value = 'false' WHERE key = 'registration_enabled'").run();
    expect((await post('/register', '', { ...student, invitation_code: next.code })).status).toBe(403);
  });
});

describe('shared staff links', () => {
  const post = (path: string, token: string, body: object) => app.request('/api/v1' + path, {
    method: 'POST', headers: { ...cookie(token), ...json({}) }, body: JSON.stringify(body)
  }, env);
  const signUp = (code: string, number: number) => post('/register', '', {
    invitation_code: code, real_name: '周同学', student_number: String(number), nickname: '周末', password: 'TestPass1!'
  });
  it('reserves the last seat once, keeps every registration and preserves review permissions', async () => {
    const owner = await user('owner-shared', 'owner-shared', 'owner');
    const admin = await user('admin-shared', 'admin-shared', 'admin');
    const invite = await post('/invitations', owner, { max_uses: 2, label: '值班', role: 'admin', ttl_hours: 3 });
    const { item } = await invite.json() as { item: { id: string; code: string } };
    const first = await signUp(item.code, 20250123);
    expect(first.status).toBe(201);
    const { item: applicant } = await first.json() as { item: { id: string } };
    expect(applicant).toMatchObject({ status: 'pending', role: 'admin' });
    expect((await signUp(item.code, 20250123)).status).toBe(400);
    const responses = await Promise.all([signUp(item.code, 20250124), signUp(item.code, 20250125)]);
    expect(responses.map(r => r.status).sort()).toEqual([201, 400]);
    const usage = '/api/v1/invitations/' + item.id + '/uses';
    expect((await app.request(usage, { headers: cookie(admin) }, env)).status).toBe(403);
    const rows = await app.request(usage, { headers: cookie(owner) }, env);
    expect((await rows.json() as { items: unknown[] }).items).toHaveLength(2);
    const detail = await app.request('/api/v1/admin/users/' + applicant.id, { headers: cookie(owner) }, env);
    expect(await detail.json()).toMatchObject({ invitation: { created_by: 'owner-shared', label: '值班' } });
    expect((await post('/users/' + applicant.id + '/activate', admin, {})).status).toBe(403);
    expect((await post('/users/' + applicant.id + '/activate', owner, {})).status).toBe(200);
    expect((await post('/invitations/check', '', { invitation_code: item.code })).status).toBe(400);
  });

  it('limits input and revokes only remaining seats', async () => {
    const admin = await user('shared', 'shared', 'admin');
    for (const invalid of [{ max_uses: 0 }, { max_uses: 501 }, { max_uses: 1.1 }, { ttl_hours: 721 }, { label: '字'.repeat(41) }]) {
      expect((await post('/invitations', admin, invalid)).status).toBe(400);
    }
    const issued = await post('/invitations', admin, { max_uses: 35, ttl_hours: 1 });
    const { item } = await issued.json() as { item: { id: string; code: string } };
    expect((await signUp(item.code, 20250123)).status).toBe(201);
    expect((await post('/invitations/' + item.id + '/revoke', admin, {})).status).toBe(200);
    expect((await signUp(item.code, 20250124)).status).toBe(400);
    const list = await app.request('/api/v1/invitations', { headers: cookie(admin) }, env);
    expect(await list.json()).toMatchObject({ items: [{ max_uses: 35, used_count: 1, revoked_at: expect.any(String) }] });
  });
});
