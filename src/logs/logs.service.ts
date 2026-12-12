import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { randomUUID } from 'crypto'
import { Model } from 'mongoose'
import { Observable, Subject } from 'rxjs'
import { User } from '../users/user.schema'
import { AdminLog } from './admin-log.schema'
import { GlobalLog } from './global-log.schema'
import {
	ACTOR_CACHE_MS,
	ADMIN_SORT_FIELDS,
	DEFAULT_PAGE_SIZE,
	FLUSH_INTERVAL_MS,
	GLOBAL_SORT_FIELDS,
	LOG_LEVELS,
	MAX_PAGE_SIZE,
	type LogLevel,
} from './logs.constants'
import { escapeRegex } from './logs.utils'

export type LogsQuery = Record<string, string | undefined>
export type GlobalLogInput = Omit<GlobalLog, '_id' | 'createdAt'>
export type AdminLogInput = Omit<
	AdminLog,
	'_id' | 'createdAt' | 'actorName' | 'actorEmail'
>

interface CachedActor {
	name: string
	email: string
	expiresAt: number
}

@Injectable()
export class LogsService implements OnModuleDestroy {
	private readonly logger = new Logger(LogsService.name)
	private readonly globalSubject = new Subject<GlobalLog>()
	private readonly adminSubject = new Subject<AdminLog>()
	private readonly actorCache = new Map<string, CachedActor>()
	private globalBuffer: GlobalLog[] = []
	private adminBuffer: AdminLog[] = []
	private readonly flushTimer = setInterval(
		() => void this.flush(),
		FLUSH_INTERVAL_MS,
	)

	constructor(
		@InjectModel(GlobalLog.name)
		private readonly globalModel: Model<GlobalLog>,
		@InjectModel(AdminLog.name)
		private readonly adminModel: Model<AdminLog>,
		@InjectModel(User.name) private readonly userModel: Model<User>,
	) {}

	get globalStream$(): Observable<GlobalLog> {
		return this.globalSubject.asObservable()
	}

	get adminStream$(): Observable<AdminLog> {
		return this.adminSubject.asObservable()
	}

	async onModuleDestroy() {
		clearInterval(this.flushTimer)
		await this.flush()
	}

	recordGlobal(input: GlobalLogInput) {
		const entry: GlobalLog = {
			...input,
			_id: randomUUID(),
			createdAt: new Date(),
		}
		this.globalBuffer.push(entry)
		this.globalSubject.next(entry)
	}

	async recordAdmin(input: AdminLogInput) {
		const actor = await this.resolveActor(input.actorId)
		const entry: AdminLog = {
			...input,
			actorName: actor?.name ?? '',
			actorEmail: actor?.email ?? '',
			_id: randomUUID(),
			createdAt: new Date(),
		}
		this.adminBuffer.push(entry)
		this.adminSubject.next(entry)
	}

	findGlobal(query: LogsQuery) {
		const filter: Record<string, any> = {}

		if (query.level && LOG_LEVELS.includes(query.level as LogLevel)) {
			filter.level = query.level
		}
		if (query.method) filter.method = query.method.toUpperCase()
		if (query.statusClass) {
			const base = parseInt(query.statusClass, 10) * 100
			if (base >= 200 && base < 600) {
				filter.statusCode = { $gte: base, $lt: base + 100 }
			}
		}
		if (query.role) {
			filter.userRole = query.role === 'anonymous' ? null : query.role
		}
		if (query.userId) filter.userId = query.userId
		if (query.event === 'any') filter.event = { $exists: true, $ne: null }
		else if (query.event) filter.event = query.event
		if (query.search?.trim()) {
			const pattern = new RegExp(escapeRegex(query.search.trim()), 'i')
			filter.$or = [
				{ path: pattern },
				{ userId: pattern },
				{ ip: pattern },
				{ errorMessage: pattern },
				{ eventEmail: pattern },
				{ eventUserId: pattern },
			]
		}
		this.applyDateRange(filter, query)

		return this.paginate(this.globalModel, filter, query, GLOBAL_SORT_FIELDS)
	}

