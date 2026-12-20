import { useRef, useState, type FormEvent } from 'react';
import { copyText } from '../../admin/clipboard';
import type { SkinContext } from '../contract';
import { nicknamePattern, passwordRequirements, realNameMaxLength, realNamePattern, studentNumberPattern } from '../../../../src/core/registration-rules';

const avatarTypes = ['image/png', 'image/jpeg', 'image/webp'];

async function prepareAvatar(file: File) {
  if (!avatarTypes.includes(file.type)) throw new Error('请选择 PNG、JPEG 或 WebP 图片。');
  let image: ImageBitmap;
  try { image = await createImageBitmap(file); }
  catch { throw new Error('这张图片打不开，请换一张。'); }
  try {
    const canvas = document.createElement('canvas');
    const side = Math.min(image.width, image.height);
    canvas.width = canvas.height = Math.min(side, 320);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('暂时无法处理头像，请重新选择。');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally { image.close(); }
}

export function Registration({ forum }: { forum: SkinContext }) {
  const { forms, messages, actions, setView } = forum;
  const { regForm: form, setRegForm, invitationCheck, registrationPending } = forms;
  const [attempted, setAttempted] = useState(false);
  const [codeBlurred, setCodeBlurred] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const codeInput = useRef<HTMLInputElement>(null);
  const passwordHelp = useRef<HTMLDetailsElement>(null);
  // Never render the previous invitation's identity while a new code is checked.
  const currentCheck = invitationCheck?.code === form.invitation_code ? invitationCheck : null;
  const isTeacher = currentCheck?.accountType === 'teacher';
  const codeComplete = /^[a-f0-9]{32}$/.test(form.invitation_code);
  const peer = currentCheck?.accountType === 'student' && currentCheck.peer;
  const confirmed = Boolean(currentCheck?.accountType);
  const passwordChecks = passwordRequirements.map(({ label, pattern }) => ({ label, passed: pattern.test(form.password) }));
  const fields = {
    real_name: realNamePattern.test(form.real_name.trim()) ? '' : '请输入真实姓名。',
    student_number: isTeacher || studentNumberPattern.test(form.student_number) ? '' : '请输入以 20 开头的八位学号。',
    nickname: nicknamePattern.test(form.nickname.trim()) ? '' : '请输入昵称，可使用文字、数字、空格和常用符号。',
    password: passwordChecks.every(check => check.passed) ? '' : '请补齐下方的密码要求。'
  };

  function changeField(name: keyof typeof fields, value: string) {
    setRegForm(current => ({ ...current, [name]: value }));
    if (messages.error) messages.setError('');
  }

  function changeCode(value: string) {
    const linkCode = value.includes('#') ? new URLSearchParams(value.split('#')[1]).get('invite') : null;
    setRegForm(current => ({ ...current, invitation_code: (linkCode ?? value).replace(/[\s-]/g, '').toLowerCase() }));
    setCodeBlurred(false);
    setAttempted(false);
    messages.clearMessages();
  }

  function fieldError(name: keyof typeof fields) {
    return attempted && fields[name] ? <span className="x-field-error" id={`register-${name}-error`}>{fields[name]}</span> : null;
  }

  function fieldAttributes(name: keyof typeof fields) {
    const invalid = attempted && Boolean(fields[name]);
    return { name, id: `register-${name}`, 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? `register-${name}-error` : undefined };
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) { setCodeBlurred(true); return; }
    setAttempted(true);
    const invalid = Object.entries(fields).find(([, error]) => error);
    if (invalid) {
      if (fields.password && passwordHelp.current) passwordHelp.current.open = true;
      const input = event.currentTarget.elements.namedItem(invalid[0]);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    void actions.register(event);
  }

  async function chooseAvatar(file: File) {
    setAvatarBusy(true);
    setAvatarError('');
    try {
      const avatar = await prepareAvatar(file);
      setRegForm(current => ({ ...current, avatar_data_url: avatar }));
    } catch (error) { setAvatarError((error as Error).message); }
    finally { setAvatarBusy(false); }
  }

  return <section className="x-auth x-onboarding">
    <h1>创建校园账号</h1>
    <p className="x-onboarding-intro">{peer ? '填写本人资料后自动登录，异常申请转人工审核。' : '通过邀请链接加入校园社区。'}</p>
    <ol className="x-registration-steps" aria-label="注册步骤"><li aria-current={!confirmed ? 'step' : undefined}><span>1</span>验证邀请</li><li aria-current={confirmed ? 'step' : undefined}><span>2</span>填写资料</li><li><span>3</span>{peer ? '确认结果' : '等待审核'}</li></ol>
    <form className="x-form x-onboarding-form" onSubmit={submit} noValidate>
      <fieldset disabled={registrationPending}>
        {confirmed ? <div className="x-invite-verified">
          <b role="status">已验证 · {peer ? '同学邀请' : isTeacher ? '教师邀请码' : '学生邀请码'}</b>
          <button className="x-secondary" type="button" onClick={() => { changeCode(''); requestAnimationFrame(() => codeInput.current?.focus()); }}>更换链接</button>
        </div> : <>
          <label><span>邀请链接</span><input ref={codeInput} value={form.invitation_code} onChange={event => changeCode(event.target.value)} onBlur={() => setCodeBlurred(true)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="粘贴邀请链接或邀请码" aria-describedby="x-invite-status" /></label>
          <div id="x-invite-status" role="status">
            {currentCheck?.error ? <div className="x-invite-error"><span className="x-field-error">{currentCheck.error}</span><button className="x-secondary" type="button" onClick={actions.retryInvitation}>重新验证</button></div>
              : codeComplete ? <span className="x-progress-text">正在验证邀请码…</span>
              : form.invitation_code && (codeBlurred || /[^a-f0-9]|.{33,}/.test(form.invitation_code)) ? <span className="x-field-error">请粘贴完整的邀请链接或邀请码。</span> : null}
          </div>
          <details className="x-disclosure"><summary>如何获取邀请链接</summary><p>请认识你的同学在「我的」页面生成链接并私发给你。教师请向管理员索取教师邀请链接。</p></details>
        </>}
        {confirmed && <>
          <p className="x-registration-identity">{isTeacher ? '教师注册无需学号。提交后将生成专属登录用户名，请在下一页复制保存。' : '学生使用八位学号登录，学号不会在社区公开展示。'}请填写学籍或任职姓名。社区成员可见真名与昵称，邀请关系留存供核查。头像选填。</p>
          <div className="x-onboarding-fields">
            <div className="x-field"><label htmlFor="register-real_name"><span>真实姓名</span></label><input {...fieldAttributes('real_name')} value={form.real_name} onChange={event => changeField('real_name', event.target.value)} autoComplete="name" maxLength={realNameMaxLength} required/>{fieldError('real_name')}</div>
            {!isTeacher && <div className="x-field"><label htmlFor="register-student_number"><span>学号</span></label><input {...fieldAttributes('student_number')} value={form.student_number} onChange={event => changeField('student_number', event.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="username" maxLength={8} placeholder="八位学号" required/>{fieldError('student_number')}</div>}
            <div className="x-field"><label htmlFor="register-nickname"><span>论坛昵称</span></label><input {...fieldAttributes('nickname')} value={form.nickname} onChange={event => changeField('nickname', event.target.value)} autoComplete="nickname" maxLength={24} required/>{fieldError('nickname')}</div>
            <div className="x-password-field">
              <label htmlFor="register-password"><span>登录密码</span></label>
              <div className="x-password-input"><input {...fieldAttributes('password')} type={showPassword ? 'text' : 'password'} value={form.password} onChange={event => changeField('password', event.target.value)} autoComplete="new-password" maxLength={128} required/><button className="x-secondary" type="button" onClick={() => setShowPassword(visible => !visible)}>{showPassword ? '隐藏' : '显示'}</button></div>
              {fieldError('password')}
              <details ref={passwordHelp} className="x-disclosure"><summary>密码要求</summary><ul>{passwordChecks.map(check => <li key={check.label}><span aria-label={check.passed ? '已满足' : '未满足'}>{check.passed ? '✓' : '○'}</span> {check.label}</li>)}</ul></details>
            </div>
          </div>
          <details className="x-disclosure x-avatar-disclosure"><summary>{form.avatar_data_url ? '已添加头像' : '添加头像（选填）'}</summary>
            <div className="x-avatar-picker">
              <span className="x-avatar" aria-hidden="true">{form.avatar_data_url ? <img src={form.avatar_data_url} alt=""/> : (form.nickname || form.real_name || 'W').slice(-2)}</span>
              <label className="x-secondary">{avatarBusy ? '处理中…' : '选择图片'}<input type="file" accept={avatarTypes.join(',')} disabled={avatarBusy} onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void chooseAvatar(file); }}/></label>
              {form.avatar_data_url && <button type="button" className="x-secondary" disabled={avatarBusy} onClick={() => setRegForm(current => ({ ...current, avatar_data_url: null }))}>移除</button>}
            </div>
            {avatarError && <p className="x-field-error" role="alert">{avatarError}</p>}
          </details>
          {messages.error && <p className="x-feedback error" role="alert">{messages.error}</p>}
          <button className="x-primary" type="submit" disabled={avatarBusy || registrationPending}>{registrationPending ? '正在提交…' : peer ? '注册并加入' : '提交注册申请'}</button>
        </>}
      </fieldset>
    </form>
    <button className="x-text-button" type="button" disabled={registrationPending} onClick={() => { messages.clearMessages(); setView({ name: 'profile' }); }}>返回登录</button>
  </section>;
}

export function RegistrationReceipt({ loginName, isTeacher, activated, onContinue }: { activated?: boolean; loginName: string; isTeacher: boolean; onContinue: () => void }) {
  const usernameInput = useRef<HTMLInputElement>(null);
  const [copyStatus, setCopyStatus] = useState('');

  async function copyLoginName() {
    if (await copyText(loginName) === 'copied') setCopyStatus('已复制');
    else {
      usernameInput.current?.focus();
      usernameInput.current?.select();
      setCopyStatus('已选中，请复制。');
    }
  }

  return <section className="x-auth x-onboarding x-registration-receipt">
    <div className="x-confirm-symbol" aria-hidden="true">✓</div>
    <h1>{activated ? '账号已激活' : '申请已提交'}</h1>
    {activated ? <p>欢迎加入世外墙！现在可以用学号和密码登录。</p> :
      <p>管理员审核通过后，即可使用{isTeacher ? '下方用户名' : '学号'}和密码登录。</p>}
    {isTeacher && <p className="x-registration-identity">请保存登录用户名；论坛昵称和真实姓名不是登录凭证。</p>}
    {isTeacher && <div className="x-form">
      <label><span>登录用户名</span><input ref={usernameInput} value={loginName} readOnly/></label>
      <button type="button" className="x-secondary" onClick={() => void copyLoginName()}>{copyStatus === '已复制' ? '已复制' : '复制用户名'}</button>
      <span role="status" className={copyStatus === '已复制' ? 'x-visually-hidden' : undefined}>{copyStatus}</span>
    </div>}
    <button type="button" className="x-primary" onClick={onContinue}>{activated ? '立即登录' : '返回登录'}</button>
  </section>;
}
