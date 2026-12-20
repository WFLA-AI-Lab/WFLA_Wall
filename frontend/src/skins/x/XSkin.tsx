import PeerInvites from './PeerInvites';
import { useEffect, useRef, useState } from 'react';
import type { NotificationItem, SkinContext, View } from '../contract';
import { Registration, RegistrationReceipt } from './Registration';
import { Avatar, Empty, Icon, Modal } from './Controls';
import { Community } from './Community';
import { filterFeed, ThreadDetail, Timeline, type FeedMode } from './Timeline';
import './x.css';

const filters = [
  ['latest', '最新'],
  ['popular', '热门'],
  ['unanswered', '待回复']
] as const;
const links = [
  ['home', '首页', 'home'],
  ['boards', '板块', 'grid'],
  ['announcements', '公告', 'notice'],
  ['community', '消息', 'mail']
] as const;

function boardIcon(name: string) {
  if (/学习|学术|课程|考试/.test(name)) return 'book';
  if (/活动|社团|招新/.test(name)) return 'community';
  if (/生活|校园|日常/.test(name)) return 'coffee';
  if (/失物|寻物|招领/.test(name)) return 'search';
  if (/意见|建议|反馈/.test(name)) return 'reply';
  return 'hash';
}

export default function XSkin({ forum }: { forum: SkinContext }) {
  const { site, session, data, forms, messages, actions, view, setView, helpers, ui } = forum;
  const { me, providers, isAdmin } = session;
  const [mode, setMode] = useState<FeedMode>('latest');
  const [dialog, setDialog] = useState<'login' | 'compose' | null>(null);
  const [posting, setPosting] = useState(false);
  const postingRef = useRef(false);
  const [profileTab, setProfileTab] = useState<'posts' | 'saved'>('posts');
  const ownThreads = me ? data.feed.filter((item) => item.author_id === me.id) : [];
  const activeBoard = view.name === 'board' ? view.board : null;
  const home = view.name === 'home' && (me || site.guest_read_enabled);
  const onboarding = view.name === 'register' || view.name === 'registrationSubmitted';
  const canRead = me || site.guest_read_enabled;
  const auth =
    !me &&
    (!canRead || ['profile', 'login', 'settings', 'community', 'notifications', 'bookmarks'].includes(view.name));
  const login = () => {
    messages.clearMessages();
    setDialog('login');
  };
  const timeline = { forum, login };
  const draft = Boolean(forms.newTitle || forms.newContent);
  const hasDialog = Boolean(dialog && !(me && dialog === 'login'));
  const searching = view.name === 'search';
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!messages.success || messages.error || dialog) return;
    const timer = setTimeout(() => messages.setSuccess(''), 3200);
    return () => clearTimeout(timer);
  }, [messages.success, messages.error, dialog, messages.setSuccess]);

  function closeDialog() {
    setDialog(null);
    messages.clearMessages();
    forms.setPassword('');
  }
  useEffect(() => {
    if (me && dialog === 'login') setDialog(null);
  }, [me, dialog]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        event.key !== '/' ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        !canRead ||
        document.querySelector('dialog[open]') ||
        (event.target as Element)?.closest('textarea, input, select, [contenteditable]')
      )
        return;
      event.preventDefault();
      if (search.current?.offsetWidth) search.current.focus();
      else setView({ name: 'search' });
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [canRead, setView]);
  function go(next: View) {
    setDialog(null);
    if (!me) forms.setPassword('');
    messages.clearMessages();
    if (next.name === view.name) window.scrollTo(0, 0);
    setView(next);
  }

  function pageTitle() {
    if (view.name === 'home') return '校园动态';
    if (view.name === 'announcements') return '公告';
    if (view.name === 'community') return '消息';
    if (view.name === 'boards') return '板块';
    if (view.name === 'bookmarks') return '我的收藏';
    if (view.name === 'profile' || view.name === 'login') return me ? '我的' : '登录';
    if (view.name === 'settings') return '设置';
    if (view.name === 'notifications') return '通知';
    if (view.name === 'search') return '搜索';
    if (view.name === 'board') return view.board.name;
    if (view.name === 'thread') return '动态';
    if (view.name === 'register' || view.name === 'registrationSubmitted') return '注册';
    return 'WFLA';
  }

  function openNotifications() {
    void actions.loadNotifications();
    go({ name: 'notifications' });
  }

  function openNotification(item: NotificationItem) {
    void actions.markNotificationRead(item.id);
    const thread = item.link.match(/^\/threads\/([\w-]+)/);
    if (thread) void actions.openThread(thread[1]);
    else if (item.type === 'announcement') go({ name: 'announcements' });
  }

  function AuthPanel() {
    return (
      <section className="x-auth x-onboarding">
        <h1>登录{site.forum_name}</h1>
        {dialog === 'compose' && <p>登录后继续发布动态</p>}
        <form onSubmit={actions.login} className="x-form">
          <label>
            <span>学号或用户名</span>
            <input
              autoFocus
              value={forms.username}
              onChange={(event) => forms.setUsername(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </label>
          <label>
            <span>密码</span>
            <input
              type="password"
              value={forms.password}
              onChange={(event) => forms.setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <button className="x-primary" type="submit" disabled={forms.loginPending}>
            {forms.loginPending ? '正在登录…' : '登录'}
          </button>
        </form>
        {(providers.microsoft || providers.github) && (
          <div className="x-auth-providers">
            {providers.microsoft && <a href={`${site.api_origin}/api/v1/auth/microsoft/login`}>Microsoft 登录</a>}
            {providers.github && <a href={`${site.api_origin}/api/v1/auth/github/login`}>GitHub 登录</a>}
          </div>
        )}
        {site.registration_enabled && (
          <button className="x-text-button" type="button" onClick={() => go({ name: 'register' })}>
            使用邀请码注册
          </button>
        )}
      </section>
    );
  }

  function compose() {
    if (!draft || !forms.composeBoard)
      forms.setComposeBoard(activeBoard?.slug ?? (data.boards.length === 1 ? data.boards[0].slug : ''));
    messages.clearMessages();
    setDialog('compose');
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (postingRef.current) return;
    postingRef.current = true;
    setPosting(true);
    try {
      if (await actions.createThread(event)) {
        setDialog(null);
        setMode('latest');
        if (!home && activeBoard?.slug !== forms.composeBoard) setView({ name: 'home' });
        window.scrollTo(0, 0);
      }
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  }

  function composer() {
    return (
      <form className="x-form x-post-form" onSubmit={publish}>
        <h1>发布动态</h1>
        <fieldset disabled={posting}>
          <label>
            发布到
            <select
              value={forms.composeBoard}
              onChange={(event) => forms.setComposeBoard(event.target.value)}
              required
            >
              <option value="">选择板块</option>
              {data.boards.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            标题
            <input
              autoFocus
              value={forms.newTitle}
              onChange={(event) => forms.setNewTitle(event.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
          </label>
          <label>
            正文
            <textarea
              rows={6}
              placeholder="支持 Markdown"
              value={forms.newContent}
              onChange={(event) => forms.setNewContent(event.target.value)}
              maxLength={10000}
              required
            />
          </label>
          <footer>
            <span>{forms.newContent.length} / 10000</span>
            <button type="button" onClick={closeDialog}>
              收起
            </button>
            <button
              className="x-primary"
              disabled={
                posting || !forms.composeBoard || forms.newTitle.trim().length < 2 || !forms.newContent.trim()
              }
            >
              {posting ? '正在发布…' : '发布'}
            </button>
          </footer>
        </fieldset>
      </form>
    );
  }
  function launch() {
    if (!data.boards.length && !data.initialLoading) return null;
    return (
      <button className="x-primary launch" aria-label={draft ? '继续编辑' : '发布动态'} onClick={compose}>
        <Icon name="edit" />
        <span>{draft ? '继续编辑' : '发布动态'}</span>
      </button>
    );
  }
  function feed() {
    const items = activeBoard ? data.threads : data.feed;
    return (
      <>
        <div className="feed-tools">
          <header>
            <h1>{pageTitle()}</h1>{' '}
            <select
              aria-label="按板块浏览"
              value={activeBoard?.slug ?? ''}
              onChange={(event) => {
                const board = data.boards.find((b) => b.slug === event.target.value);
                go(board ? { name: 'board', board } : { name: 'home' });
              }}
            >
              <option value="">全部板块</option>
              {data.boards.map((b) => (
                <option key={b.id} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </header>
          <div role="group" aria-label="筛选动态">
            {filters.map(([key, label]) => (
              <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
        {activeBoard?.description && <p className="board-intro">{activeBoard.description}</p>}
        {!!data.boards.length && (
          <button className="quick-compose" onClick={compose}>
            {me ? (
              <Avatar
                name={forms.profile?.nickname || me.real_name}
                src={forms.profile?.avatar_data_url}
                size={44}
              />
            ) : (
              <span className="guest-avatar">
                <Icon name="user" size={24} />
              </span>
            )}
            <span>{draft ? forms.newTitle || forms.newContent : '校园里有什么新鲜事？'}</span>
            <strong>{draft ? '继续编辑' : '发动态'}</strong>
          </button>
        )}
        {mode !== 'latest' && (
          <p className="filter-note">
            {mode === 'popular' ? '按已加载动态的回复和点赞总数排序' : '只显示已加载动态中还没有回复的帖子'}
          </p>
        )}
        {data.initialLoading || data.boardLoading ? (
          <p role="status">正在加载动态…</p>
        ) : (
          <Timeline
            {...timeline}
            items={filterFeed(items, mode)}
            empty={mode === 'unanswered' ? '当前没有待回复的动态' : '暂无动态'}
          />
        )}
        {!activeBoard && data.feedCursor && (
          <button className="x-load" onClick={() => void actions.loadMoreFeed()} disabled={data.feedBusy}>
            {data.feedBusy ? '正在加载…' : '加载更多'}
          </button>
        )}
      </>
    );
  }

  function Announcements() {
    return (
      <>
        {!data.announcements.length ? (
          <Empty icon="notice" title="暂无公告" body="认证账号发布的重要通知会显示在这里。" />
        ) : (
          data.announcements.map((item) => (
            <article key={item.id} id={`note-${item.id}`} className={`x-announcement ${item.level}`}>
              <div className="x-announcement-icon">
                <Icon name="shield" size={20} />
              </div>
              <div>
                <header>
                  <b>{item.author_real_name}</b>
                  <span className="x-verified">
                    <Icon name="shield" size={15} />
                  </span>
                  <em>{ui.levelLabel[item.level] || item.level}</em>
                  <time>{helpers.formatDate(item.starts_at)}</time>
                </header>
                <h2>{item.title}</h2>
                <div className="x-rich" dangerouslySetInnerHTML={{ __html: item.content_html }} />
              </div>
            </article>
          ))
        )}
      </>
    );
  }

  function UserPage() {
    if (!me) return AuthPanel();
    return (
      <>
        <section className="x-profile-hero">
          <div className="x-profile-cover" />
          <div className="x-profile-main">
            <Avatar
              name={forms.profile?.nickname || me.real_name}
              src={forms.profile?.avatar_data_url}
              size={84}
            />
            <button type="button" onClick={() => go({ name: 'settings' })}>
              编辑个人资料
            </button>
            <h1>{forms.profile?.nickname || me.real_name}</h1>
            <p>@{me.username}</p>
            <div>
              <span>{me.real_name}</span>
              {me.enrollment_year && <span>{me.enrollment_year} 入学</span>}
              <span>{ui.roleLabel[me.role] || me.role}</span>
            </div>
          </div>
        </section>
        {site.registration_enabled && me.status === 'active' && <PeerInvites key={me.id} />}
        {isAdmin && (
          <div className="x-compose-launch">
            <button type="button" className="x-secondary" onClick={() => go({ name: 'admin', tab: 'users' })}>
              <Icon name="shield" size={18} />
              管理后台
            </button>
          </div>
        )}
        <div className="x-tabs">
          <button
            type="button"
            className={profileTab === 'posts' ? 'active' : ''}
            onClick={() => setProfileTab('posts')}
          >
            我发布的
          </button>
          <button
            type="button"
            className={profileTab === 'saved' ? 'active' : ''}
            onClick={() => {
              setProfileTab('saved');
              void actions.loadBookmarks();
            }}
          >
            收藏
          </button>
        </div>
        <Timeline
          {...timeline}
          items={profileTab === 'posts' ? ownThreads : data.bookmarks}
          empty={profileTab === 'posts' ? '当前已加载的动态中没有你的帖子' : '还没有收藏'}
        />
        {profileTab === 'posts' && data.feedCursor && (
          <button className="x-load" disabled={data.feedBusy} onClick={() => void actions.loadMoreFeed()}>
            加载更早的动态
          </button>
        )}
      </>
    );
  }

  function Settings() {
    if (!me) return AuthPanel();
    const preferenceLabel =
      site.skin_preference_status === 'saving'
        ? '正在同步…'
        : site.skin_preference_status === 'error'
          ? '已在本机应用，云端同步失败'
          : site.skin_preference_status === 'saved'
            ? '已保存到账号'
            : '正在使用默认主题';
    return (
      <div className="x-settings">
        <section>
          <header>
            <span>
              <Icon name="user" />
            </span>
            <div>
              <h2>个人资料</h2>
              <p>修改社区中展示的头像与昵称</p>
            </div>
          </header>
          <form className="x-form" onSubmit={actions.saveProfile}>
            <div className="x-avatar-editor">
              <Avatar
                name={forms.profileForm.nickname || me.real_name}
                src={forms.profileForm.avatar_data_url}
                size={72}
              />
              <label className="x-file">
                选择头像
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (file.size > 256 * 1024) {
                      messages.setError('头像文件不能超过 256KB');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () =>
                      forms.setProfileForm((current) => ({ ...current, avatar_data_url: String(reader.result) }));
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            <label>
              <span>昵称</span>
              <input
                maxLength={24}
                value={forms.profileForm.nickname}
                onChange={(event) =>
                  forms.setProfileForm((current) => ({ ...current, nickname: event.target.value }))
                }
                required
              />
            </label>
            <div className="x-settings-actions">
              <button type="submit" className="x-primary">
                保存修改
              </button>
              {forms.profileForm.avatar_data_url && (
                <button
                  type="button"
                  onClick={() => forms.setProfileForm((current) => ({ ...current, avatar_data_url: null }))}
                >
                  移除头像
                </button>
              )}
            </div>
          </form>
        </section>
        <section>
          <header>
            <span>
              <Icon name="settings" />
            </span>
            <h2>界面主题</h2>
          </header>
          <div className="x-theme-grid" role="radiogroup" aria-label="界面主题">
            {site.skins.map((skin) => {
              const selected = site.active_skin === skin.id;
              return (
                <button
                  key={skin.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`x-theme-option ${selected ? 'active' : ''}`}
                  onClick={() => site.setSkin(skin.id)}
                >
                  <span className={`x-theme-preview ${skin.id === 'claude' ? 'claude' : 'x'}`} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    <b>{skin.name}</b>
                  </span>
                  <em>{selected ? '已启用' : '切换'}</em>
                </button>
              );
            })}
          </div>
          {(site.skin_preference_status === 'saving' || site.skin_preference_status === 'error') && (
            <p className="x-feedback" role="status">
              {preferenceLabel}
            </p>
          )}
          <details className="x-disclosure">
            <summary>关于主题同步</summary>
            <p>{preferenceLabel}。选择的主题可随账号在其他设备上使用。</p>
          </details>
        </section>
        {isAdmin && (me.role === 'admin' || me.role === 'owner') && (
          <section className="x-management-settings">
            <header>
              <span>
                <Icon name="shield" />
              </span>
              <div>
                <h2>管理工作台</h2>
                <p>审核校园账号、处理举报与管理邀请</p>
              </div>
            </header>
            <div className="x-management-actions">
              <button type="button" className="x-secondary" onClick={() => go({ name: 'admin', tab: 'users' })}>
                账号审核
              </button>
              <button
                type="button"
                className="x-secondary"
                onClick={() => go({ name: 'admin', tab: 'invitations' })}
              >
                学生 / 教师邀请
              </button>
            </div>
          </section>
        )}
        <section>
          <header>
            <span>
              <Icon name="shield" />
            </span>
            <div>
              <h2>账号</h2>
              <p>
                {me.real_name} · {me.enrollment_year && `${me.enrollment_year} 入学 · `}
                {ui.roleLabel[me.role] || me.role}
              </p>
            </div>
          </header>
          <button type="button" className="x-danger-button" onClick={() => void actions.logout()}>
            <Icon name="logout" size={18} />
            退出登录
          </button>
        </section>
      </div>
    );
  }

  function BoardIndex() {
    return data.boards.length ? (
      <>
        <div className="x-board-intro">
          <h2>找到你的校园空间</h2>
        </div>
        <ul className="x-board-list">
          {data.boards.map((board) => (
            <li key={board.id}>
              <button type="button" onClick={() => go({ name: 'board', board })}>
                <span className="x-group-icon">
                  <Icon name="group" size={20} />
                </span>
                <span>
                  <b>{board.name}</b>
                  {board.description && <span>{board.description}</span>}
                </span>
                <Icon name="arrow" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </>
    ) : (
      <Empty icon="group" title="暂无板块" body="" />
    );
  }

  function SearchPage() {
    const results = data.searchResults;
    return (
      <>
        <form
          className="x-search-page"
          onSubmit={(event) => {
            event.preventDefault();
            void actions.searchForum(forms.searchQuery);
          }}
        >
          <Icon name="search" />
          <input
            ref={search}
            aria-label="搜索内容"
            autoFocus
            value={forms.searchQuery}
            onChange={(event) => forms.setSearchQuery(event.target.value)}
            placeholder="搜索动态、帖子或用户"
          />
          <button type="submit">搜索</button>
        </form>
        {data.searchBusy ? (
          <div className="x-community-empty">正在搜索…</div>
        ) : !results ? (
          <Empty icon="search" title="搜索 WFLA" body="输入关键词，查找校园中的内容与用户。" />
        ) : (
          <>
            <p role="status">
              「{data.searchResultQuery}」 · {results.threads.length} 条动态，{results.posts.length} 条回复，
              {results.users.length} 位用户
            </p>
            {results.threads.length > 0 && <Timeline {...timeline} items={results.threads} />}
            {results.posts.length > 0 && (
              <section className="x-search-posts">
                <h2>回复</h2>
                {results.posts.map((post) => (
                  <button key={post.id} type="button" onClick={() => void actions.openThread(post.thread_id)}>
                    <b>{post.thread_title}</b>
                    <small>打开话题</small>
                  </button>
                ))}
              </section>
            )}
            {results.users.length > 0 && (
              <section className="x-search-users">
                <h2>用户</h2>
                {results.users.map((user) => (
                  <div key={user.id}>
                    <Avatar name={user.real_name} size={38} />
                    <span>
                      <b>{user.nickname && user.nickname !== user.real_name ? user.nickname + ' · ' : ''}{user.real_name}</b>
                      {user.enrollment_year && <small>{user.enrollment_year} 入学</small>}
                    </span>
                  </div>
                ))}
              </section>
            )}
            {results.threads.length === 0 && results.posts.length === 0 && results.users.length === 0 && (
              <Empty icon="search" title="没有相关结果" body="尝试使用不同的关键词。" />
            )}
          </>
        )}
      </>
    );
  }
  function Notifications() {
    const unread = data.notifications.filter((item) => !item.is_read).length;
    return (
      <>
        <div className="x-action-header">
          <span>{unread} 条未读</span>
          {unread > 0 && (
            <button type="button" onClick={() => void actions.markAllNotificationsRead()}>
              全部已读
            </button>
          )}
        </div>
        {!data.notifications.length ? (
          <Empty icon="bell" title="暂无通知" body="回复、公告和系统提醒会显示在这里。" />
        ) : (
          data.notifications.map((item) => (
            <button
              key={item.id}
              className={item.is_read ? 'x-notification read' : 'x-notification'}
              type="button"
              onClick={() => openNotification(item)}
            >
              <span>
                <Icon name={item.type === 'announcement' ? 'notice' : 'bell'} />
              </span>
              <div>
                <b>{item.title}</b>
                <p>{item.body}</p>
                <small>{helpers.formatDate(item.created_at)}</small>
              </div>
            </button>
          ))
        )}
      </>
    );
  }

  function content() {
    if (view.name === 'register')
      return site.registration_enabled ? (
        <Registration forum={forum} />
      ) : (
        <Empty icon="user" title="注册暂未开放" body="请联系管理组获取账号。" />
      );
    if (view.name === 'registrationSubmitted')
      return (
        <RegistrationReceipt
          activated={Boolean(view.activated)}
          loginName={view.loginName}
          isTeacher={view.isTeacher}
          onContinue={() => go({ name: 'profile' })}
        />
      );
    if (auth) return AuthPanel();
    switch (view.name) {
      case 'home':
      case 'board':
        return feed();
      case 'boards':
        return BoardIndex();
      case 'announcements':
        return Announcements();
      case 'settings':
        return Settings();
      case 'profile':
      case 'login':
        return UserPage();
      case 'bookmarks':
        return <Timeline {...timeline} items={data.bookmarks} empty="还没有收藏的动态" />;
      case 'thread':
        return <ThreadDetail {...timeline} thread={view.thread} />;
      case 'community':
        return <Community forum={forum} />;
      case 'notifications':
        return Notifications();
      case 'search':
        return SearchPage();
      default:
        return null;
    }
  }

  function nav(items: readonly (typeof links)[number][] = links) {
    return items.map(([name, label, icon]) => {
      const current = name === view.name || (name === 'boards' && activeBoard);
      return (
        <button
          key={name}
          aria-label={label}
          title={label}
          aria-current={current ? 'page' : undefined}
          onClick={() => go({ name })}
        >
          <Icon name={icon} size={20} />
          <span>{label}</span>
          {name === 'community' && data.chatUnreadCount > 0 && <b>{data.chatUnreadCount}</b>}
        </button>
      );
    });
  }

  function sidebar() {
    return (
      <aside className="bulletin">
        {canRead && !searching && (
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              void actions.searchForum(forms.searchQuery);
            }}
          >
            <button aria-label="搜索">
              <Icon name="search" size={20} />
            </button>
            <input
              ref={search}
              aria-label="搜索校园"
              placeholder="搜索校园…"
              value={forms.searchQuery}
              onChange={(event) => forms.setSearchQuery(event.target.value)}
            />
            <kbd>/</kbd>
          </form>
        )}
        {view.name !== 'announcements' && (
          <section className="notices">
            <header>
              <h2>校园公告</h2>
            </header>
            {data.announcements.slice(0, 3).map((note) => (
              <button
                className="note-link"
                key={note.id}
                onClick={() => {
                  go({ name: 'announcements' });
                  requestAnimationFrame(() => document.getElementById('note-' + note.id)?.scrollIntoView());
                }}
              >
                <b>{note.title}</b>
                <time>{helpers.formatDate(note.starts_at).slice(5, 10)}</time>
              </button>
            ))}
            {!data.announcements.length && <p>{data.initialLoading ? '正在加载…' : '暂无公告'}</p>}
            <button className="see-more" aria-label="全部公告" onClick={() => go({ name: 'announcements' })}>
              查看全部公告
            </button>
          </section>
        )}
        {!!data.boards.length && view.name !== 'boards' && (
          <section>
            <header>
              <h2>校园板块</h2>
              <button aria-label="所有板块" onClick={() => go({ name: 'boards' })}>
                <Icon name="arrow" />
              </button>
            </header>
            {data.boards.slice(0, 6).map((board) => (
              <button
                className="board-link"
                key={board.id}
                aria-current={activeBoard?.id === board.id ? 'page' : undefined}
                onClick={() => go({ name: 'board', board })}
              >
                <span className="topic-icon">
                  <Icon name={boardIcon(board.name)} size={20} />
                </span>
                <b>{board.name}</b>
                <Icon name="back" size={18} />
              </button>
            ))}
          </section>
        )}
      </aside>
    );
  }

  function brand() {
    return (
      <button className="brand" aria-label={site.forum_name} onClick={() => go({ name: 'home' })}>
        <img src="/wfla-school-logo.png" alt="WFLA 校徽" />
        <span>
          <strong>世外墙</strong>
          <small>WFLA Wall</small>
        </span>
      </button>
    );
  }

  function personalNav() {
    return (
      <>
        <button
          aria-label="搜索"
          title="搜索"
          aria-current={searching ? 'page' : undefined}
          onClick={() => go({ name: 'search' })}
        >
          <Icon name="search" />
          <span>搜索</span>
        </button>
        {me && (
          <>
            <button
              aria-label="通知"
              title="通知"
              className="bell"
              aria-current={view.name === 'notifications' ? 'page' : undefined}
              onClick={openNotifications}
            >
              <Icon name="bell" />
              <span>通知</span>
              {data.notifications.some((n) => !n.is_read) && <i />}
            </button>
            <button
              aria-label="设置"
              title="设置"
              aria-current={view.name === 'settings' ? 'page' : undefined}
              onClick={() => go({ name: 'settings' })}
            >
              <Icon name="settings" />
              <span>设置</span>
            </button>
            {isAdmin && (
              <button
                className="x-mobile-admin"
                aria-label="管理后台"
                title="管理后台"
                onClick={() => go({ name: 'admin', tab: 'users' })}
              >
                <Icon name="shield" />
                <span>管理</span>
              </button>
            )}
          </>
        )}
      </>
    );
  }

  const single = view.name === 'community' && !!me;
  const feedback = messages.error || messages.success;
  const signIn = (
    <button className="signin" onClick={onboarding || auth ? () => go({ name: 'login' }) : login}>
      <Icon name="user" size={20} />
      登录
    </button>
  );
  return (
    <div className="x-app">
      <div className={'layout' + (single ? ' single' : '')}>
        <aside className="rail">
          {brand()}
          <nav aria-label="论坛导航">
            {nav()}
            {me && (
              <button
                aria-label="我的收藏"
                title="收藏"
                aria-current={view.name === 'bookmarks' ? 'page' : undefined}
                onClick={() => go({ name: 'bookmarks' })}
              >
                <Icon name="bookmark" />
                <span>收藏</span>
              </button>
            )}
            {me && (
              <button
                aria-label="我的主页"
                title="我的主页"
                aria-current={view.name === 'profile' ? 'page' : undefined}
                onClick={() => go({ name: 'profile' })}
              >
                <Icon name="user" />
                <span>我的主页</span>
              </button>
            )}
            {personalNav()}
          </nav>
          {canRead && !onboarding && launch()}
          <div className="rail-account">
            {me ? (
              <button aria-label="账号设置" onClick={() => go({ name: 'settings' })}>
                <Avatar
                  name={forms.profile?.nickname || me.real_name}
                  src={forms.profile?.avatar_data_url}
                  size={42}
                />
                <span>
                  <b>{forms.profile?.nickname || me.real_name}</b>
                  <small>
                    {me.real_name} · {ui.roleLabel[me.role]}
                  </small>
                </span>
                <Icon name="more" />
              </button>
            ) : (
              signIn
            )}
          </div>
        </aside>
        <main className={auth || onboarding ? 'account' : ''}>
          <header className="mobile-bar">
            {brand()}
            <div>
              {personalNav()}
              {!me && !auth && signIn}
            </div>
          </header>
          {!home && !activeBoard && !auth && !onboarding && view.name !== 'thread' && (
            <header className="page-heading">
              <h1>{pageTitle()}</h1>
            </header>
          )}
          {content()}
        </main>
        {!single && canRead && !onboarding && sidebar()}
      </div>
      {!onboarding && (
        <>
          <nav className="x-mobile-nav" aria-label="论坛导航">
            {nav(links.slice(0, 2))}
            {canRead && !auth && launch()}
            {nav(links.slice(2))}
            {me && (
              <button
                onClick={() => go({ name: 'profile' })}
                aria-current={view.name === 'profile' ? 'page' : undefined}
              >
                <Avatar
                  name={forms.profile?.nickname || me.real_name}
                  src={forms.profile?.avatar_data_url}
                  size={26}
                />
                <span>我的</span>
              </button>
            )}
          </nav>
        </>
      )}
      {data.reportTarget && <ReportDialog forum={forum} />}
      {hasDialog && (
        <Modal title={me ? '发布动态' : '登录'} close={closeDialog} busy={posting || forms.loginPending}>
          {me ? data.boards.length ? composer() : <p>暂无可发布的板块</p> : AuthPanel()}
          {messages.error && <p role="alert">{messages.error}</p>}
        </Modal>
      )}
      {!hasDialog && !onboarding && feedback && (
        <div className="flash">
          <span role={messages.error ? 'alert' : 'status'}>{feedback}</span>
          <button aria-label="关闭提示" onClick={messages.clearMessages}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}

function ReportDialog({ forum }: { forum: SkinContext }) {
  const { actions, data } = forum;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const kind = data.reportTarget!.target_type;
  const title = '举报' + { thread: '动态', post: '回复', user: '用户', message: '消息' }[kind];
  return (
    <Modal title={title} close={actions.cancelReport} busy={busy}>
      <form
        className="x-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const values = new FormData(event.currentTarget);
          const reason = String(values.get('reason')).trim();
          if (reason.length < 2) {
            setError('请用至少两个字说明原因');
            return;
          }
          setBusy(true);
          try {
            await actions.sendReport(reason, String(values.get('details')));
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <h1>{title}</h1>
        {kind === 'message' && <p>监管者可以查看这条消息附近的有限上下文。</p>}
        <fieldset disabled={busy}>
          <label>
            举报原因
            <input name="reason" minLength={2} maxLength={100} required autoFocus />
          </label>
          <label>
            补充说明（选填）
            <textarea name="details" maxLength={1000} rows={4} />
          </label>
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={actions.cancelReport}>
              取消
            </button>
            <button type="submit" className="x-primary">
              {busy ? '提交中…' : '提交举报'}
            </button>
          </footer>
        </fieldset>
      </form>
    </Modal>
  );
}
