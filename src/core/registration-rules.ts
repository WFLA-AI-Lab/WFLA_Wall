export const realNameMaxLength = 80;
export const realNamePattern = /^\p{L}[\p{L}\p{M} .'’·・-]*$/u;
export const nicknamePattern = /^[\p{L}\p{N}_ .·-]{1,24}$/u;
export const studentNumberPattern = /^20\d{6}$/;

export const passwordRequirements = [
  { label: '至少 10 个字符', pattern: /^.{10,}$/s },
  { label: '大写字母', pattern: /[A-Z]/ },
  { label: '小写字母', pattern: /[a-z]/ },
  { label: '数字', pattern: /[0-9]/ },
  { label: '符号', pattern: /[^A-Za-z0-9]/ }
];
