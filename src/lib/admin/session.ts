/**
 * 토큰은 sessionStorage에만 둔다.
 * immh78.github.io의 다른 사이트와 저장 공간을 공유하므로 localStorage에는 저장하지 않는다.
 */
const KEY = 'my-app-store:token';

export const getToken = () => sessionStorage.getItem(KEY);
export const setToken = (token: string) => sessionStorage.setItem(KEY, token);
export const clearToken = () => sessionStorage.removeItem(KEY);
