import type { NextFunction, Request, Response } from 'express'
import { STAFF_ROLES } from './logs.constants'
import { LogsService } from './logs.service'
import {
	extractEventIdentity,
	extractMessage,
	formatBrowserSummary,
	isAdminAction,
	parseRoute,
	resolveAdminAction,
	resolveEvent,
	resolveLevel,
	sanitizeBody,
	sanitizeQuery,
	shouldSkip,
	stripPrefix,
} from './logs.utils'

type LoggedRequest = Request & {
	user?: { _id?: string; role?: string }
	file?: unknown
	files?: unknown
}

interface RequestLoggerOptions {
	prefix?: string
}

function normalizeIp(rawIp?: string): string | undefined {
	if (!rawIp) return undefined
	const cleaned = rawIp.trim().replace(/^::ffff:/i, '')
	if (cleaned === '::1') return '127.0.0.1'
	return cleaned
}

function getClientIp(req: Request): string | undefined {
	const forwarded = req.headers['x-forwarded-for']
	const forwardedList = (
		Array.isArray(forwarded) ? forwarded.join(',') : forwarded
	)
		?.split(',')
		.map(ip => normalizeIp(ip))
		.filter((ip): ip is string => Boolean(ip))

	const ipv4Forwarded = forwardedList?.find(ip => !ip.includes(':'))
	if (ipv4Forwarded) return ipv4Forwarded
	if (forwardedList?.length) return forwardedList[0]

	return normalizeIp(req.ip || req.socket?.remoteAddress)
}

function getFileCount(req: LoggedRequest) {
	if (req.file) return 1
	return Array.isArray(req.files) ? req.files.length : 0
}

export function createRequestLogger(
	logsService: LogsService,
	options: RequestLoggerOptions = {},
) {
	const prefix = options.prefix ?? ''

	return (req: Request, res: Response, next: NextFunction) => {
		const startedAt = process.hrtime.bigint()
		const originalJson = res.json.bind(res)

		res.json = ((body?: unknown) => {
			res.locals.responseBody = body
			if (res.statusCode >= 400) res.locals.errorMessage = extractMessage(body)
			return originalJson(body)
		}) as Response['json']

		res.on('finish', () => {
			try {
				const request = req as LoggedRequest
				const [fullPath, rawQuery = ''] = req.originalUrl.split('?')
				const path = stripPrefix(fullPath, prefix)

				if (shouldSkip(req.method, path)) return

				const statusCode = res.statusCode
				const user = request.user
				const errorMessage = res.locals.errorMessage as string | undefined
				const ip = getClientIp(req)
				const userAgent = req.headers['user-agent']?.slice(0, 300)

				const event = resolveEvent(req.method, path, statusCode)
				const identity = event
					? extractEventIdentity(req.body, res.locals.responseBody, user)
					: undefined

				logsService.recordGlobal({
					level: resolveLevel(statusCode),
					method: req.method,
					path: fullPath,
					query: rawQuery ? sanitizeQuery(rawQuery) : undefined,
					statusCode,
					durationMs: Math.round(
						Number(process.hrtime.bigint() - startedAt) / 1e6,
					),
					ip,
					userAgent,
					browser: formatBrowserSummary(userAgent),
					userId: user?._id ?? null,
					userRole: user?.role ?? null,
					event,
					eventEmail: identity?.email,
					eventUserId: identity?.userId,
					errorMessage,
				})

				if (isAdminAction(STAFF_ROLES, user, req.method, path)) {
					const { segments, resource, resourceId } = parseRoute(path)

					void logsService
						.recordAdmin({
							actorId: user!._id!,
							actorRole: user!.role!,
							action: resolveAdminAction(req.method, segments, req.body),
							resource,
							resourceId,
							method: req.method,
							path: fullPath,
							statusCode,
							success: statusCode < 400,
							details: sanitizeBody(req.body),
							fileCount: getFileCount(request),
							ip,
							errorMessage,
						})
						.catch(() => undefined)
				}
			} catch {
				return
			}
		})

		next()
	}
}
