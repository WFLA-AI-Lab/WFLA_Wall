# WFLA Wall v0.13.0

2026-12-19 · [Source / 源码](https://github.com/WFLA-AI-Lab/WFLA_Wall/commit/be8cc86f9db4468c303c6040c2e5a7fc79e8fcdb)

## 世外墙 · 校园动态

- 桌面端用三栏展示导航、动态和校园公告，手机端改用底部导航。取消开屏等待，保留 Claude 主题。
- 可以筛选热门和待回复动态，按 `/` 搜索，或分享单条动态链接。返回列表时会恢复阅读位置和键盘焦点。
- 发帖时可以收起编辑器。回复和私信草稿会按话题或会话分开保存，刷新页面或退出登录后清除。
- 联系人搜索独立于全站搜索。举报时可在同一个表单中核对原因和说明。系统暂时隐藏投稿或回复时，界面会提示当前状态。
- 注册流程明确区分教师和学生的登录方式。管理人员可以在手机上进入后台，刷新待处理数量。

热门和待回复只统计当前已加载的动态。从 v0.12.0 升级无需迁移数据库，数据库结构保持 18，API 保持 v1，皮肤契约保持 5。

## Campus timeline

- The desktop view places the feed between navigation and campus notices. Phones get bottom navigation. The feed opens without a timed splash screen, and the Claude theme remains available.
- Filter for popular or unanswered posts, press `/` to search, or share a direct link. Returning to the list restores reading position and keyboard focus.
- Collapse the editor while browsing. Replies and messages keep separate drafts per thread or conversation until reload or sign-out.
- Search contacts separately, review reports in one form and see when moderation keeps a submission from appearing.
- Registration explains how teachers and students sign in. Moderators can open the console on mobile and refresh pending counts.

Popular and unanswered filters cover loaded posts only. Upgrading from v0.12.0 requires no database migration. Schema 18, API v1 and skin contract 5 are unchanged.

## 回滚 / Rollback

如需回滚，切换到 `v0.12.0` 并重新构建前端。可继续使用结构版本 18 的数据库。

To roll back, check out `v0.12.0` and rebuild the frontend. Keep the existing schema 18 database.
