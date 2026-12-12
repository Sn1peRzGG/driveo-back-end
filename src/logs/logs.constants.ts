export const LOG_RETENTION_SECONDS = 7 * 24 * 60 * 60
export const LOG_LEVELS = ['info', 'warn', 'error'] as const
export type LogLevel = (typeof LOG_LEVELS)[number]

export const GLOBAL_SORT_FIELDS = [
	'createdAt',
	'level',
	'event',
	'path',
	'statusCode',
	'durationMs',
	'userRole',
	'ip',
] as const

export const ADMIN_SORT_FIELDS = [
	'createdAt',
	'actorName',
	'actorRole',
	'action',
	'resource',
	'success',
	'ip',
] as const

export const STAFF_ROLES = ['ADMIN', 'FLEET_ADMIN', 'SYSADMIN', 'OWNER']

export const DEFAULT_PAGE_SIZE = 50
export const MAX_PAGE_SIZE = 100
export const FLUSH_INTERVAL_MS = 1000
export const HEARTBEAT_INTERVAL_MS = 25000
export const ACTOR_CACHE_MS = 5 * 60 * 1000
