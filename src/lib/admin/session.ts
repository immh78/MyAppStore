/**
 * 다시 입력하지 않도록 토큰을 localStorage에 둔다. 로그아웃하거나 토큰이 만료되면 지운다.
 * immh78.github.io의 다른 사이트도 이 저장 공간을 읽을 수 있으므로, 그 주소에는 신뢰하는 코드만 올린다.
 */
const TOKEN = 'my-app-store:token';
const FLASH = 'my-app-store:flash';

export const getToken = () => localStorage.getItem(TOKEN);
export const setToken = (token: string) => localStorage.setItem(TOKEN, token);
export const clearToken = () => localStorage.removeItem(TOKEN);

/** 다음 화면에서 한 번만 보여줄 안내 문구. */
export const setFlash = (message: string) => sessionStorage.setItem(FLASH, message);
export function takeFlash(): string {
  const message = sessionStorage.getItem(FLASH) ?? '';
  sessionStorage.removeItem(FLASH);
  return message;
}
