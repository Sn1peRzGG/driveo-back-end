import type { LogLevel } from './logs.constants'

const SENSITIVE_KEYS =
	/pass(word)?|token|secret|resetcode|authorization|cvv|card/i
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STATIC_FILE = /\.[a-z0-9]{2,5}$/i
const MAX_STRING_LENGTH = 300
const MAX_MESSAGE_LENGTH = 500

const METHOD_ACTIONS: Record<string, string> = {
	POST: 'CREATE',
	PUT: 'UPDATE',
	PATCH: 'UPDATE',
	DELETE: 'DELETE',
}

const SUB_ACTIONS: Record<string, string> = {
	status: 'STATUS_CHANGE',
	'confirm-payment': 'CONFIRM_PAYMENT',
	cancel: 'CANCEL',
	'pay-cancellation': 'PAY_CANCELLATION',
	'apply-promo': 'APPLY_PROMO',
}

const EVENT_ROUTES: {
	method: string
	pattern: RegExp
	success: string
	failure: string
}[] = [
	{
		method: 'POST',
		pattern: /^\/users$/,
		success: 'USER_REGISTERED',
		failure: 'REGISTRATION_FAILED',
	},
	{
		method: 'POST',
		pattern: /^\/auth\/login$/,
		success: 'LOGIN_SUCCESS',
		failure: 'LOGIN_FAILED',
	},
	{
		method: 'POST',
		pattern: /^\/auth\/logout$/,
		success: 'LOGOUT',
		failure: 'LOGOUT',
	},
	{
		method: 'POST',
		pattern: /^\/auth\/forgot-password$/,
		success: 'PASSWORD_RESET_REQUESTED',
		failure: 'PASSWORD_RESET_REQUESTED',
	},
	{
		method: 'POST',
		pattern: /^\/auth\/reset-password$/,
		success: 'PASSWORD_RESET_COMPLETED',
		failure: 'PASSWORD_RESET_FAILED',
	},
	{
		method: 'DELETE',
		pattern: /^\/users\/me$/,
		success: 'ACCOUNT_DELETED',
		failure: 'ACCOUNT_DELETED',
	},
]

const SELF_SERVICE_ROUTES = [
	/^\/auth(\/|$)/,
	/^\/users\/saved(\/|$)/,
	/^\/users\/me$/,
	/^\/bookings$/,
	/^\/bookings\/[^/]+\/(confirm-payment|cancel|pay-cancellation|apply-promo)$/,
]

export function stripPrefix(path: string, prefix: string) {
	return prefix && path.startsWith(prefix)
		? path.slice(prefix.length) || '/'
		: path
}

export function resolveLevel(statusCode: number): LogLevel {
	if (statusCode >= 500) return 'error'
	if (statusCode >= 400) return 'warn'
	return 'info'
}

export function shouldSkip(method: string, path: string) {
	return (
		method === 'OPTIONS' ||
		path === '/favicon.ico' ||
		path.startsWith('/logs') ||
		path.startsWith('/docs') ||
		path.startsWith('/api-docs') ||
		(method === 'GET' && STATIC_FILE.test(path))
	)
}

export function sanitizeBody(value: unknown, depth = 0): unknown {
	if (value === null || value === undefined) return value
	if (typeof value === 'string') {
		return value.length > MAX_STRING_LENGTH
			? `${value.slice(0, MAX_STRING_LENGTH)}...`
			: value
	}
	if (typeof value !== 'object') return value
	if (depth > 3) return '[truncated]'
	if (Array.isArray(value)) {
		return value.slice(0, 20).map(item => sanitizeBody(item, depth + 1))
	}
	return Object.fromEntries(
		Object.entries(value as Record<string, unknown>)
			.slice(0, 50)
			.map(([key, item]) => [
				key,
				SENSITIVE_KEYS.test(key) ? '[redacted]' : sanitizeBody(item, depth + 1),
			]),
	)
}

