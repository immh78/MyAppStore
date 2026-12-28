/** 사이트가 /MyAppStore/ 아래에 있으므로 내부 주소에는 항상 이 함수를 쓴다. */
export function withBase(path: string): string {
  return `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
