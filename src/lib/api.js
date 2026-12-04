export async function apiFetch(path, options = {}) {
  const { body, headers, ...rest } = options;
  const init = {
    credentials: 'include',
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {})
  };

  const res = await fetch(path, init);
  let data = {};
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => ({}));
  }

  if (!res.ok) {
    const err = new Error(data.error || `Error de servidor (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