	findAdmin(query: LogsQuery) {
		const filter: Record<string, any> = {}

		if (query.action) filter.action = query.action.toUpperCase()
		if (query.resource) filter.resource = query.resource
		if (query.role) filter.actorRole = query.role
		if (query.actorId) filter.actorId = query.actorId
		if (query.success === 'true' || query.success === 'false') {
			filter.success = query.success === 'true'
		}
		if (query.search?.trim()) {
			const pattern = new RegExp(escapeRegex(query.search.trim()), 'i')
			filter.$or = [
				{ actorName: pattern },
				{ actorEmail: pattern },
				{ resource: pattern },
				{ resourceId: pattern },
				{ path: pattern },
				{ errorMessage: pattern },
			]
		}
		this.applyDateRange(filter, query)

		return this.paginate(this.adminModel, filter, query, ADMIN_SORT_FIELDS)
	}

	private applyDateRange(filter: Record<string, any>, query: LogsQuery) {
		const range: Record<string, Date> = {}
		const from = query.from ? new Date(query.from) : null
		const to = query.to ? new Date(query.to) : null

		if (from && !Number.isNaN(from.getTime())) range.$gte = from
		if (to && !Number.isNaN(to.getTime())) range.$lte = to
		if (Object.keys(range).length > 0) filter.createdAt = range
	}

	private async paginate<T>(
		model: Model<T>,
		filter: Record<string, any>,
		query: LogsQuery,
		sortFields: readonly string[],
	) {
		const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1)
		const limit = Math.min(
			MAX_PAGE_SIZE,
			Math.max(
				1,
				parseInt(query.limit ?? String(DEFAULT_PAGE_SIZE), 10) ||
					DEFAULT_PAGE_SIZE,
			),
		)

		const sortBy =
			query.sortBy && sortFields.includes(query.sortBy)
				? query.sortBy
				: 'createdAt'
		const direction =
			query.sortOrder === 'asc'
				? 1
				: query.sortOrder === 'desc'
					? -1
					: sortBy === 'createdAt'
						? -1
						: 1
		const sort: Record<string, 1 | -1> = { [sortBy]: direction }
		if (sortBy !== 'createdAt') sort.createdAt = -1

		const [data, total] = await Promise.all([
			model
				.find(filter)
				.sort(sort)
				.allowDiskUse(true)
				.skip((page - 1) * limit)
				.limit(limit)
				.lean(),
			model.countDocuments(filter),
		])

		return {
			data,
			meta: {
				total,
				page,
				limit,
				pages: Math.max(1, Math.ceil(total / limit)),
			},
		}
	}

	private async resolveActor(userId: string) {
		const cached = this.actorCache.get(userId)
		if (cached && cached.expiresAt > Date.now()) return cached

		try {
			const user = await this.userModel
				.findById(userId)
				.select('firstName lastName email')
				.lean()
			if (!user) return null

			const actor = {
				name: `${user.firstName} ${user.lastName}`.trim(),
				email: user.email,
				expiresAt: Date.now() + ACTOR_CACHE_MS,
			}
			this.actorCache.set(userId, actor)
			return actor
		} catch {
			return null
		}
	}

	private async flush() {
		const globalEntries = this.globalBuffer.splice(0)
		const adminEntries = this.adminBuffer.splice(0)

		await Promise.all([
			globalEntries.length > 0
				? this.globalModel
						.insertMany(globalEntries, { ordered: false })
						.catch(error =>
							this.logger.error('Failed to save global logs', error),
						)
				: null,
			adminEntries.length > 0
				? this.adminModel
						.insertMany(adminEntries, { ordered: false })
						.catch(error =>
							this.logger.error('Failed to save admin logs', error),
						)
				: null,
		])
	}
}
