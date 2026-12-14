export const json = (data: unknown, status = 200) => Response.json(data, { status })
export const err = (message: string, status = 400, extra: object = {}) => json({ error: message, ...extra }, status)
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
