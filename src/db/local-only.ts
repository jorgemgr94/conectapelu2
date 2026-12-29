const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];

/** Guards operations that create accounts with public passwords or drop data. */
export function assertLocalUrl(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is required`);
  if (!LOCAL_HOSTS.includes(new URL(value).hostname)) {
    throw new Error(`${name} must point to this machine; refusing to continue`);
  }
  return value;
}
