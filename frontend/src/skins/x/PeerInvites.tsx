import { useEffect, useState } from 'react';
import { api } from '../../api';
import { copyText } from '../../admin/clipboard';
import { Icon } from './Controls';

type Link = { id: string; code: string; expires_at: string };
type Links = { eligible: boolean; items: Link[] };

export default function PeerInvites() {
  const [links, setLinks] = useState<Links | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    api.get<Links>('/peer-invitations')
      .then(data => { if (current) setLinks(data); })
      .catch(() => { if (current) setMessage('邀请链接加载失败'); });
    return () => { current = false; };
  }, [retry]);

  async function copy(link: Link) {
    const url = new URL(location.pathname, location.origin);
    url.hash = new URLSearchParams({ invite: link.code }).toString();
    const copied = await copyText(url.href) === 'copied';
    setMessage(copied ? '已复制链接，请私发给一位同学。' : '请长按或选中下方链接复制。');
    setManual(copied ? '' : url.href);
  }

  async function update(revoke?: string) {
    if (busy) return;
    setBusy(true);
    setManual('');
    setMessage('');
    try {
      if (revoke) {
        await api.post('/peer-invitations/' + revoke + '/revoke');
        setMessage('邀请已撤回');
      } else {
        const { item } = await api.post<{ item: Link }>('/peer-invitations');
        setLinks(current => current && { ...current, items: [item, ...current.items] });
        await copy(item);
      }
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); setRetry(n => n + 1); }
  }

  if (!links) return message ? <button type="button" className="x-secondary"
    onClick={() => setRetry(n => n + 1)}>邀请加载失败，点击重试</button> : null;
  if (!links.eligible) return null;
  const items = links.items.filter(link => Date.parse(link.expires_at) > Date.now());
  return <section className="peer-links">
    <div className="peer-heading">
      <b><Icon name="group" size={20} />邀请同学</b>
      <button type="button" className="x-primary" disabled={busy}
        onClick={() => void update()}>生成并复制链接</button>
    </div>
    <p>请只发给认识的同学。一人一链，48 小时有效，每 24 小时可生成 3 条。系统会记录你是邀请人。</p>
    {message && <p role="status">{message}</p>}
    {manual && <input readOnly value={manual} aria-label="邀请链接" onFocus={e => e.target.select()} />}
    {items.length > 0 && <details>
      <summary>可用链接（{items.length}）</summary>
      {items.map(link => <div key={link.id} className="peer-row">
        <span>…{link.code.slice(-4)} · {new Date(link.expires_at).toLocaleString('zh-CN', {
          month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
        })} 到期</span>
        <button type="button" disabled={busy} onClick={() => void copy(link)}>复制</button>
        <button type="button" disabled={busy} onClick={() => void update(link.id)}>撤回</button>
      </div>)}
    </details>}
  </section>;
}
