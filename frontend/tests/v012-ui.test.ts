import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import XSkin from '../src/skins/x/XSkin';
import ClaudeSkin from '../src/skins/claude/ClaudeSkin';
import { Registration, RegistrationReceipt } from '../src/skins/x/Registration';
import type { SkinContext, User, View } from '../src/skins/contract';

const code = 'a'.repeat(32);
function forum(role: User['role'] | null = null, view: View = { name: 'home' }): SkinContext {
  const staff = role !== null && role !== 'member';
  const me = role ? { id: 'me', username: 'test', real_name: '测试用户', enrollment_year: '2026', role, status: 'active' as const, created_at: '', updated_at: '' } : null;
  // Unused actions/fields are deliberately omitted; rendering must not fetch.
  return {
    site: { forum_name: 'WFLA', guest_read_enabled: true, registration_enabled: true, skins: [], skin_preference_status: 'saved' },
    session: { me, providers: {}, isAdmin: staff, isStaff: staff, isOwner: role === 'owner' },
    data: { boards: [], feed: [], bookmarks: [], conversations: [], chatMessages: [], notifications: [], announcements: [], chatUnreadCount: 0 },
    forms: { profile: null, profileForm: { nickname: '', avatar_data_url: null }, regForm: { invitation_code: code, real_name: '', student_number: '', nickname: '', password: '', avatar_data_url: null }, invitationCheck: null },
    messages: { error: '', success: '' }, actions: {}, view,
    ui: { roleLabel: {}, levelLabel: {} }
  } as unknown as SkinContext;
}

for (const [name, Skin] of [['X', XSkin], ['Claude', ClaudeSkin]] as const) {
  describe(`${name} responsive management navigation`, () => {
    for (const role of ['owner', 'admin', 'moderator'] as const) {
      it(`exposes a named mobile management button for ${role}`, () => {
        const html = renderToStaticMarkup(createElement(Skin, { forum: forum(role) }));
        expect(html).toContain('class="x-mobile-admin" aria-label="管理后台"');
        expect(html).toContain('<span>管理</span>');
      });
    }
    for (const role of [null, 'member'] as const) {
      it(`does not expose management controls for ${role ?? 'guest'}`, () => {
        const html = renderToStaticMarkup(createElement(Skin, { forum: forum(role) }));
        expect(html).not.toContain('aria-label="管理后台"');
        expect(html).not.toContain('管理工作台');
      });
    }
    for (const role of ['admin', 'owner'] as const) {
      it(`offers account review and teacher invitations in settings for ${role}`, () => {
        const html = renderToStaticMarkup(createElement(Skin, { forum: forum(role, { name: 'settings' }) }));
        expect(html).toContain('账号审核');
        expect(html).toContain('学生 / 教师邀请');
      });
    }
    it('keeps general management access for moderators without registration shortcuts', () => {
      const html = renderToStaticMarkup(createElement(Skin, { forum: forum('moderator', { name: 'settings' }) }));
      expect(html).toContain('class="x-mobile-admin" aria-label="管理后台"');
      expect(html).not.toContain('账号审核');
      expect(html).not.toContain('学生 / 教师邀请');
    });
    it('keeps board browsing distinct from the composer', () => {
      const context = forum('member', { name: 'boards' });
      context.data.boards = [{ id: 'b', slug: 'campus', name: '校园交流', description: '讨论校园生活', position: 1, is_active: true }];
      const html = renderToStaticMarkup(createElement(Skin, { forum: context }));
      expect(html).toContain('找到你的校园空间');
      expect(html).toContain('校园交流');
      expect(html).not.toContain('x-post-form');
    });
  });
}

describe('v0.12 invitation onboarding', () => {
  it('shows verification as the first step before inviting identity is known', () => {
    const html = renderToStaticMarkup(createElement(Registration, { forum: forum() }));
    expect(html).toContain('aria-current="step"><span>1</span>验证邀请');
    expect(html).not.toContain('id="register-student_number"');
  });
  for (const accountType of ['teacher', 'student'] as const) {
    it(`renders ${accountType} identity and optional avatar`, () => {
      const context = forum();
      context.forms.invitationCheck = { code, accountType };
      const html = renderToStaticMarkup(createElement(Registration, { forum: context }));
      expect(html).toContain('aria-current="step"><span>2</span>填写资料');
      expect(html).toContain('添加头像（选填）');
      if (accountType === 'teacher') {
        expect(html).toContain('教师注册无需学号');
        expect(html).not.toContain('id="register-student_number"');
      } else {
        expect(html).toContain('id="register-student_number"');
        expect(html).toContain('学号不会在社区公开展示');
      }
    });
  }
  it('distinguishes a peer link from a pending staff application', () => {
    const context = forum();
    context.forms.invitationCheck = { code, accountType: 'student', peer: true };
    const html = renderToStaticMarkup(createElement(Registration, { forum: context }));
    expect(html).toContain('注册并加入');
    expect(html).toContain('社区成员可见真名与昵称');
    expect(html).not.toContain('等待审核');
    const receipt = renderToStaticMarkup(createElement(RegistrationReceipt, {
      loginName: '20250122', isTeacher: false, activated: true, onContinue() {}
    }));
    expect(receipt).toContain('账号已激活');
    expect(receipt).not.toContain('20250122');
  });

  it('does not reuse an old invitation identity while validating another code', () => {
    const context = forum();
    context.forms.invitationCheck = { code: 'b'.repeat(32), accountType: 'teacher' };
    const html = renderToStaticMarkup(createElement(Registration, { forum: context }));
    expect(html).not.toContain('已验证');
    expect(html).not.toContain('教师注册无需学号');
  });
  it('retains the generated teacher login name on the receipt', () => {
    const html = renderToStaticMarkup(createElement(RegistrationReceipt, { loginName: 'teacher_test', isTeacher: true, onContinue() {} }));
    expect(html).toContain('value="teacher_test"');
    expect(html).toContain('论坛昵称和真实姓名不是登录凭证');
    expect(html).toContain('复制用户名');
  });
});
