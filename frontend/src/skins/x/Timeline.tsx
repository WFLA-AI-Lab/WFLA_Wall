import { Action, Avatar, Empty, Icon } from './Controls';
import type { SkinContext, Thread } from '../contract';

export type FeedMode = 'latest' | 'popular' | 'unanswered';
export function filterFeed(items: Thread[], mode: FeedMode) {
  if (mode === 'unanswered') return items.filter((t) => t.reply_count === 0);
  if (mode === 'popular')
    return [...items].sort(
      (a, b) => b.reply_count + b.like_count - (a.reply_count + a.like_count) || b.view_count - a.view_count
    );
  return items;
}

type Props = { forum: SkinContext; login: () => void };

function shortTime(value: string, full: string) {
  const date = new Date(value);
  const now = new Date();
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes >= 0 && minutes < 60) return minutes ? minutes + ' 分钟前' : '刚刚';
  if (minutes >= 60 && minutes < 1440) return Math.floor(minutes / 60) + ' 小时前';
  return date.getFullYear() === now.getFullYear() ? date.getMonth() + 1 + '月' + date.getDate() + '日' : full;
}

function Author({
  forum,
  item
}: {
  forum: SkinContext;
  item: Pick<Thread, 'author_id' | 'author' | 'created_at'>;
}) {
  const profile = item.author_id === forum.session.me?.id ? forum.forms.profile : null;
  const author = item.author;
  const name = profile?.nickname || author?.nickname || author?.real_name || '校园成员';
  return (
    <div className="byline">
      <Avatar name={name} src={profile?.avatar_data_url || author?.avatar_data_url} size={44} />
      <div>
        <strong>{name}</strong>
        {author && ['owner', 'admin', 'moderator'].includes(author.role) && <Icon name="shield" size={18} />}
        {author?.real_name && author.real_name !== name && <span>{author.real_name}</span>}
        {author?.enrollment_year && <span>{author.enrollment_year} 入学</span>}
      </div>
      <time title={forum.helpers.formatDate(item.created_at)} dateTime={item.created_at}>
        {shortTime(item.created_at, forum.helpers.formatDate(item.created_at))}
      </time>
    </div>
  );
}

function Reactions({ forum, login, thread, detail }: Props & { thread: Thread; detail?: boolean }) {
  const {
    actions,
    session: { me, isStaff }
  } = forum;
  const saved = forum.data.bookmarks.some((t) => t.id === thread.id);
  return (
    <footer className="reactions">
      <button
        aria-label={`查看回复，${thread.reply_count} 条`}
        onClick={() => {
          if (!detail) void actions.openThread(thread.id);
          else document.getElementById('responses')?.scrollIntoView();
        }}
      >
        <Icon name="reply" size={19} />
        {thread.reply_count}
      </button>
      <Action
        label={thread.liked_by_me ? '取消点赞' : '点赞'}
        pressed={thread.liked_by_me}
        run={async () => (me ? actions.likeThread(thread.id) : login())}
      >
        <Icon name="heart" size={19} />
        {thread.like_count}
      </Action>
      <Action
        label={saved ? '取消收藏' : '收藏'}
        pressed={saved}
        run={async () => (me ? actions.toggleBookmark(thread.id, saved) : login())}
      >
        <Icon name="bookmark" size={19} />
      </Action>
      {me && (thread.author_id === me.id || isStaff) && (
        <Action label="删除动态" run={() => actions.deleteThread(thread.id)}>
          <Icon name="trash" size={18} />
        </Action>
      )}
      <span title="浏览次数">
        <Icon name="views" size={19} />
        {thread.view_count}
      </span>
    </footer>
  );
}

export function Timeline({
  items,
  forum,
  login,
  empty = '暂无动态'
}: Props & { items: Thread[]; empty?: string }) {
  if (!items.length) return <Empty icon="edit" title={empty} body="" />;
  return (
    <>
      {items.map((thread) => {
        const { board } = thread;
        const opening = forum.data.openingThread === thread.id;
        return (
          <article className="entry feed-entry" key={thread.id} aria-busy={opening}>
            <Author item={thread} forum={forum} />
            <h2>
              {thread.is_pinned && (
                <span className="pin">
                  <Icon name="pin" size={16} />
                  置顶
                </span>
              )}
              <a
                href={'#/threads/' + thread.id}
                id={'entry-' + thread.id}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
                  event.preventDefault();
                  if (!opening) void forum.actions.openThread(thread.id);
                }}
              >
                {thread.title}
              </a>
            </h2>
            {thread.preview_html && (
              <div className="excerpt" dangerouslySetInnerHTML={{ __html: thread.preview_html }} />
            )}
            <div className="entry-bottom">
              {board && (
                <button
                  className="category"
                  onClick={() => {
                    const selected = forum.data.boards.find((b) => b.slug === board.slug);
                    if (selected) forum.setView({ name: 'board', board: selected });
                  }}
                >
                  #{board.name}
                </button>
              )}
              <Reactions thread={thread} forum={forum} login={login} />
            </div>
          </article>
        );
      })}
    </>
  );
}

export function ThreadDetail({ forum, login, thread }: Props & { thread: Thread }) {
  const {
    data,
    forms,
    session: { me, isStaff },
    actions
  } = forum;
  const main = data.posts.find((post) => post.floor_number === 1);
  return (
    <>
      <button className="return" onClick={actions.backFromThread}>
        <Icon name="back" />
        返回
      </button>
      <article className="entry detail">
        <h1>{thread.title}</h1>
        <Author item={thread} forum={forum} />
        {main && <div className="x-rich" dangerouslySetInnerHTML={{ __html: main.content_html }} />}
        <div className="entry-bottom">
          {me && thread.author_id !== me.id && (
            <button onClick={() => void actions.submitReport('thread', thread.id)}>举报</button>
          )}
          <Reactions forum={forum} login={login} thread={thread} detail />
        </div>
      </article>
      <section id="responses">
        <h2>回复 · {thread.reply_count}</h2>
        {data.posts
          .filter((p) => p.floor_number > 1)
          .map((post) => (
            <article className="entry" key={post.id}>
              <Author item={post} forum={forum} />
              <div className="x-rich" dangerouslySetInnerHTML={{ __html: post.content_html }} />
              <div className="reply-actions">
                <b>#{post.floor_number}</b>
                {me && (post.author_id === me.id || isStaff) && (
                  <Action label="删除回复" run={() => actions.deletePost(post.id)}>
                    删除
                  </Action>
                )}
                {me && post.author_id !== me.id && (
                  <Action label="举报回复" run={() => actions.submitReport('post', post.id)}>
                    举报
                  </Action>
                )}
              </div>
            </article>
          ))}
        {me ? (
          <form className="x-form" onSubmit={actions.createReply}>
            <textarea
              rows={4}
              aria-label="回复内容"
              maxLength={10000}
              required
              placeholder="写下你的回复…"
              value={forms.reply}
              onChange={(event) => forms.setReply(event.target.value)}
            />
            <button className="x-primary" disabled={data.replyBusy || !forms.reply.trim()}>
              {data.replyBusy ? '发送中…' : '发送回复'}
            </button>
          </form>
        ) : (
          <button className="x-primary" onClick={login}>
            登录后回复
          </button>
        )}
      </section>
    </>
  );
}
