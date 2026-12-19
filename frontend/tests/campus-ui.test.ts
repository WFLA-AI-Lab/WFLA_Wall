import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SkinContext, Thread } from '../src/skins/contract';
import { filterFeed, Timeline, ThreadDetail } from '../src/skins/x/Timeline';

function thread(id: string, replies: number, likes: number, views = 0): Thread {
  return {
    id, title: '机器人社招新', author_id: 'author', slug: id, status: 'published',
    author: { username: 'private-identifier', nickname: '白云', real_name: '测试同学', enrollment_year: '2025', role: 'member' },
    is_pinned: false, view_count: views, reply_count: replies, like_count: likes,
    liked_by_me: false, created_at: '', last_activity_at: ''
  };
}

const post = thread('entry', 1, 2);
const forum = {
  session: { me: null, isStaff: false },
  data: { bookmarks: [], posts: [
    { id: 'p', floor_number: 1, content_html: '<p>活动室</p>', author_id: 'author' },
    { id: 'q', floor_number: 2, content_html: '<p>报名</p>', author_id: 'reader' }
  ] },
  forms: {}, actions: {}, helpers: { formatDate: () => '2026' }
} as unknown as SkinContext;

describe('campus timeline', () => {
  it('ranks loaded threads by interactions then views without mutating the latest feed', () => {
    const feed = [thread('a',0,3,100), thread('b',2,1,200), thread('c',4,0)];
    expect(filterFeed(feed,'popular').map(t => t.id)).toEqual(['c','b','a']);
    expect(filterFeed(feed,'unanswered').map(t => t.id)).toEqual(['a']);
    expect(filterFeed(feed,'latest').map(t => t.id)).toEqual(['a','b','c']);
  });

  it('links to the public thread and shows identity without exposing login credentials', () => {
    const html = renderToStaticMarkup(createElement(Timeline, { forum, items: [post], login() {} }));
    expect(html).toContain('href="#/threads/entry"');
    expect(html).toContain('测试同学');
    expect(html).toContain('2025 入学');
    expect(html).not.toContain('private-identifier');
    expect(html).not.toContain('删除动态');
  });

  it('separates the main post from replies and gates guest input', () => {
    const html = renderToStaticMarkup(createElement(ThreadDetail, { forum, thread: post, login() {} }));
    expect(html.match(/活动室/g)).toHaveLength(1);
    expect(html).toContain('#2');
    expect(html).toContain('登录后回复');
    expect(html).not.toContain('textarea');
  });
});
