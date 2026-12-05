import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Board, ChatUser, NotificationItem, SkinContext, Thread, View } from '../contract';
import { Registration, RegistrationReceipt } from './Registration';
import './x.css';

type IconName = 'home' | 'notice' | 'community' | 'user' | 'search' | 'settings' | 'bell' | 'bookmark' | 'reply' | 'heart' | 'more' | 'back' | 'send' | 'group' | 'edit' | 'shield' | 'logout' | 'trash';

function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="M3 10.8 12 3l9 7.8"/><path d="M5.5 9.7V21h13V9.7M9 21v-6h6v6"/></>,
    notice: <><path d="M4 13V9l13-5v14L4 13Z"/><path d="m7 14 1.5 6h3L10 13M20 8v6"/></>,
    community: <><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0M14 15a4.5 4.5 0 0 1 6.5 4"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.55V21h-4v-.08A1.7 1.7 0 0 0 8.95 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.58 15 1.7 1.7 0 0 0 3.03 14H3v-4h.03A1.7 1.7 0 0 0 4.6 8.95a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 8.97 4.6 1.7 1.7 0 0 0 10 3.03V3h4v.03a1.7 1.7 0 0 0 1.05 1.57 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06a1.7 1.7 0 0 0-.34 1.88A1.7 1.7 0 0 0 20.97 10H21v4h-.03A1.7 1.7 0 0 0 19.4 15Z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z"/>,
    reply: <><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/></>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    back: <><path d="m15 18-6-6 6-6"/></>,
    send: <><path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/></>,
    group: <><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></>,
    edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/></>,
    logout: <><path d="M10 4H4v16h6M14 8l4 4-4 4M18 12H8"/></>,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/></>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function initials(value?: string) {
  const name = value?.trim() || 'W';
  return name.length > 2 ? name.slice(-2) : name;
}

function Avatar({ name, src, size = 44 }: { name?: string; src?: string | null; size?: number }) {
  return <span className="x-avatar" style={{ width: size, height: size }} aria-hidden="true">
    {src ? <img src={src} alt="" /> : initials(name)}
  </span>;
}

