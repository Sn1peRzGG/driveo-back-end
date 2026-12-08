import {
	Controller,
	Get,
	MessageEvent,
	Query,
	Sse,
	UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Observable, interval, map, merge } from 'rxjs'
import { Action } from '../auth/casl-ability.factory'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { HEARTBEAT_INTERVAL_MS } from './logs.constants'
import { LogsService, type LogsQuery } from './logs.service'

@ApiTags('Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PoliciesGuard)
@Controller('logs')
export class LogsController {
	constructor(private readonly logsService: LogsService) {}

	@Get('global')
	@CheckPolicies(ability => ability.can(Action.Read, 'GlobalLog'))
	@ApiOperation({ summary: 'Get global request logs (Sysadmin or higher)' })
	findGlobal(@Query() query: LogsQuery) {
		return this.logsService.findGlobal(query)
	}

	@Sse('global/stream')
	@CheckPolicies(ability => ability.can(Action.Read, 'GlobalLog'))
	@ApiOperation({ summary: 'Live stream of global logs (Sysadmin or higher)' })
	streamGlobal(): Observable<MessageEvent> {
		return merge(
			this.logsService.globalStream$.pipe(
				map(log => ({ type: 'log', id: log._id, data: log })),
			),
			interval(HEARTBEAT_INTERVAL_MS).pipe(
				map(() => ({ type: 'ping', data: { time: Date.now() } })),
			),
		)
	}

	@Get('admin')
	@CheckPolicies(ability => ability.can(Action.Read, 'AdminLog'))
	@ApiOperation({ summary: 'Get admin audit logs (Sysadmin or higher)' })
	findAdmin(@Query() query: LogsQuery) {
		return this.logsService.findAdmin(query)
	}

	@Sse('admin/stream')
	@CheckPolicies(ability => ability.can(Action.Read, 'AdminLog'))
	@ApiOperation({ summary: 'Live stream of admin logs (Sysadmin or higher)' })
	streamAdmin(): Observable<MessageEvent> {
		return merge(
			this.logsService.adminStream$.pipe(
				map(log => ({ type: 'log', id: log._id, data: log })),
			),
			interval(HEARTBEAT_INTERVAL_MS).pipe(
				map(() => ({ type: 'ping', data: { time: Date.now() } })),
			),
		)
	}
}