export function sanitizeQuery(rawQuery: string) {
	const params = new URLSearchParams(rawQuery)
	Array.from(params.keys()).forEach(key => {
		if (SENSITIVE_KEYS.test(key)) params.set(key, '[redacted]')
	})
	return params.toString().slice(0, MAX_MESSAGE_LENGTH)
}

export function extractMessage(body: unknown) {
	const message = (body as { message?: unknown } | null)?.message
	if (Array.isArray(message))
		return message.join('; ').slice(0, MAX_MESSAGE_LENGTH)
	if (typeof message === 'string') return message.slice(0, MAX_MESSAGE_LENGTH)
	return undefined
}

export function parseRoute(path: string) {
	const segments = path.split('/').filter(Boolean)
	const resourceId =
		segments[1] && UUID_PATTERN.test(segments[1]) ? segments[1] : undefined
	return { segments, resource: segments[0] ?? '', resourceId }
}

export function resolveAdminAction(
	method: string,
	segments: string[],
	body?: unknown,
) {
	const subRoute = segments[2]
	if (subRoute) {
		return SUB_ACTIONS[subRoute] ?? subRoute.toUpperCase().replace(/-/g, '_')
	}
	if (
		segments[0] === 'users' &&
		method === 'PATCH' &&
		(body as { role?: unknown } | undefined)?.role
	) {
		return 'ROLE_CHANGE'
	}
	return METHOD_ACTIONS[method]
}

export function resolveEvent(method: string, path: string, statusCode: number) {
	const route = EVENT_ROUTES.find(
		item => item.method === method && item.pattern.test(path),
	)
	if (!route) return undefined
	return statusCode < 400 ? route.success : route.failure
}

export function extractEventIdentity(
	requestBody: unknown,
	responseBody: unknown,
	user?: { _id?: string },
) {
	const requestEmail = (requestBody as { email?: unknown } | undefined)?.email
	const payload = ((responseBody as { data?: unknown } | undefined)?.data ??
		responseBody) as { _id?: unknown; email?: unknown } | undefined

	const email =
		typeof requestEmail === 'string'
			? requestEmail
			: typeof payload?.email === 'string'
				? payload.email
				: undefined

	return {
		email: email?.trim().toLowerCase().slice(0, 200),
		userId: typeof payload?._id === 'string' ? payload._id : user?._id,
	}
}

export function isAdminAction(
	staffRoles: string[],
	user: { _id?: string; role?: string } | undefined,
	method: string,
	path: string,
) {
	if (!user?._id || !user.role || !staffRoles.includes(user.role)) return false
	if (!METHOD_ACTIONS[method]) return false
	if (SELF_SERVICE_ROUTES.some(pattern => pattern.test(path))) return false

	const { resource, resourceId } = parseRoute(path)
	return !(resource === 'users' && resourceId === user._id)
}

export function escapeRegex(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function formatBrowserSummary(ua?: string): string | undefined {
	if (!ua) return undefined

	let os = 'Other OS'
	if (/Windows NT/i.test(ua)) os = 'Windows'
	else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS'
	else if (/Android/i.test(ua)) os = 'Android'
	else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS'
	else if (/Linux/i.test(ua)) os = 'Linux'

	let browser = 'Browser'
	const edgeMatch = ua.match(/Edg\/([\d.]+)/)
	const oprMatch = ua.match(/OPR\/([\d.]+)/)
	const chromeMatch = ua.match(/Chrome\/([\d.]+)/)
	const firefoxMatch = ua.match(/Firefox\/([\d.]+)/)
	const safariMatch = ua.match(/Version\/([\d.]+).*Safari/)

	if (edgeMatch) browser = `Edge ${edgeMatch[1].split('.')[0]}`
	else if (oprMatch) browser = `Opera ${oprMatch[1].split('.')[0]}`
	else if (chromeMatch) browser = `Chrome ${chromeMatch[1].split('.')[0]}`
	else if (firefoxMatch) browser = `Firefox ${firefoxMatch[1].split('.')[0]}`
	else if (safariMatch) browser = `Safari ${safariMatch[1].split('.')[0]}`

	return `${browser} · ${os}`
}