function Empty({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return <div className="x-empty"><span><Icon name={icon} size={28}/></span><h2>{title}</h2>{body && <p>{body}</p>}</div>;
}

export default function XSkin({ forum }: { forum: SkinContext }) {
  const { site, session, data, forms, messages, actions, view, setView, helpers, ui } = forum;
  const { me, providers, isAdmin, isStaff } = session;
  const [profileTab, setProfileTab] = useState<'posts' | 'saved'>('posts');
  const [composeLocation, setComposeLocation] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const postingRef = useRef(false);
  const composeTitle = useRef<HTMLInputElement>(null);
  const [groupDialog, setGroupDialog] = useState<'create' | 'info' | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [groupAnnouncement, setGroupAnnouncement] = useState('');
  const [groupNickname, setGroupNickname] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [groupCandidates, setGroupCandidates] = useState<ChatUser[]>([]);
  const [selectedGroupUsers, setSelectedGroupUsers] = useState<string[]>([]);
  const [groupSearchBusy, setGroupSearchBusy] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const activeBoard = view.name === 'board' ? view.board : null;
  const activeThread = view.name === 'thread' ? view.thread : null;
  const bookmarkedIds = useMemo(() => new Set(data.bookmarks.map(item => item.id)), [data.bookmarks]);
  const ownThreads = useMemo(() => me ? data.feed.filter(item => item.author_id === me.id) : [], [data.feed, me]);
  const directConversations = useMemo(() => data.conversations.filter(item => item.type === 'direct'), [data.conversations]);
  const groupConversations = useMemo(() => data.conversations.filter(item => item.type === 'group'), [data.conversations]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [data.activeConversation?.id, data.chatMessages.length]);

  useEffect(() => {
    if (groupDialog !== 'info' || data.activeConversation?.type !== 'group') return;
    setGroupName(data.activeConversation.title);
    setGroupDescription(data.activeConversation.description || '');
    setGroupAnnouncement(data.activeConversation.announcement || '');
    setGroupNickname(data.activeConversation.member?.group_nickname || '');
  }, [groupDialog, data.activeConversation?.id]);

  function go(next: View) {
    setView(next);
    messages.clearMessages();
  }

  function pageTitle() {
    if (view.name === 'home') return '校园动态';
    if (view.name === 'announcements') return '公告';
    if (view.name === 'community') return '消息';
    if (view.name === 'boards') return '板块';
    if (view.name === 'profile' || view.name === 'bookmarks' || view.name === 'login') return me ? '我的' : '登录';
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
    void actions.markNotificationRead(item.id).then(() => {
      const thread = item.link.match(/^\/threads\/([^/?#]+)/);
      if (thread) void actions.openThread(decodeURIComponent(thread[1]));
      else if (item.type === 'announcement') go({ name: 'announcements' });
    });
  }

  function AuthPanel() {
    return <section className="x-auth x-onboarding">
      <h1>登录{site.forum_name}</h1>
      <form onSubmit={actions.login} className="x-form">
        <label><span>学号或用户名</span><input value={forms.username} onChange={event => forms.setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required/></label>
        <label><span>密码</span><input type="password" value={forms.password} onChange={event => forms.setPassword(event.target.value)} autoComplete="current-password" required/></label>
        <button className="x-primary" type="submit" disabled={forms.loginPending}>{forms.loginPending ? '正在登录…' : '登录'}</button>
      </form>
      {(providers.microsoft || providers.github) && <div className="x-auth-providers">
        {providers.microsoft && <a href={`${site.api_origin}/api/v1/auth/microsoft/login`}>Microsoft 登录</a>}
        {providers.github && <a href={`${site.api_origin}/api/v1/auth/github/login`}>GitHub 登录</a>}
      </div>}
      {site.registration_enabled && <button className="x-text-button" type="button" onClick={() => go({ name: 'register' })}>使用邀请码注册</button>}
    </section>;
  }

  function FeedCard({ thread }: { thread: Thread }) {
    const ownProfile = thread.author_id === me?.id ? forms.profile : null;
    const name = ownProfile?.nickname || thread.author?.nickname || thread.author?.real_name || thread.author?.username || 'WFLAer';
    const avatar = ownProfile?.avatar_data_url || thread.author?.avatar_data_url;
    const verified = ['owner', 'admin', 'moderator'].includes(thread.author?.role || '');
    const bookmarked = bookmarkedIds.has(thread.id);
    return <article className="x-post" key={thread.id}>
      <Avatar name={name} src={avatar}/>
      <div className="x-post-content">
        <header>
          <b>{name}</b>{verified && <span className="x-verified" title="认证账号"><Icon name="shield" size={15}/></span>}
          <time dateTime={thread.created_at}>{helpers.formatDate(thread.created_at)}</time>
          {thread.is_pinned && <em>置顶</em>}
        </header>
        {thread.board && <div className="x-post-board">{thread.board.name}</div>}
        <h2 className="x-post-title"><button type="button" className="x-post-open" onClick={() => void actions.openThread(thread.id)}>{thread.title}</button></h2>
        {thread.preview_html && <div className="x-post-preview" dangerouslySetInnerHTML={{ __html: thread.preview_html }}/>}
        <footer>
          <button type="button" onClick={() => void actions.openThread(thread.id)} aria-label="查看回复"><Icon name="reply" size={19}/><span>{thread.reply_count}</span></button>
          <button type="button" className={thread.liked_by_me ? 'liked' : ''} aria-pressed={thread.liked_by_me} onClick={() => void actions.likeThread(thread.id)} aria-label={`${thread.liked_by_me ? '取消点赞' : '点赞'}，当前 ${thread.like_count} 个赞`}><Icon name="heart" size={19}/><span>{thread.like_count}</span></button>
          <button type="button" className={bookmarked ? 'active' : ''} onClick={() => void actions.toggleBookmark(thread.id, bookmarked)} aria-label={bookmarked ? '取消收藏' : '收藏'}><Icon name="bookmark" size={19}/></button>
          {me && (thread.author_id === me.id || isStaff) && <button type="button" className="x-delete-action" onClick={() => void actions.deleteThread(thread.id)} aria-label="删除动态"><Icon name="trash" size={18}/><span>删除</span></button>}
          <span className="x-views">{thread.view_count} 浏览</span>
        </footer>
      </div>
    </article>;
  }

  function Timeline({ items, emptyTitle = '这里还没有内容', emptyBody = '新的校园动态会出现在这里。' }: { items: Thread[]; emptyTitle?: string; emptyBody?: string }) {
    if (!items.length) return <Empty icon="edit" title={emptyTitle} body={emptyBody}/>;
    return <>{items.map(item => FeedCard({ thread: item }))}</>;
  }

  function openComposer(board?: Board) {
    const hasDraft = Boolean(forms.newTitle || forms.newContent);
    if (!hasDraft || !forms.composeBoard) forms.setComposeBoard(board?.slug ?? (data.boards.length === 1 ? data.boards[0].slug : ''));
    setComposeLocation(board?.slug ?? '');
    if (!board && view.name !== 'home') go({ name: 'home' });
    requestAnimationFrame(() => composeTitle.current?.focus());
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (postingRef.current) return;
    postingRef.current = true;
    setPosting(true);
    try {
      if (await actions.createThread(event)) setComposeLocation(null);
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  }

  function Composer({ board }: { board?: Board }) {
    if (!me || !data.boards.length) return null;
    if (composeLocation !== (board?.slug ?? '')) return <div className="x-compose-launch"><button className="x-primary" type="button" onClick={() => openComposer(board)}><Icon name="edit" size={18}/>{forms.newTitle || forms.newContent ? '继续写动态' : '发动态'}</button></div>;
    return <form className="x-form x-post-form" onSubmit={publish}>
      <fieldset disabled={posting}>
        <label><span>发布到</span><select value={forms.composeBoard} onChange={event => forms.setComposeBoard(event.target.value)} required><option value="">选择板块</option>{data.boards.map(item => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
        <label><span>标题</span><input ref={composeTitle} value={forms.newTitle} onChange={event => forms.setNewTitle(event.target.value)} minLength={2} maxLength={120} required/></label>
        <div className="x-field"><label htmlFor="x-post-content"><span>正文</span></label><textarea id="x-post-content" rows={4} value={forms.newContent} onChange={event => forms.setNewContent(event.target.value)} maxLength={10000} required/></div>
        {messages.error && <p className="x-feedback error" role="alert">{messages.error}</p>}
        <div className="x-post-form-actions"><button className="x-secondary" type="button" onClick={() => { setComposeLocation(null); messages.clearMessages(); }}>收起</button><button type="submit" className="x-primary" disabled={posting}>{posting ? '正在发布…' : '发布'}</button></div>
      </fieldset>
    </form>;
  }

  function Home() {
    return <>{!me && <div className="x-compose-launch"><button type="button" className="x-secondary" onClick={() => go({ name: 'profile' })}>登录参与讨论</button></div>}{Composer({})}{Timeline({ items: data.feed })}{data.feedCursor && <div className="x-load"><button type="button" onClick={() => void actions.loadMoreFeed()} disabled={data.feedBusy}>{data.feedBusy ? '正在加载…' : '加载更多'}</button></div>}</>;
  }

  function Announcements() {
    return <>
      {!data.announcements.length ? <Empty icon="notice" title="暂无公告" body="认证账号发布的重要通知会显示在这里。"/> : data.announcements.map(item => <article key={item.id} className={`x-announcement ${item.level}`}>
        <div className="x-announcement-icon"><Icon name="shield" size={20}/></div><div><header><b>{item.author_real_name}</b><span className="x-verified"><Icon name="shield" size={15}/></span><em>{ui.levelLabel[item.level] || item.level}</em><time>{helpers.formatDate(item.starts_at)}</time></header><h2>{item.title}</h2><div className="x-rich" dangerouslySetInnerHTML={{ __html: item.content_html }}/></div>
      </article>)}</>;
  }

  function Community() {
    if (!me) return AuthPanel();
    const contacts = data.searchResults?.users.filter(user => user.id !== me.id) ?? [];
    const active = data.activeConversation;
    const unavailable = active?.blocked_by_me || active?.blocked_me || active?.counterpart?.status === 'banned' || active?.counterpart?.status === 'deleted';
    const myGroupRole = active?.type === 'group' ? active.member?.role : null;
    const canManageGroup = myGroupRole === 'owner' || myGroupRole === 'admin';
    const isGroupOwner = myGroupRole === 'owner';
    const activeMemberIds = new Set(active?.members?.map(member => member.user_id) ?? []);

    function resetGroupPicker() {
      setGroupSearch('');
      setGroupCandidates([]);
      setSelectedGroupUsers([]);
    }

    function openCreateGroup() {
      setGroupName('');
      setGroupDescription('');
      setGroupAnnouncement('');
      resetGroupPicker();
      setGroupDialog('create');
    }

    async function findGroupUsers(event?: React.FormEvent) {
      event?.preventDefault();
      setGroupSearchBusy(true);
      const found = await actions.searchChatUsers(groupSearch);
      setGroupCandidates(current => {
        const merged = new Map(current.map(user => [user.id, user]));
        found.forEach(user => merged.set(user.id, user));
        return [...merged.values()];
      });
      setGroupSearchBusy(false);
    }

    function toggleGroupUser(userId: string) {
      setSelectedGroupUsers(current => current.includes(userId)
        ? current.filter(id => id !== userId)
        : [...current, userId]);
    }

    async function submitCreateGroup(event: React.FormEvent) {
      event.preventDefault();
      const ok = await actions.createGroup({
        name: groupName,
        description: groupDescription,
        member_ids: selectedGroupUsers
      });
      if (ok) { setGroupDialog(null); resetGroupPicker(); }
    }

    async function inviteSelectedMembers() {
      const ids = selectedGroupUsers.filter(id => !activeMemberIds.has(id));
      if (!ids.length) return;
      const ok = await actions.addGroupMembers(ids);
      if (ok) resetGroupPicker();
    }

    const roleLabel = { owner: '群主', admin: '管理员', member: '成员' } as const;
    return <><div className="x-compose-launch"><button type="button" className="x-secondary" onClick={openCreateGroup}>创建群聊</button></div>
      <div className={active ? 'x-community has-active' : 'x-community'}>
        <section className="x-community-list">
          <header><h2>群聊</h2><span>{groupConversations.length}</span></header>
          {groupConversations.length ? groupConversations.map(item => <button key={item.id} type="button" className={active?.id === item.id ? 'x-community-row active' : 'x-community-row'} onClick={() => void actions.openConversation(item)}><span className="x-group-icon"><Icon name="group"/></span><span><b>{item.title}</b><small>{item.last_message?.status === 'deleted' ? '该消息已删除' : item.last_message?.content_markdown || item.description || '群成员交流'}</small></span>{item.unread_count > 0 && <i className="x-unread">{item.unread_count}</i>}</button>) : <div className="x-community-empty">暂无群聊，创建一个并邀请同学加入</div>}
          <header><h2>私信</h2><span>{directConversations.length}</span></header>
          {directConversations.map(item => <button key={item.id} type="button" className={active?.id === item.id ? 'x-community-row active' : 'x-community-row'} onClick={() => void actions.openConversation(item)}><Avatar name={item.counterpart?.nickname || item.counterpart?.real_name || item.title} src={item.counterpart?.avatar_data_url} size={40}/><span><b>{item.title}</b><small>{item.last_message?.status === 'deleted' ? '该消息已删除' : item.last_message?.content_markdown || '开始对话'}</small></span>{item.unread_count > 0 && <i className="x-unread">{item.unread_count}</i>}</button>)}
          {!directConversations.length && <div className="x-community-empty">还没有私信，搜索联系人开始对话</div>}
          <header><h2>查找联系人</h2></header>
          <form className="x-contact-search" onSubmit={event => { event.preventDefault(); void actions.searchForum(forms.searchQuery).then(() => setView({ name: 'community' })); }}><Icon name="search" size={18}/><input value={forms.searchQuery} onChange={event => forms.setSearchQuery(event.target.value)} placeholder="搜索姓名或用户名"/><button type="submit">搜索</button></form>
          {data.searchBusy ? <div className="x-community-empty">正在搜索…</div> : contacts.map(user => <button key={user.id} type="button" className="x-community-row" onClick={() => void actions.startDirectMessage(user.id)}><Avatar name={user.real_name} size={40}/><span><b>{user.real_name}</b><small>{user.enrollment_year && `${user.enrollment_year} 入学 · `}{ui.roleLabel[user.role] || user.role}</small></span><i>私信</i></button>)}
          {data.searchResultQuery && !data.searchBusy && !contacts.length && <div className="x-community-empty">未找到联系人</div>}
        </section>
        <section className="x-conversation">
          {active ? <>
            <header><button type="button" className="x-chat-back" aria-label="返回会话列表" onClick={actions.closeConversation}><Icon name="back" size={20}/></button>{active.type === 'direct' ? <Avatar name={active.counterpart?.nickname || active.counterpart?.real_name || active.title} src={active.counterpart?.avatar_data_url} size={38}/> : <span className="x-group-icon"><Icon name="group"/></span>}<div><b>{active.title}</b><small>{active.type === 'direct' ? `${active.counterpart?.enrollment_year || ''} 入学` : `${active.members?.length ?? 0} 位成员 · ${active.description || '群聊'}`}</small></div>{active.type === 'direct' && active.counterpart && <button type="button" className="x-chat-block" onClick={() => void actions.toggleChatBlock(active.counterpart!.id, active.blocked_by_me)}>{active.blocked_by_me ? '取消屏蔽' : '屏蔽'}</button>}{active.type === 'group' && <button type="button" className="x-chat-block" onClick={() => { resetGroupPicker(); setGroupDialog('info'); }}>群资料</button>}</header>
            {active.type === 'group' && active.announcement && <button type="button" className="x-group-announcement" onClick={() => setGroupDialog('info')}><b>群公告</b><span>{active.announcement}</span></button>}
            <div className="x-message-list">
              {data.chatNextCursor && <button type="button" className="x-load-older" disabled={data.chatBusy} onClick={() => void actions.loadOlderMessages()}>{data.chatBusy ? '正在加载…' : '加载更早消息'}</button>}
              {data.chatBusy && data.chatMessages.length === 0 ? <div className="x-community-empty">正在加载消息…</div> : data.chatMessages.length === 0 ? <Empty icon="send" title="尚未开始对话" body="发送第一条消息吧。"/> : data.chatMessages.map(item => { const groupMember = active.type === 'group' ? active.members?.find(member => member.user_id === item.sender_id) : null; const ownProfile = item.sender_id === me.id ? forms.profile : null; const senderName = groupMember?.group_nickname || ownProfile?.nickname || item.sender?.nickname || item.sender?.real_name || '已删除用户'; const senderAvatar = ownProfile?.avatar_data_url || item.sender?.avatar_data_url; return <article key={item.id} className={item.sender_id === me.id ? 'x-message own' : 'x-message'}><Avatar name={senderName} src={senderAvatar} size={32}/><div><header><b>{senderName}</b>{groupMember?.group_role !== 'member' && <em className="x-group-role">{roleLabel[groupMember?.group_role || 'member']}</em>}<time>{helpers.formatDate(item.created_at)}</time></header><div className={item.status === 'deleted' ? 'x-message-body deleted' : 'x-message-body'} dangerouslySetInnerHTML={{ __html: item.content_html }}/><footer>{item.sender_id === me.id && item.status === 'published' && <button type="button" onClick={() => void actions.deleteChatMessage(item.id)}>删除</button>}{item.sender_id !== me.id && item.status === 'published' && <button type="button" onClick={() => void actions.reportChatMessage(item.id)}>举报</button>}</footer></div></article>; })}
              <div ref={chatEndRef}/>
            </div>
            {unavailable && <div className="x-chat-unavailable">{active.blocked_by_me ? '你已屏蔽该用户，取消屏蔽后可继续发送。' : '当前无法向该用户发送消息。'}</div>}
            <form className="x-message-compose" onSubmit={actions.sendChatMessage}><input value={forms.chatDraft} onChange={event => forms.setChatDraft(event.target.value)} maxLength={2000} disabled={Boolean(unavailable)} placeholder={unavailable ? '当前无法发送消息' : active.type === 'group' ? `发送到 ${active.title}` : '发送私信'}/><span>{forms.chatDraft.length}/2000</span><button type="submit" disabled={Boolean(unavailable) || data.chatSending || !forms.chatDraft.trim()} aria-label="发送消息"><Icon name="send" size={18}/></button></form>
          </> : <Empty icon="community" title="选择一个会话" body="打开已有私信，或搜索联系人开始对话。"/>}
        </section>
      </div>
      {groupDialog === 'create' && <div className="x-group-modal-backdrop" onMouseDown={event => { if (event.currentTarget === event.target) setGroupDialog(null); }}><section className="x-group-modal" role="dialog" aria-modal="true" aria-labelledby="x-create-group-title"><header><div><small>NEW GROUP</small><h2 id="x-create-group-title">创建群聊</h2></div><button type="button" onClick={() => setGroupDialog(null)}>×</button></header><form onSubmit={submitCreateGroup}><label><span>群名称</span><input value={groupName} onChange={event => setGroupName(event.target.value)} minLength={2} maxLength={80} required placeholder="例如：机器人社项目组"/></label><label><span>群简介</span><textarea value={groupDescription} onChange={event => setGroupDescription(event.target.value)} maxLength={500} rows={2} placeholder="介绍这个群聊的用途"/></label>{renderGroupUserPicker()}<footer><span>已选择 {selectedGroupUsers.length} 人</span><button type="button" onClick={() => setGroupDialog(null)}>取消</button><button type="submit" className="x-primary" disabled={data.chatBusy || selectedGroupUsers.length === 0}>{data.chatBusy ? '创建中…' : '创建群聊'}</button></footer></form></section></div>}
      {groupDialog === 'info' && active?.type === 'group' && <div className="x-group-modal-backdrop" onMouseDown={event => { if (event.currentTarget === event.target) setGroupDialog(null); }}><section className="x-group-modal x-group-info" role="dialog" aria-modal="true" aria-labelledby="x-group-info-title"><header><div><small>GROUP PROFILE</small><h2 id="x-group-info-title">{active.title}</h2><p>{active.members?.length ?? 0} 位成员 · 我是{myGroupRole ? roleLabel[myGroupRole] : '成员'}</p></div><button type="button" onClick={() => setGroupDialog(null)}>×</button></header><div className="x-group-modal-scroll">{canManageGroup ? <section className="x-group-settings"><h3>群资料</h3><label><span>群名称</span><input value={groupName} onChange={event => setGroupName(event.target.value)} minLength={2} maxLength={80}/></label><label><span>群简介</span><textarea value={groupDescription} onChange={event => setGroupDescription(event.target.value)} maxLength={500} rows={2}/></label><label><span>群公告</span><textarea value={groupAnnouncement} onChange={event => setGroupAnnouncement(event.target.value)} maxLength={1000} rows={3} placeholder="发布群规则、活动时间或重要通知"/></label><button type="button" className="x-primary" onClick={() => void actions.updateGroup({ name: groupName, description: groupDescription, announcement: groupAnnouncement })}>保存群资料</button></section> : active.announcement && <section className="x-group-settings"><h3>群公告</h3><p>{active.announcement}</p></section>}<section className="x-group-settings"><h3>我的群昵称</h3><div className="x-group-inline"><input value={groupNickname} onChange={event => setGroupNickname(event.target.value)} maxLength={24} placeholder={forms.profile?.nickname || me.real_name}/><button type="button" onClick={() => void actions.updateMyGroupNickname(groupNickname)}>保存</button></div></section>{canManageGroup && <section className="x-group-settings"><h3>邀请成员</h3>{renderGroupUserPicker(true)}<button type="button" className="x-primary" disabled={!selectedGroupUsers.some(id => !activeMemberIds.has(id))} onClick={() => void inviteSelectedMembers()}>邀请已选成员</button></section>}<section className="x-group-settings"><h3>群成员 <span>{active.members?.length ?? 0}/200</span></h3><div className="x-group-member-list">{active.members?.map(member => { const canRemove = canManageGroup && member.group_role !== 'owner' && member.user_id !== me.id && !(myGroupRole === 'admin' && member.group_role === 'admin'); return <article key={member.user_id}><Avatar name={member.group_nickname || member.nickname || member.real_name} src={member.avatar_data_url} size={38}/><div><b>{member.group_nickname || member.nickname || member.real_name}</b><small>@{member.username} · {roleLabel[member.group_role]}</small></div>{isGroupOwner && member.user_id !== me.id && member.group_role !== 'owner' && <button type="button" onClick={() => void actions.setGroupMemberRole(member.user_id, member.group_role === 'admin' ? 'member' : 'admin')}>{member.group_role === 'admin' ? '取消管理' : '设为管理'}</button>}{isGroupOwner && member.user_id !== me.id && <button type="button" onClick={() => void actions.transferGroupOwnership(member.user_id)}>转让群主</button>}{canRemove && <button type="button" className="danger" onClick={() => void actions.removeGroupMember(member.user_id)}>移出</button>}</article>; })}</div></section><section className="x-group-danger">{isGroupOwner ? <button type="button" onClick={() => void actions.dissolveGroup().then(ok => { if (ok) setGroupDialog(null); })}>解散群聊</button> : <button type="button" onClick={() => void actions.leaveGroup().then(ok => { if (ok) setGroupDialog(null); })}>退出群聊</button>}</section></div></section></div>}
    </>;

    // Render this inline rather than as a component declared inside Community.
    // A nested component gets a new identity on every keystroke, so React would
    // remount its input and drop focus after each character.
    function renderGroupUserPicker(excludeMembers = false) {
      const visible = groupCandidates.filter(user => !excludeMembers || !activeMemberIds.has(user.id));
      return <div className="x-group-picker"><span>搜索并选择成员</span><div className="x-group-picker-search"><input value={groupSearch} onChange={event => setGroupSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void findGroupUsers(); } }} placeholder="姓名、昵称或用户名"/><button type="button" onClick={() => void findGroupUsers()} disabled={groupSearchBusy || !groupSearch.trim()}>{groupSearchBusy ? '搜索中…' : '搜索'}</button></div>{visible.length > 0 && <div className="x-group-candidates">{visible.map(user => <label key={user.id}><input type="checkbox" checked={selectedGroupUsers.includes(user.id)} onChange={() => toggleGroupUser(user.id)}/><Avatar name={user.nickname || user.real_name} src={user.avatar_data_url} size={34}/><span><b>{user.nickname || user.real_name}</b><small>@{user.username} · {user.enrollment_year} 入学</small></span></label>)}</div>}{groupSearch && !groupSearchBusy && visible.length === 0 && <small className="x-group-picker-empty">未找到可选择的成员</small>}</div>;
    }
  }

  function UserPage() {
    if (!me) return AuthPanel();
    return <><section className="x-profile-hero"><div className="x-profile-cover"/><div className="x-profile-main"><Avatar name={forms.profile?.nickname || me.real_name} src={forms.profile?.avatar_data_url} size={84}/><button type="button" onClick={() => go({ name: 'settings' })}>编辑个人资料</button><h1>{forms.profile?.nickname || me.real_name}</h1><p>@{me.username}</p><div><span>{me.real_name}</span>{me.enrollment_year && <span>{me.enrollment_year} 入学</span>}<span>{ui.roleLabel[me.role] || me.role}</span></div></div></section>
      {isAdmin && <div className="x-compose-launch"><button type="button" className="x-secondary" onClick={() => go({ name: 'admin', tab: 'users' })}><Icon name="shield" size={18}/>管理后台</button></div>}
      <div className="x-tabs"><button type="button" className={profileTab === 'posts' ? 'active' : ''} onClick={() => setProfileTab('posts')}>我发布的</button><button type="button" className={profileTab === 'saved' ? 'active' : ''} onClick={() => { setProfileTab('saved'); void actions.loadBookmarks(); }}>收藏</button></div>
      {profileTab === 'posts' ? Timeline({ items: ownThreads, emptyTitle: '还没有发布内容', emptyBody: '你发布的动态和帖子会集中显示在这里。' }) : Timeline({ items: data.bookmarks, emptyTitle: '还没有收藏', emptyBody: '收藏的动态和帖子会集中显示在这里。' })}</>;
  }

  function Settings() {
    if (!me) return AuthPanel();
    const preferenceLabel = site.skin_preference_status === 'saving'
      ? '正在同步…'
      : site.skin_preference_status === 'error'
        ? '已在本机应用，云端同步失败'
        : site.skin_preference_status === 'saved'
          ? '已保存到账号'
          : '正在使用默认主题';
    return <div className="x-settings">
      <section><header><span><Icon name="user"/></span><div><h2>个人资料</h2><p>修改社区中展示的头像与昵称</p></div></header><form className="x-form" onSubmit={actions.saveProfile}><div className="x-avatar-editor"><Avatar name={forms.profileForm.nickname || me.real_name} src={forms.profileForm.avatar_data_url} size={72}/><label className="x-file">选择头像<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 256 * 1024) { messages.setError('头像文件不能超过 256KB'); return; } const reader = new FileReader(); reader.onload = () => forms.setProfileForm(current => ({ ...current, avatar_data_url: String(reader.result) })); reader.readAsDataURL(file); }}/></label></div><label><span>昵称</span><input maxLength={24} value={forms.profileForm.nickname} onChange={event => forms.setProfileForm(current => ({ ...current, nickname: event.target.value }))} required/></label><div className="x-settings-actions"><button type="submit" className="x-primary">保存修改</button>{forms.profileForm.avatar_data_url && <button type="button" onClick={() => forms.setProfileForm(current => ({ ...current, avatar_data_url: null }))}>移除头像</button>}</div></form></section>
      <section><header><span><Icon name="settings"/></span><h2>界面主题</h2></header>
        <div className="x-theme-grid" role="radiogroup" aria-label="界面主题">
          {site.skins.map(skin => {
            const selected = site.active_skin === skin.id;
            return <button key={skin.id} type="button" role="radio" aria-checked={selected} className={`x-theme-option ${selected ? 'active' : ''}`} onClick={() => site.setSkin(skin.id)}>
              <span className={`x-theme-preview ${skin.id === 'claude' ? 'claude' : 'x'}`} aria-hidden="true"><i/><i/><i/></span>
              <span><b>{skin.name}</b></span>
              <em>{selected ? '已启用' : '切换'}</em>
            </button>;
          })}
        </div>
        {(site.skin_preference_status === 'saving' || site.skin_preference_status === 'error') && <p className="x-feedback" role="status">{preferenceLabel}</p>}
        <details className="x-disclosure"><summary>关于主题同步</summary><p>{preferenceLabel}。选择的主题可随账号在其他设备上使用。</p></details>
      </section>
      {isAdmin && (me.role === 'admin' || me.role === 'owner') && <section className="x-management-settings">
        <header><span><Icon name="shield"/></span><div><h2>管理工作台</h2><p>审核校园账号、处理举报与管理邀请</p></div></header>
        <div className="x-management-actions">
          <button type="button" className="x-secondary" onClick={() => go({ name: 'admin', tab: 'users' })}>账号审核</button>
          <button type="button" className="x-secondary" onClick={() => go({ name: 'admin', tab: 'invitations' })}>学生 / 教师邀请</button>
        </div>
      </section>}
      <section><header><span><Icon name="shield"/></span><div><h2>账号</h2><p>{me.real_name} · {me.enrollment_year && `${me.enrollment_year} 入学 · `}{ui.roleLabel[me.role] || me.role}</p></div></header><button type="button" className="x-danger-button" onClick={() => void actions.logout()}><Icon name="logout" size={18}/>退出登录</button></section>
    </div>;
  }

  function BoardIndex() {
    return data.boards.length ? <><div className="x-board-intro"><h2>找到你的校园空间</h2><p>选择板块浏览动态；发布时可单独选择目标板块。</p></div><ul className="x-board-list">{data.boards.map(board => <li key={board.id}>
      <button type="button" onClick={() => go({ name: 'board', board })}>
        <span className="x-group-icon"><Icon name="group" size={20}/></span>
        <span><b>{board.name}</b>{board.description && <span>{board.description}</span>}</span>
        <Icon name="back" size={18}/>
      </button>
    </li>)}</ul></> : <Empty icon="group" title="暂无板块" body=""/>;
  }

  function BoardPage() {
    if (!activeBoard) return null;
    return <><div className="x-board-heading"><button className="x-secondary" type="button" onClick={() => go({ name: 'boards' })}><Icon name="back" size={18}/>全部板块</button>{activeBoard.description && <p>{activeBoard.description}</p>}</div>{Composer({ board: activeBoard })}{data.boardLoading ? <p className="x-feedback x-page-feedback" role="status">正在加载动态…</p> : Timeline({ items: data.threads, emptyTitle: '板块里还没有动态', emptyBody: '' })}</>;
  }

  function ThreadPage() {
    if (!activeThread) return null;
    const threadBoard = activeThread.board?.slug ? data.boards.find(board => board.slug === activeThread.board?.slug) : undefined;
    const canDeleteThread = Boolean(me && (activeThread.author_id === me.id || isStaff));
    return <><button className="x-thread-back" type="button" onClick={() => go(threadBoard ? { name: 'board', board: threadBoard } : { name: 'home' })}><Icon name="back"/>返回</button><article className="x-thread-head"><div className="x-thread-title-row"><h1>{activeThread.title}</h1>{canDeleteThread && <button type="button" className="x-delete-button" onClick={() => void actions.deleteThread(activeThread.id)}><Icon name="trash" size={17}/>删除动态</button>}</div><p>{activeThread.author?.nickname || activeThread.author?.real_name} · {helpers.formatDate(activeThread.created_at)} · {activeThread.view_count} 浏览</p></article>{data.posts.map(post => { const ownProfile = post.author_id === me?.id ? forms.profile : null; const authorName = ownProfile?.nickname || post.author?.nickname || post.author?.real_name || 'WFLAer'; const avatar = ownProfile?.avatar_data_url || post.author?.avatar_data_url; return <article key={post.id} className="x-reply"><Avatar name={authorName} src={avatar}/><div><header><b>{authorName}</b><span>#{post.floor_number} · {helpers.formatDate(post.created_at)}</span></header><div className="x-rich" dangerouslySetInnerHTML={{ __html: post.content_html }}/>{me && ((post.floor_number > 1 && (post.author_id === me.id || isStaff)) || post.author_id !== me.id) && <div className="x-reply-actions">{post.floor_number > 1 && (post.author_id === me.id || isStaff) && <button type="button" className="danger" onClick={() => void actions.deletePost(post.id)}>删除</button>}{post.author_id !== me.id && <button type="button" onClick={() => void actions.submitReport('post', post.id)}>举报</button>}</div>}</div></article>; })}{me ? <form className="x-reply-form" onSubmit={actions.createReply}><textarea rows={3} value={forms.reply} onChange={event => forms.setReply(event.target.value)} placeholder="回复这条动态…" required/><button className="x-primary" type="submit">回复</button></form> : <div className="x-soft-note">登录后参与讨论。</div>}</>;
  }

  function SearchPage() {
    const results = data.searchResults;
    return <><form className="x-search-page" onSubmit={event => { event.preventDefault(); void actions.searchForum(forms.searchQuery); }}><Icon name="search"/><input autoFocus value={forms.searchQuery} onChange={event => forms.setSearchQuery(event.target.value)} placeholder="搜索动态、帖子或用户"/><button type="submit">搜索</button></form>{data.searchBusy ? <div className="x-community-empty">正在搜索…</div> : !results ? <Empty icon="search" title="搜索 WFLA" body="输入关键词，查找校园中的内容与用户。"/> : <>
      {results.threads.length > 0 && Timeline({ items: results.threads })}
      {results.posts.length > 0 && <section className="x-search-posts"><h2>回复</h2>{results.posts.map(post => <button key={post.id} type="button" onClick={() => void actions.openThread(post.thread_id)}><b>{post.thread_title}</b><small>打开话题</small></button>)}</section>}
      {results.users.length > 0 && <section className="x-search-users"><h2>用户</h2>{results.users.map(user => <div key={user.id}><Avatar name={user.real_name} size={38}/><span><b>{user.real_name}</b>{user.enrollment_year && <small>{user.enrollment_year} 入学</small>}</span></div>)}</section>}
      {results.threads.length === 0 && results.posts.length === 0 && results.users.length === 0 && <Empty icon="search" title="没有相关结果" body="尝试使用不同的关键词。" />}
    </>}</>;
  }
  function Notifications() {
    const unread = data.notifications.filter(item => !item.is_read).length;
    return <><div className="x-action-header"><span>{unread} 条未读</span>{unread > 0 && <button type="button" onClick={() => void actions.markAllNotificationsRead()}>全部已读</button>}</div>{!data.notifications.length ? <Empty icon="bell" title="暂无通知" body="回复、公告和系统提醒会显示在这里。"/> : data.notifications.map(item => <button key={item.id} className={item.is_read ? 'x-notification read' : 'x-notification'} type="button" onClick={() => openNotification(item)}><span><Icon name={item.type === 'announcement' ? 'notice' : 'bell'}/></span><div><b>{item.title}</b><p>{item.body}</p><small>{helpers.formatDate(item.created_at)}</small></div></button>)}</>;
  }

  function Body() {
    const guestEntry = view.name === 'profile' || view.name === 'login' || view.name === 'register' || view.name === 'registrationSubmitted' || view.name === 'settings';
    if (!me && !site.guest_read_enabled && !guestEntry) return AuthPanel();
    if (view.name === 'home') return Home();
    if (view.name === 'announcements') return Announcements();
    if (view.name === 'community') return Community();
    if (view.name === 'boards') return BoardIndex();
    if (view.name === 'profile' || view.name === 'bookmarks' || view.name === 'login') return UserPage();
    if (view.name === 'settings') return Settings();
    if (view.name === 'board') return BoardPage();
    if (view.name === 'thread') return ThreadPage();
    if (view.name === 'search') return SearchPage();
    if (view.name === 'notifications') return Notifications();
    if (view.name === 'register') return site.registration_enabled ? <Registration forum={forum}/> : <Empty icon="user" title="注册暂未开放" body="请联系管理组获取账号。"/>;
    if (view.name === 'registrationSubmitted') return <RegistrationReceipt loginName={view.loginName} isTeacher={view.isTeacher} onContinue={() => go({ name: 'profile' })}/>;
    return <Empty icon="home" title="页面不存在" body="请从导航栏选择一个页面。"/>;
  }

  const navItems: { name: 'home' | 'boards' | 'announcements' | 'community' | 'profile'; label: string; icon: IconName }[] = [
    { name: 'home', label: '首页', icon: 'home' }, { name: 'boards', label: '板块', icon: 'group' }, { name: 'announcements', label: '公告', icon: 'notice' }, { name: 'community', label: '消息', icon: 'community' }, { name: 'profile', label: me ? '我的' : '登录', icon: 'user' }
  ];
  const currentName = view.name === 'board' ? 'boards' : ['login', 'bookmarks', 'settings', 'register', 'registrationSubmitted'].includes(view.name) ? 'profile' : view.name;
  const onboarding = view.name === 'register' || view.name === 'registrationSubmitted';
  const composing = Boolean(me && data.boards.length && (view.name === 'home' || view.name === 'board') && composeLocation === (activeBoard?.slug ?? ''));

  function navigation() {
    return navItems.map(item => <button key={item.name} type="button" className={currentName === item.name ? 'active' : ''} aria-label={item.label} aria-current={currentName === item.name ? 'page' : undefined} onClick={() => go({ name: item.name })}><Icon name={item.icon}/><span>{item.label}</span>{item.name === 'community' && data.chatUnreadCount > 0 && <i className="x-nav-badge">{Math.min(data.chatUnreadCount, 99)}</i>}</button>);
  }

  return <div className="x-app">
    <div className={onboarding ? 'x-shell x-onboarding-shell' : 'x-shell'}>
      <aside className="x-rail">
        <button className="x-logo" type="button" onClick={() => go({ name: 'home' })}><img src="/wfla-school-logo.png" alt="WFLA 校徽"/></button>
        <nav aria-label="论坛导航">{navigation()}{isAdmin && <button type="button" aria-label="管理后台" onClick={() => go({ name: 'admin', tab: 'users' })}><Icon name="shield"/><span>管理后台</span></button>}</nav>
        <div className="x-account-mini">{me ? <><Avatar name={forms.profile?.nickname || me.real_name} src={forms.profile?.avatar_data_url} size={40}/><div><b>{forms.profile?.nickname || me.real_name}</b><span>@{me.username}</span></div><button type="button" aria-label="设置" onClick={() => go({ name: 'settings' })}><Icon name="more" size={20}/></button></> : <button className="x-signin-mini" type="button" onClick={() => go({ name: 'profile' })}>登录</button>}</div>
      </aside>
      <main className="x-main">
        {!onboarding && <header className="x-topbar"><h1>{pageTitle()}</h1><div><button type="button" aria-label="搜索" onClick={() => go({ name: 'search' })}><Icon name="search" size={20}/></button>{me && <><button type="button" aria-label="通知" className="x-bell-button" onClick={openNotifications}><Icon name="bell" size={20}/>{data.notifications.some(item => !item.is_read) && <i/>}</button><button type="button" aria-label="设置" onClick={() => go({ name: 'settings' })}><Icon name="settings" size={20}/></button>{isAdmin && <button type="button" className="x-mobile-admin" aria-label="管理后台" title="管理后台" onClick={() => go({ name: 'admin', tab: 'users' })}><Icon name="shield" size={20}/><span>管理</span></button>}</>}</div></header>}
        {!onboarding && ((!composing && messages.error) || messages.success) && <div className={`x-feedback x-page-feedback ${messages.error && !composing ? 'error' : ''}`}><span role={messages.error && !composing ? 'alert' : 'status'}>{(!composing && messages.error) || messages.success}</span><button type="button" className="x-secondary" aria-label="关闭提示" onClick={messages.clearMessages}>×</button></div>}
        {Body()}
      </main>
      <aside className="x-aside">
        <form className="x-aside-search" onSubmit={event => { event.preventDefault(); void actions.searchForum(forms.searchQuery); }}><Icon name="search" size={18}/><input value={forms.searchQuery} onChange={event => forms.setSearchQuery(event.target.value)} placeholder="搜索 WFLA"/></form>
        <section><header><h2>重要公告</h2><button type="button" onClick={() => go({ name: 'announcements' })}>查看全部</button></header>{data.announcements.slice(0, 3).map(item => <button key={item.id} type="button" onClick={() => go({ name: 'announcements' })}><small>{ui.levelLabel[item.level] || item.level} · {item.author_real_name}</small><b>{item.title}</b></button>)}{!data.announcements.length && <p>暂无重要公告</p>}</section>
        {data.boards.length > 0 && <section><header><h2>板块</h2><button type="button" onClick={() => go({ name: 'boards' })}>查看全部</button></header>{data.boards.slice(0, 5).map(board => <button key={board.id} type="button" onClick={() => go({ name: 'board', board })}><b>{board.name}</b></button>)}</section>}
        {isAdmin && <button type="button" className="x-admin-link" onClick={() => go({ name: 'admin', tab: 'users' })}><Icon name="shield" size={18}/>管理后台</button>}
        <footer>© 2026 WFLA · 校园社区</footer>
      </aside>
    </div>
    {!onboarding && <nav className="x-mobile-nav" aria-label="论坛导航">{navigation()}</nav>}
  </div>;
}

