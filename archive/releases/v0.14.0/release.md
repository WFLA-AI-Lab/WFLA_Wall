# WFLA Wall v0.14.0

2026-12-20 · [Source / 源码](https://github.com/WFLA-AI-Lab/WFLA_Wall/commit/e1d7fb361094493cb72d0c476412aa3fe720616a)

## 世外墙 v0.14.0

- 学生可在「我的」一键生成并复制邀请链接。每条限一人使用，48 小时有效，每 24 小时最多生成 3 条。常规申请自动激活并登录，异常申请转人工审核。
- 后台邀请可设置 1 至 500 个名额、1 至 720 小时有效期、受邀身份与权限及内部备注。可查看使用记录，随时停用剩余名额。后台发出的邀请仍需人工审核。
- 社区成员能同时看到昵称和真名。游客接口隐藏实名字段。管理员和负责人可以核查学号、邀请来源和审核信息。链接可以转发，邀请记录无法替代学校名册核验。
- 恢复首次访问时的 WFLA 开屏动画，可跳过。邀请链接、动态直达链接和减少动态效果模式会跳过开屏。

### 从 v0.13.0 升级

请先备份 SQLite。使用新版代码运行 `npm run selfhost:migrate`，依次应用 `0019` 和 `0020`，再构建、同步前端并重启服务。数据库结构由 18 升至 20，API v1 和皮肤契约 5 保持不变。旧链接保留原有单人限制，已使用的邀请会补录使用记录。

## WFLA Wall v0.14.0

- Students can copy a single-use link from their profile. Each link expires after 48 hours, with up to three links per rolling 24 hours. Routine signups sign in automatically. Flagged applications go to staff for review.
- Staff can set a capacity of 1–500, a lifetime of 1–720 hours, the account type and role, and a private label. Review registrations or disable remaining seats without affecting prior applications. Staff invitations still require manual approval.
- Members see nicknames and real names together. Guest responses hide real-name fields. Admins and owners can review student numbers, invitation history and approvals. Links can be forwarded, so an invitation alone cannot verify a school identity.
- The skippable WFLA animation returns on first visit. Direct thread and invitation links, as well as reduced-motion preferences, bypass it.

### Upgrading from v0.13.0

Back up SQLite first. With the new code, run `npm run selfhost:migrate` to apply `0019` and `0020`, then rebuild and sync the frontend and restart the service. Schema 18 becomes 20. API v1 and skin contract 5 are unchanged. Existing links remain single-use, and prior registrations are backfilled.
